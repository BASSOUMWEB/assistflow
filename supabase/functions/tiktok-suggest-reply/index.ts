// Rédige une suggestion de réponse à un commentaire TikTok, avec la voix de LUNA. Ne publie
// RIEN sur TikTok (l'API publique ne le permet pas — voir tiktok-sync-comments) : le brouillon
// est enregistré dans tiktok_comments.reply_draft, à copier/coller manuellement par l'utilisateur.
//
// Déploiement : supabase functions deploy tiktok-suggest-reply
// Secrets requis : ANTHROPIC_API_KEY (déjà configuré pour luna-chat).

import { createClient } from 'npm:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')
const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')?.trim()
const MODEL = 'claude-sonnet-5'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !ANTHROPIC_API_KEY) {
    return new Response(JSON.stringify({ error: "Fonction non configurée côté serveur." }), {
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

  try {
    const { commentId } = await req.json()
    if (!commentId) {
      return new Response(JSON.stringify({ error: 'commentId manquant.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // RLS scope au propriétaire : impossible de rédiger une réponse pour le commentaire de
    // quelqu'un d'autre, même en devinant son id.
    const { data: comment, error: commentError } = await supabaseScoped
      .from('tiktok_comments')
      .select('id, author_username, text')
      .eq('id', commentId)
      .maybeSingle()

    if (commentError || !comment) {
      return new Response(JSON.stringify({ error: 'Commentaire introuvable.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const system =
      "Tu es LUNA, l'assistante d'ASSISTFLOW AI. Tu rédiges une courte réponse à un commentaire TikTok, " +
      'chaleureuse, naturelle et professionnelle, jamais robotique. 1 à 2 phrases maximum, avec au plus un ' +
      "emoji. Réponds UNIQUEMENT avec le texte de la réponse, sans guillemets ni préambule."

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 150,
        system,
        messages: [
          {
            role: 'user',
            content: `Commentaire de @${comment.author_username ?? 'inconnu'} : "${comment.text}"`,
          },
        ],
      }),
    })
    if (!response.ok) {
      console.error('[tiktok-suggest-reply] Anthropic a échoué :', await response.text())
      return new Response(JSON.stringify({ error: 'La suggestion a échoué.' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const data = await response.json()
    const draft = (data.content ?? []).find((b: { type: string }) => b.type === 'text')?.text?.trim() ?? ''

    await supabaseScoped
      .from('tiktok_comments')
      .update({ reply_draft: draft, reply_drafted_at: new Date().toISOString() })
      .eq('id', commentId)

    return new Response(JSON.stringify({ draft }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('[tiktok-suggest-reply] erreur inattendue :', error)
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
