// Échange le code OAuth TikTok (reçu par le frontend après redirection) contre un token d'accès,
// puis stocke la connexion. Ne fonctionne qu'une fois TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET
// configurés côté Supabase (supabase secrets set) ET l'app TikTok approuvée pour les scopes
// nécessaires — voir le rapport de mise en place pour le détail des étapes côté TikTok.
//
// Déploiement : supabase functions deploy tiktok-oauth-callback
// Secrets requis : supabase secrets set TIKTOK_CLIENT_KEY=... TIKTOK_CLIENT_SECRET=...

import { createClient } from 'npm:@supabase/supabase-js@2'

const TIKTOK_CLIENT_KEY = Deno.env.get('TIKTOK_CLIENT_KEY')
const TIKTOK_CLIENT_SECRET = Deno.env.get('TIKTOK_CLIENT_SECRET')
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  if (!TIKTOK_CLIENT_KEY || !TIKTOK_CLIENT_SECRET || !SUPABASE_URL || !SERVICE_ROLE_KEY || !SUPABASE_ANON_KEY) {
    return new Response(
      JSON.stringify({ error: "TikTok n'est pas encore configuré côté serveur (secrets manquants)." }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  const authHeader = req.headers.get('authorization') ?? ''
  const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data: userData, error: authError } = await authClient.auth.getUser()
  if (authError || !userData?.user) {
    return new Response(JSON.stringify({ error: 'Authentification requise.' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
  const userId = userData.user.id

  try {
    const { code, redirectUri } = await req.json()
    if (!code || !redirectUri) {
      return new Response(JSON.stringify({ error: 'code et redirectUri sont requis.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Échange du code contre les tokens — voir la doc TikTok "Login Kit" v2 pour le format exact.
    const tokenResponse = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'Cache-Control': 'no-cache' },
      body: new URLSearchParams({
        client_key: TIKTOK_CLIENT_KEY,
        client_secret: TIKTOK_CLIENT_SECRET,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    })
    if (!tokenResponse.ok) {
      const errText = await tokenResponse.text()
      console.error('[tiktok-oauth-callback] échange de code échoué :', tokenResponse.status, errText)
      return new Response(JSON.stringify({ error: "Échec de l'échange du code TikTok.", detail: errText }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const tokenData = await tokenResponse.json()
    const { access_token, refresh_token, expires_in, scope, open_id } = tokenData

    // Récupère le nom d'utilisateur (best-effort, n'empêche pas la connexion si ça échoue).
    let username: string | null = null
    try {
      const infoResponse = await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id,username',
        { headers: { Authorization: `Bearer ${access_token}` } }
      )
      if (infoResponse.ok) {
        const infoData = await infoResponse.json()
        username = infoData?.data?.user?.username ?? null
      }
    } catch {
      // best-effort.
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
    const { error: upsertError } = await admin.from('tiktok_connections').upsert(
      {
        user_id: userId,
        tiktok_open_id: open_id,
        tiktok_username: username,
        access_token,
        refresh_token: refresh_token ?? null,
        scope,
        expires_at: new Date(Date.now() + expires_in * 1000).toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    if (upsertError) {
      console.error('[tiktok-oauth-callback] échec enregistrement connexion :', upsertError)
      return new Response(JSON.stringify({ error: 'Échec de la sauvegarde de la connexion TikTok.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ success: true, username }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('[tiktok-oauth-callback] erreur inattendue :', error)
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
