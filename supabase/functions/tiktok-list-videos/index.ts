// Liste les vidéos publiques de l'utilisateur TikTok connecté — endpoint standard v2/video/list/,
// couvert par le scope video.list (self-service, aucune approbation spéciale nécessaire,
// contrairement à la lecture/réponse aux commentaires qui n'existe pas dans l'API publique
// TikTok — voir tiktok-sync-comments pour le détail). Fonction volontairement séparée et minimale
// pour que la démo de review TikTok (Login Kit + video.list) reste focalisée sur ce qui est
// réellement demandé, sans mélanger un scope non sollicité.
//
// Déploiement : supabase functions deploy tiktok-list-videos
// Secrets requis : aucun secret propre — réutilise la connexion déjà stockée par
// tiktok-oauth-callback (SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY, déjà
// configurés si tiktok-oauth-callback est déployée).

import { createClient } from 'npm:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SERVICE_ROLE_KEY) {
    return new Response(JSON.stringify({ error: "TikTok n'est pas encore configuré côté serveur." }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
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

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
  const { data: connection, error: connError } = await admin
    .from('tiktok_connections')
    .select('access_token, expires_at')
    .eq('user_id', userId)
    .maybeSingle()

  if (connError || !connection) {
    return new Response(JSON.stringify({ error: 'Aucun compte TikTok connecté.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
  if (new Date(connection.expires_at) < new Date()) {
    return new Response(JSON.stringify({ error: 'Session TikTok expirée, reconnectez votre compte.' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  try {
    const videosResponse = await fetch(
      'https://open.tiktokapis.com/v2/video/list/?fields=id,title,cover_image_url,share_url,create_time',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${connection.access_token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ max_count: 20 }),
      }
    )
    if (!videosResponse.ok) {
      const errText = await videosResponse.text()
      console.error('[tiktok-list-videos] échec récupération vidéos :', videosResponse.status, errText)
      return new Response(JSON.stringify({ error: 'Échec de la récupération des vidéos TikTok.' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const videosData = await videosResponse.json()
    const videos = videosData?.data?.videos ?? []

    return new Response(JSON.stringify({ videos }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('[tiktok-list-videos] erreur inattendue :', error)
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
