// Synchronise les commentaires des posts Instagram de l'utilisateur connecté dans
// instagram_comments. Contrairement à TikTok, la lecture des commentaires est un scope
// self-service standard (instagram_business_manage_comments) de l'API Graph Instagram — pas
// besoin de partenariat spécial, juste que l'app Meta ait ce scope approuvé (App Review requis
// pour un usage en production avec des comptes autres que les testeurs déclarés sur l'app).
//
// Déploiement : supabase functions deploy instagram-sync-comments
// Secrets requis : ceux de instagram-oauth-callback (déjà configurés si cette fonction est déployée).

import { createClient } from 'npm:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

type InstagramMedia = { id: string; timestamp?: string }
type InstagramComment = { id: string; text: string; username?: string; timestamp?: string }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SERVICE_ROLE_KEY) {
    return new Response(JSON.stringify({ error: "Instagram n'est pas encore configuré côté serveur." }), {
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
    .from('instagram_connections')
    .select('access_token, expires_at')
    .eq('user_id', userId)
    .maybeSingle()

  if (connError || !connection) {
    return new Response(JSON.stringify({ error: 'Aucun compte Instagram connecté.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
  if (new Date(connection.expires_at) < new Date()) {
    return new Response(
      JSON.stringify({ error: 'Session Instagram expirée, reconnectez votre compte.' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  try {
    const mediaResponse = await fetch(
      `https://graph.instagram.com/me/media?fields=id,timestamp&limit=20&access_token=${connection.access_token}`
    )
    if (!mediaResponse.ok) {
      const errText = await mediaResponse.text()
      console.error('[instagram-sync-comments] échec récupération médias :', mediaResponse.status, errText)
      return new Response(JSON.stringify({ error: 'Échec de la récupération des posts Instagram.' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const mediaData = await mediaResponse.json()
    const mediaList = (mediaData?.data ?? []) as InstagramMedia[]

    let totalSynced = 0
    for (const media of mediaList) {
      const commentsResponse = await fetch(
        `https://graph.instagram.com/${media.id}/comments?fields=id,text,username,timestamp&access_token=${connection.access_token}`
      )
      if (!commentsResponse.ok) continue // un post sans accès aux commentaires ne doit pas casser toute la sync
      const commentsData = await commentsResponse.json()
      const comments = (commentsData?.data ?? []) as InstagramComment[]

      for (const comment of comments) {
        const { error: insertError } = await admin.from('instagram_comments').upsert(
          {
            user_id: userId,
            media_id: media.id,
            comment_id: comment.id,
            author_username: comment.username ?? null,
            text: comment.text,
            posted_at: comment.timestamp ?? null,
            fetched_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,comment_id', ignoreDuplicates: true }
        )
        if (!insertError) totalSynced += 1
      }
    }

    return new Response(
      JSON.stringify({ success: true, mediaFound: mediaList.length, commentsSynced: totalSynced }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('[instagram-sync-comments] erreur inattendue :', error)
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
