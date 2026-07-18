// Synchronise les commentaires des vidéos TikTok de l'utilisateur connecté dans tiktok_comments.
//
// IMPORTANT — à lire avant de déployer : la liste des vidéos (video.list) est une API standard,
// disponible à tout développeur TikTok approuvé. La LECTURE DES COMMENTAIRES, elle, n'a pas
// d'endpoint self-service stable et documenté publiquement pour un compte développeur classique —
// TikTok la réserve à des partenariats Business/Content spécifiques, obtenus au cas par cas.
// L'appel ci-dessous (COMMENTS_ENDPOINT) est donc un point d'intégration à AJUSTER une fois que
// le vrai accès (et sa documentation exacte) sera confirmé par TikTok — il renvoie une erreur
// claire plutôt qu'un faux succès tant que ce n'est pas fait.
//
// Déploiement : supabase functions deploy tiktok-sync-comments
// Secrets requis : ceux de tiktok-oauth-callback (déjà configurés si cette fonction est déployée).

import { createClient } from 'npm:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

// Placeholder : à remplacer par l'endpoint réel une fois l'accès Business/Content confirmé par
// TikTok (voir commentaire au-dessus). Mettre COMMENTS_ENDPOINT_AVAILABLE à true seulement à ce
// moment-là — ça évite d'appeler une route qui échouerait silencieusement ou renverrait des
// données inattendues en attendant.
const COMMENTS_ENDPOINT_AVAILABLE = false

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
    // Le rafraîchissement automatique du token (refresh_token) sera à ajouter ici une fois le
    // flux de connexion initial validé en conditions réelles — pas prioritaire tant que la
    // connexion elle-même n'a pas été testée avec de vrais identifiants.
    return new Response(
      JSON.stringify({ error: 'Session TikTok expirée, reconnectez votre compte.' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  if (!COMMENTS_ENDPOINT_AVAILABLE) {
    return new Response(
      JSON.stringify({
        error:
          "La lecture des commentaires nécessite un accès TikTok Business/Content non encore confirmé. " +
          'La connexion du compte et la liste des vidéos fonctionnent déjà ; les commentaires seront ' +
          "synchronisés dès que cet accès sera activé côté TikTok (voir le rapport de mise en place).",
      }),
      { status: 501, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  try {
    // Liste des vidéos de l'utilisateur — endpoint standard, réellement disponible.
    const videosResponse = await fetch('https://open.tiktokapis.com/v2/video/list/?fields=id,title', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${connection.access_token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ max_count: 20 }),
    })
    if (!videosResponse.ok) {
      const errText = await videosResponse.text()
      console.error('[tiktok-sync-comments] échec récupération vidéos :', videosResponse.status, errText)
      return new Response(JSON.stringify({ error: 'Échec de la récupération des vidéos TikTok.' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const videosData = await videosResponse.json()
    const videos = (videosData?.data?.videos ?? []) as Array<{ id: string; title?: string }>

    let totalSynced = 0
    // Boucle volontairement no-op tant que COMMENTS_ENDPOINT_AVAILABLE est false (garde plus
    // haut) — structure prête pour l'appel réel une fois l'endpoint confirmé.
    for (const video of videos) {
      void video
    }

    return new Response(JSON.stringify({ success: true, videosFound: videos.length, commentsSynced: totalSynced }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('[tiktok-sync-comments] erreur inattendue :', error)
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
