// Proxy Supabase Edge Function vers l'API Claude pour BASSIL, l'agent de sécurité — la clé API
// reste secrète côté serveur.
// Déploiement : supabase functions deploy bassil-chat
// Secret requis : supabase secrets set ANTHROPIC_API_KEY=sk-ant-...

const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')
const MODEL = 'claude-sonnet-5'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Rate limiting basique (fenêtre glissante en mémoire), même logique que luna-chat.
const RATE_LIMIT_MAX = 20
const RATE_LIMIT_WINDOW_MS = 60_000
const requestLog = new Map<string, number[]>()

function isRateLimited(identifier: string): boolean {
  const now = Date.now()
  const timestamps = (requestLog.get(identifier) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS)
  timestamps.push(now)
  requestLog.set(identifier, timestamps)
  return timestamps.length > RATE_LIMIT_MAX
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const identifier = req.headers.get('authorization') ?? req.headers.get('x-forwarded-for') ?? 'anonymous'
  if (isRateLimited(identifier)) {
    return new Response(JSON.stringify({ error: 'Trop de requêtes, veuillez patienter avant de réessayer.' }), {
      status: 429,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  if (!ANTHROPIC_API_KEY) {
    return new Response(JSON.stringify({ error: "ANTHROPIC_API_KEY n'est pas configurée." }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  try {
    const { messages } = await req.json()

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 512,
        system:
          "Tu es BASSIL, l'agent de sécurité IA d'ASSISTFLOW AI. Tu es sérieux, professionnel, vigilant et rassurant. Tu réponds en français, de façon claire et concise, aux questions de sécurité des utilisateurs (mots de passe, tentatives de connexion, protection du compte, confidentialité, blocages automatiques). Tu ne donnes jamais d'information permettant de contourner la sécurité d'un compte.",
        messages: messages.map((m: { role: string; content: string }) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        })),
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      return new Response(JSON.stringify({ error: errorText }), {
        status: response.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const data = await response.json()
    const reply = data.content?.[0]?.text ?? "Je n'ai pas de réponse pour le moment."

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
