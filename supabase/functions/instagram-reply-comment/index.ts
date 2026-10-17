// Publie réellement une réponse sous un commentaire Instagram, via l'endpoint standard
// POST /{comment-id}/replies de l'API Graph Instagram (scope instagram_business_manage_comments).
// Contrairement à TikTok, cet endpoint est self-service et documenté — mais reste à vérifier en
// conditions réelles une fois une app Meta approuvée disponible (voir le rapport de mise en place).
//
// Déploiement : supabase functions deploy instagram-reply-comment
// Secrets requis : ceux de instagram-oauth-callback (déjà configurés si cette fonction est déployée).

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
    return new Response(JSON.stringify({ error: "Instagram n'est pas encore configuré côté serveur." }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const authHeader = req.headers.get('authorization') ?? ''
  const supabaseScoped = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data: userData, error: authError } = await supabaseScoped.auth.getUser()
  if (authError || !userData?.user) {
    return new Response(JSON.stringify({ error: 'Authentification requise.' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
  const userId = userData.user.id

  try {
    const { commentId, replyText } = await req.json()
    if (!commentId || !replyText?.trim()) {
      return new Response(JSON.stringify({ error: 'commentId et replyText sont requis.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // RLS scope au propriétaire : on ne récupère le comment_id Instagram réel (comment_id, pas
    // notre id interne) que si CE commentaire appartient bien à l'appelant.
    const { data: comment, error: commentError } = await supabaseScoped
      .from('instagram_comments')
      .select('id, comment_id')
      .eq('id', commentId)
      .maybeSingle()
    if (commentError || !comment) {
      return new Response(JSON.stringify({ error: 'Commentaire introuvable.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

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
      return new Response(JSON.stringify({ error: 'Session Instagram expirée, reconnectez votre compte.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const replyResponse = await fetch(
      `https://graph.instagram.com/${comment.comment_id}/replies`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ message: replyText, access_token: connection.access_token }),
      }
    )
    if (!replyResponse.ok) {
      const errText = await replyResponse.text()
      console.error('[instagram-reply-comment] échec publication :', replyResponse.status, errText)
      return new Response(JSON.stringify({ error: 'La publication de la réponse a échoué.', detail: errText }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    await supabaseScoped
      .from('instagram_comments')
      .update({ replied: true, reply_text: replyText, replied_at: new Date().toISOString() })
      .eq('id', commentId)

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('[instagram-reply-comment] erreur inattendue :', error)
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
