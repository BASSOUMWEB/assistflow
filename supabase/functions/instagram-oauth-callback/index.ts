// Échange le code OAuth Instagram (reçu par le frontend après redirection) contre un token
// d'accès longue durée, puis stocke la connexion. Ne fonctionne qu'une fois
// INSTAGRAM_CLIENT_ID / INSTAGRAM_CLIENT_SECRET configurés côté Supabase (supabase secrets set)
// ET une app Meta Developer créée avec le produit "Instagram API with Instagram Login" activé
// (compte Instagram Business ou Creator requis côté utilisateur, pas de Page Facebook liée
// nécessaire avec ce flux) — voir le rapport de mise en place pour le détail des étapes.
//
// Déploiement : supabase functions deploy instagram-oauth-callback
// Secrets requis : supabase secrets set INSTAGRAM_CLIENT_ID=... INSTAGRAM_CLIENT_SECRET=...

import { createClient } from 'npm:@supabase/supabase-js@2'

const INSTAGRAM_CLIENT_ID = Deno.env.get('INSTAGRAM_CLIENT_ID')
const INSTAGRAM_CLIENT_SECRET = Deno.env.get('INSTAGRAM_CLIENT_SECRET')
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  if (!INSTAGRAM_CLIENT_ID || !INSTAGRAM_CLIENT_SECRET || !SUPABASE_URL || !SERVICE_ROLE_KEY || !SUPABASE_ANON_KEY) {
    return new Response(
      JSON.stringify({ error: "Instagram n'est pas encore configuré côté serveur (secrets manquants)." }),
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

    // 1) Échange du code contre un token courte durée (~1h) — doc Meta "Instagram API with
    // Instagram Login" (Business Login for Instagram).
    const shortTokenResponse = await fetch('https://api.instagram.com/oauth/access_token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: INSTAGRAM_CLIENT_ID,
        client_secret: INSTAGRAM_CLIENT_SECRET,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code,
      }),
    })
    if (!shortTokenResponse.ok) {
      const errText = await shortTokenResponse.text()
      console.error('[instagram-oauth-callback] échange de code échoué :', shortTokenResponse.status, errText)
      return new Response(JSON.stringify({ error: "Échec de l'échange du code Instagram.", detail: errText }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const shortTokenData = await shortTokenResponse.json()
    const { access_token: shortLivedToken, user_id: instagramUserId, permissions } = shortTokenData

    // 2) Échange contre un token longue durée (~60 jours) — évite de redemander la connexion
    // toutes les heures. Si cet appel échoue, on continue quand même avec le token court plutôt
    // que de bloquer toute la connexion.
    let accessToken = shortLivedToken
    let expiresInSeconds = 3600
    try {
      const longTokenResponse = await fetch(
        `https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${INSTAGRAM_CLIENT_SECRET}&access_token=${shortLivedToken}`
      )
      if (longTokenResponse.ok) {
        const longTokenData = await longTokenResponse.json()
        accessToken = longTokenData.access_token ?? accessToken
        expiresInSeconds = longTokenData.expires_in ?? expiresInSeconds
      }
    } catch {
      // best-effort : le token court reste utilisable.
    }

    // Nom d'utilisateur (best-effort, n'empêche pas la connexion si ça échoue).
    let username: string | null = null
    try {
      const infoResponse = await fetch(
        `https://graph.instagram.com/me?fields=username&access_token=${accessToken}`
      )
      if (infoResponse.ok) {
        const infoData = await infoResponse.json()
        username = infoData?.username ?? null
      }
    } catch {
      // best-effort.
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
    const { error: upsertError } = await admin.from('instagram_connections').upsert(
      {
        user_id: userId,
        instagram_user_id: String(instagramUserId ?? ''),
        instagram_username: username,
        access_token: accessToken,
        scope: permissions?.join?.(',') ?? '',
        expires_at: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    if (upsertError) {
      console.error('[instagram-oauth-callback] échec enregistrement connexion :', upsertError)
      return new Response(JSON.stringify({ error: 'Échec de la sauvegarde de la connexion Instagram.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ success: true, username }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('[instagram-oauth-callback] erreur inattendue :', error)
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
