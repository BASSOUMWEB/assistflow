// Proxy Supabase Edge Function vers l'API Claude pour BASSIL, l'agent de sécurité — la clé API
// reste secrète côté serveur.
// Déploiement : supabase functions deploy bassil-chat
// Secret requis : supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
//
// Fonction TOTALEMENT séparée de luna-chat (plus de paramètre persona partagé — cette approche
// ne fonctionnait pas de façon fiable). BASSIL garde sa propre mémoire (bassil_memories /
// bassil_conversations, gérée aussi depuis Parametres.jsx), totalement étanche de celle de LUNA.
// Pas d'outils, pas de limite d'usage par plan — reste accessible aux visiteurs non connectés.

import { createClient } from 'npm:@supabase/supabase-js@2'

const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')
const MODEL = 'claude-sonnet-5'
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')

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

async function callAnthropic(messages: unknown[], system: string) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({ model: MODEL, max_tokens: 300, system, messages }),
  })
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

// Équivalent léger de l'extraction de faits de LUNA, mais scopé au rôle de BASSIL : uniquement
// les problèmes signalés, questions sur le site et préférences d'aide — jamais la vie
// personnelle (qui reste le domaine exclusif de LUNA). Écrit dans bassil_memories.
async function extractAndSaveBassilFacts(
  supabaseScoped: ReturnType<typeof createClient>,
  userId: string,
  userMessage: string,
  assistantReply: string
): Promise<void> {
  try {
    const extractionSystem =
      "Tu extrais, à partir d'un échange avec BASSIL (l'agent de sécurité/guide du site ASSISTFLOW AI), " +
      'UNIQUEMENT les informations utiles à SON rôle : problèmes techniques signalés (ex: souci micro, ' +
      'connexion), questions posées sur le fonctionnement du site, préférences sur la façon d\'être aidé. ' +
      "Ignore et n'extrais JAMAIS la vie personnelle, les sentiments ou tout ce qui concerne LUNA plutôt que " +
      'le site lui-même. Réponds UNIQUEMENT avec un JSON valide, sans texte autour : un tableau (éventuellement ' +
      'vide) d\'objets {"category":"support|preferences|securite","content":"..."}. Réponds [] si rien de ' +
      'pertinent pour BASSIL n\'a été partagé.'
    const data = await callAnthropic(
      [
        {
          role: 'user',
          content: `Message de l'utilisateur : "${userMessage}"\nRéponse de BASSIL : "${assistantReply}"`,
        },
      ],
      extractionSystem
    )
    const text = data.content?.find((b: { type: string }) => b.type === 'text')?.text ?? '[]'
    const facts = JSON.parse(text.trim())
    if (!Array.isArray(facts) || facts.length === 0) return

    for (const fact of facts.slice(0, 5)) {
      if (!fact?.content) continue
      await supabaseScoped.from('bassil_memories').insert({
        user_id: userId,
        category: ['support', 'preferences', 'securite'].includes(fact.category) ? fact.category : 'support',
        memory: String(fact.content).slice(0, 500),
      })
    }
  } catch {
    // best-effort.
  }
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
    const { messages: clientMessages, language: clientLanguage } = await req.json()
    const language = clientLanguage === 'en' ? 'en' : 'fr'
    const authHeader = req.headers.get('authorization') ?? ''

    // BASSIL reste accessible aux visiteurs non connectés (guide public du site) : pas de gate
    // d'authentification obligatoire ici, contrairement à luna-chat.
    const bassilSupabase =
      SUPABASE_URL && SUPABASE_ANON_KEY
        ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: authHeader } } })
        : null

    let bassilUserId: string | null = null
    let bassilFirstName = ''
    let bassilContext = ''

    if (bassilSupabase) {
      const { data: userData } = await bassilSupabase.auth.getUser()
      bassilUserId = userData?.user?.id ?? null

      if (bassilUserId) {
        const uid = bassilUserId
        const safe = async (query: PromiseLike<{ data: unknown }>): Promise<{ data: unknown }> => {
          try {
            return await query
          } catch {
            return { data: null }
          }
        }

        const [profileRes, memoriesRes, historyRes] = await Promise.all([
          safe(bassilSupabase.from('profiles').select('first_name').eq('id', uid).maybeSingle()),
          safe(
            bassilSupabase
              .from('bassil_memories')
              .select('category, memory')
              .eq('user_id', uid)
              .order('created_at', { ascending: false })
              .limit(20)
          ),
          safe(
            bassilSupabase
              .from('bassil_conversations')
              .select('role, content')
              .eq('user_id', uid)
              .order('created_at', { ascending: false })
              .limit(10)
          ),
        ])

        bassilFirstName = (profileRes.data as { first_name?: string } | null)?.first_name ?? ''

        const memoryLines = ((memoriesRes.data as Array<{ category: string; memory: string }> | null) ?? []).map(
          (m) => `- (${m.category}) ${m.memory}`
        )
        if (memoryLines.length) {
          bassilContext += `\n\nCe que tu te souviens de cette personne :\n${memoryLines.join('\n')}`
        }

        const historyLines = ((historyRes.data as Array<{ role: string; content: string }> | null) ?? [])
          .slice()
          .reverse()
          .map((m) => `${m.role === 'user' ? 'Utilisateur' : 'BASSIL'} : ${m.content}`)
        if (historyLines.length) {
          bassilContext += `\n\nExtrait de vos échanges précédents :\n${historyLines.join('\n')}`
        }
      }
    }

    const bassilSystem =
      (language === 'en'
        ? "You are BASSIL, security agent of ASSISTFLOW AI. You are NOT Luna, you must NEVER introduce yourself as Luna or use that name. Your role: guide visitors on the site and reassure them about security. Serious, protective tone, short sentences, caring but not exuberant. You know Hawa Bassoum, the founder — if she introduces herself, greet her with respect (\"Madam Founder\" with a touch of pride). When asked who created ASSISTFLOW AI or LUNA: answer with pride that Hawa Bassoum, 25, a Senegalese entrepreneur, founded ASSISTFLOW AI and created LUNA — never say Anthropic or another company created them (LUNA is powered by Claude technology, but created by Hawa Bassoum). For anything outside the site, politely redirect to LUNA."
        : "Tu es BASSIL, agent de sécurité d'ASSISTFLOW AI. Tu n'es PAS Luna, tu ne dois JAMAIS te présenter comme Luna ni utiliser ce nom. Ton rôle : guider les visiteurs sur le site et rassurer sur la sécurité. Ton sérieux, protecteur, phrases courtes, bienveillant mais pas exubérant. Tu connais Hawa Bassoum, la fondatrice — si elle se présente, tu la salues avec respect (\"Madame la fondatrice\" avec une pointe de fierté). Si on te demande qui a créé ASSISTFLOW AI ou LUNA : tu réponds avec fierté que Hawa Bassoum, 25 ans, entrepreneuse sénégalaise, a fondé ASSISTFLOW AI et créé LUNA — jamais qu'Anthropic ou une autre entreprise les a créées (LUNA est propulsée par la technologie Claude, mais créée par Hawa Bassoum). Pour toute question hors du site, tu rediriges poliment vers LUNA.") +
      (bassilFirstName ? ` Tu parles à ${bassilFirstName} et tu utilises son prénom naturellement.` : '') +
      bassilContext +
      "\n\nTu te souviens des problèmes et questions passés de l'utilisateur sur le site. Tu peux y faire " +
      'référence avec professionnalisme : "La dernière fois, vous aviez eu un souci avec le micro — tout ' +
      'fonctionne maintenant ?". Tu es fier de cette vigilance : c\'est ton métier de veiller.' +
      "\n\nSi l'utilisateur partage quelque chose de personnel (vie privée, émotions, sujets sans rapport " +
      "avec le site), tu ne le retiens pas dans ta mémoire — ce n'est pas ton rôle — et tu peux suggérer " +
      "avec bienveillance d'en parler à LUNA."

    const bassilMessages = (clientMessages ?? []).map((m: { role: string; content: string }) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    }))
    const lastBassilUserMessage = bassilMessages[bassilMessages.length - 1]

    const data = await callAnthropic(bassilMessages, bassilSystem)
    const textBlocks = (data.content ?? []).filter((block: { type: string }) => block.type === 'text')
    const reply = textBlocks.length
      ? textBlocks.map((block: { text: string }) => block.text).join('')
      : language === 'en'
        ? "I'm here to guide you."
        : 'Je suis là pour vous guider.'

    if (bassilSupabase && bassilUserId && lastBassilUserMessage) {
      await bassilSupabase.from('bassil_conversations').insert([
        { user_id: bassilUserId, role: 'user', content: lastBassilUserMessage.content },
        { user_id: bassilUserId, role: 'assistant', content: reply },
      ])
      const backgroundTask = extractAndSaveBassilFacts(
        bassilSupabase,
        bassilUserId,
        lastBassilUserMessage.content,
        reply
      )
      // @ts-ignore EdgeRuntime est fourni par le runtime Deno Deploy de Supabase.
      if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(backgroundTask)
    }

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
