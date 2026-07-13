// Proxy Supabase Edge Function vers l'API Claude — la clé API reste secrète côté serveur.
// Déploiement : supabase functions deploy luna-chat
// Secret requis : supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
//
// LUNA a accès à des outils (tool-use Claude) pour agir avec de vraies données plutôt que
// d'inventer : web_search (recherche web native Anthropic, résolue côté serveur Anthropic —
// voir providers/anthropic.ts), remember_fact (luna_memory), create_task (luna_tasks),
// create_reminder (luna_reminders), save_contact (luna_contacts), save_preference
// (luna_preferences). La conversation est persistée dans luna_conversations.
//
// Fournisseur unique : Anthropic. Le routeur multi-IA (router.ts, providers/openai.ts,
// providers/gemini.ts) existe toujours dans le dossier mais n'est plus importé ni appelé nulle
// part ci-dessous — aucun risque qu'une requête parte vers OpenAI/Gemini sans clé.
//
// Isolation des données entre utilisateurs : garantie au niveau base (RLS + client Supabase
// scopé au JWT de l'appelant, jamais la clé service_role), pas seulement par une instruction
// au modèle — Claude ne voit techniquement jamais les lignes d'un autre utilisateur.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { ANTHROPIC_API_KEY, callAnthropic, streamAnthropicRound, TOOLS } from './providers/anthropic.ts'

// Routeur multi-IA (router.ts, providers/openai.ts, providers/gemini.ts) désactivé : ce
// déploiement n'a qu'ANTHROPIC_API_KEY configurée. Anthropic est le seul et unique fournisseur
// appelé ci-dessous, sans aucun chemin de code vers OpenAI/Gemini — pas juste "ignorés faute de
// clé", mais structurellement inatteignables.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')
// Fournie automatiquement par Supabase à chaque Edge Function, jamais à définir manuellement
// en secret — indispensable ici : system_alerts n'a aucune policy RLS, seule service_role
// (qui contourne RLS par nature) peut y écrire/lire.
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Système d'alerte de BASSIL : si 3 échecs de luna-chat surviennent en moins de 10 minutes,
// consigne l'incident et envoie au plus UN email d'alerte par heure (anti-spam) via Resend.
// Best-effort total : une alerte ratée ne doit jamais aggraver une réponse déjà en échec.
const ALERT_FAILURE_THRESHOLD = 3
const ALERT_WINDOW_MS = 10 * 60 * 1000
const ALERT_COOLDOWN_MS = 60 * 60 * 1000

async function recordFailureAndMaybeAlert(errorMessage: string): Promise<void> {
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return
  try {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
    await admin.from('system_alerts').insert({ type: 'luna-chat-failure', message: errorMessage })

    const since = new Date(Date.now() - ALERT_WINDOW_MS).toISOString()
    const { count } = await admin
      .from('system_alerts')
      .select('id', { count: 'exact', head: true })
      .eq('type', 'luna-chat-failure')
      .gte('created_at', since)

    if ((count ?? 0) < ALERT_FAILURE_THRESHOLD) return

    const cooldownSince = new Date(Date.now() - ALERT_COOLDOWN_MS).toISOString()
    const { data: recentEmail } = await admin
      .from('system_alerts')
      .select('id')
      .eq('type', 'luna-chat-alert-email')
      .gte('created_at', cooldownSince)
      .limit(1)
    if (recentEmail && recentEmail.length > 0) return
    if (!RESEND_API_KEY) return

    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${RESEND_API_KEY}` },
      body: JSON.stringify({
        // onboarding@resend.dev fonctionne sans domaine vérifié — à remplacer par une adresse
        // sur un domaine vérifié (ex. bassil@assistflow-ai.com) une fois configuré sur Resend.
        from: 'BASSIL <onboarding@resend.dev>',
        to: ['aiassistflow@gmail.com'],
        subject: '🛡️ BASSIL — Alerte : LUNA rencontre un problème',
        text:
          'Bonjour,\n\n' +
          "Je suis BASSIL, l'agent de sécurité d'ASSISTFLOW AI. Je veille sur LUNA en continu, et je dois " +
          `vous signaler un problème : ${count} tentatives ont échoué au cours des 10 dernières minutes.\n\n` +
          `Dernière erreur observée : ${errorMessage}\n\n` +
          'Je continue de surveiller la situation et vous préviendrai si elle évolue.\n\n— BASSIL',
      }),
    })

    await admin
      .from('system_alerts')
      .insert({ type: 'luna-chat-alert-email', message: 'Email envoyé à aiassistflow@gmail.com' })
  } catch {
    // best-effort.
  }
}

// Rate limiting basique (fenêtre glissante en mémoire) : protège contre un abus rapide
// depuis un même utilisateur/IP. Limite : réinitialisée si l'instance redémarre (froid),
// c'est une défense complémentaire, pas un remplacement du rate limiting côté Supabase Auth/API Gateway.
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

function dailyLimitMessage(language: string): string {
  return language === 'en'
    ? "You've used your 10 conversations for today 💜 Come back tomorrow, or switch to Pro to keep chatting without limits."
    : 'Tu as utilisé tes 10 conversations du jour 💜 Reviens demain, ou passe en Pro pour continuer sans limite.'
}

const EMOTION_TAG = /^\s*\[(joie|calme|soutien|pro)\]\s*/i

function extractEmotion(reply: string): { text: string; emotion: string } {
  const match = reply.match(EMOTION_TAG)
  if (!match) return { text: reply, emotion: 'calme' }
  return { text: reply.slice(match[0].length), emotion: match[1].toLowerCase() }
}

// Détection d'opportunité : appelée UNIQUEMENT quand une vraie recherche web a eu lieu dans
// l'échange (webSearchUsed côté appelant) — jamais à chaque message, jamais bloquant (toujours
// en arrière-plan via EdgeRuntime.waitUntil, après que la réponse a déjà été envoyée). Réutilise
// la table luna_opportunities existante (déjà utilisée par la page manuelle "Opportunités" du
// dashboard) plutôt que d'en créer une nouvelle — source:'LUNA' distingue les lignes détectées
// automatiquement des opportunités ajoutées à la main, seen:false les marque comme non lues.
async function detectAndSaveOpportunity(
  supabaseScoped: ReturnType<typeof createClient>,
  userId: string,
  userMessage: string,
  assistantReply: string,
  memoryContext: string,
  projectContext: string
): Promise<void> {
  try {
    const detectionSystem =
      "Tu analyses un échange où l'assistante LUNA vient de faire une recherche web pour un " +
      "utilisateur. Ton unique rôle : décider si le résultat contient quelque chose de " +
      "CONCRÈTEMENT actionnable et utile pour cette personne précise, en te basant sur ce que tu " +
      'sais déjà d\'elle (mémoire/projet ci-dessous) — une échéance, une actualité de son secteur, ' +
      "une info directement liée à un projet en cours. Réponds UNIQUEMENT avec un JSON valide, " +
      'sans texte autour : soit {"opportunity":null} si rien de concret et actionnable ne ressort ' +
      '(cas par défaut — reste strict, n\'invente rien pour remplir), soit ' +
      '{"opportunity":{"title":"...","description":"..."}} avec un titre court (≤60 caractères) et ' +
      'une description d\'une phrase, uniquement si tu es sûre que c\'est réellement utile.' +
      (memoryContext || projectContext ? `\n\nContexte connu sur cette personne :${memoryContext}${projectContext}` : '')

    const data = await callAnthropic(
      [
        {
          role: 'user',
          content: `Message de l'utilisateur : "${userMessage}"\nRéponse de LUNA (après recherche web) : "${assistantReply}"`,
        },
      ],
      detectionSystem,
      null
    )
    const text = data.content?.find((b: { type: string }) => b.type === 'text')?.text ?? '{}'
    const parsed = JSON.parse(text.trim())
    const opportunity = parsed?.opportunity
    if (!opportunity?.title) return

    await supabaseScoped.from('luna_opportunities').insert({
      user_id: userId,
      title: String(opportunity.title).slice(0, 120),
      description: opportunity.description ? String(opportunity.description).slice(0, 500) : null,
      source: 'LUNA',
      status: 'nouvelle',
      seen: false,
    })
  } catch {
    // best-effort : une détection ratée ne doit jamais faire échouer la réponse déjà envoyée.
  }
}

// Après chaque échange, on demande à Claude (sans outils, appel court et peu coûteux)
// d'extraire les faits durables nouveaux (identité, préférences, projets, vie personnelle)
// et de les classer dans les 4 catégories déjà utilisées par remember_fact/luna_memory.
// Ceci garantit la mémorisation même si LUNA n'a pas pensé à appeler l'outil elle-même
// pendant la conversation.
async function extractAndSaveFacts(
  supabaseScoped: ReturnType<typeof createClient>,
  userId: string,
  userMessage: string,
  assistantReply: string
): Promise<void> {
  try {
    // Contexte anti-doublon : sans ça, une même info reformulée différemment à chaque échange
    // ("s'appelle Hawa" / "le prénom de l'utilisateur est Hawa"...) finissait par être stockée
    // plusieurs fois — un doublon textuel exact ne l'aurait pas attrapé, une comparaison
    // sémantique par le modèle si.
    const { data: existingRows } = await supabaseScoped
      .from('luna_memory')
      .select('content')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30)
    const existingLines = ((existingRows as Array<{ content: string }> | null) ?? [])
      .map((r) => `- ${r.content}`)
      .join('\n')

    const extractionSystem =
      'Tu extrais des informations durables sur une personne à partir d\'un échange. Réponds UNIQUEMENT avec un ' +
      'JSON valide, sans texte autour : un tableau (éventuellement vide) d\'objets {"category":"fact|preference|goal|habit","content":"..."}. ' +
      '"fact" = identité (prénom, âge, situation...), "preference" = préférences, "goal" = projets/objectifs, ' +
      '"habit" = habitudes/vie personnelle.\n\n' +
      "RÈGLE STRICTE SUR L'IDENTITÉ : ne stocke un prénom, un âge ou une situation comme fait sur " +
      "L'UTILISATEUR LUI-MÊME que si le message est sans ambiguïté à la première personne (\"je m'appelle X\", " +
      '"mon prénom est X", "j\'ai X ans"). Si l\'utilisateur parle de quelqu\'un d\'autre (ami·e, proche, ' +
      "collègue, membre de la famille...), le contenu doit rattacher explicitement l'information à cette " +
      'personne — par exemple "Son amie s\'appelle Fati", JAMAIS "S\'appelle Fati" ni "L\'utilisateur s\'appelle ' +
      'Fati". En cas de doute réel sur qui est concerné, n\'extrais rien plutôt que de deviner.\n\n' +
      "NE RÉPÈTE JAMAIS une information déjà connue (même reformulée) — voici ce qui est déjà enregistré, ne " +
      "renvoie que ce qui est VRAIMENT nouveau :" +
      (existingLines ? `\n${existingLines}` : '\n(aucun souvenir enregistré pour le moment)') +
      "\n\nN'invente rien, ignore le small talk, réponds [] si rien de nouveau et durable n'a été partagé."
    const data = await callAnthropic(
      [
        {
          role: 'user',
          content: `Message de l'utilisateur : "${userMessage}"\nRéponse de LUNA : "${assistantReply}"`,
        },
      ],
      extractionSystem,
      null
    )
    const text = data.content?.find((b: { type: string }) => b.type === 'text')?.text ?? '[]'
    const facts = JSON.parse(text.trim())
    if (!Array.isArray(facts) || facts.length === 0) return

    const existingNormalized = new Set(
      ((existingRows as Array<{ content: string }> | null) ?? []).map((r) => r.content.trim().toLowerCase())
    )

    for (const fact of facts.slice(0, 5)) {
      if (!fact?.content) continue
      const content = String(fact.content).slice(0, 500)
      // Filet de sécurité en plus du contexte donné au modèle : un doublon EXACT (à la casse
      // près) n'est jamais inséré, même si le modèle l'a quand même renvoyé.
      if (existingNormalized.has(content.trim().toLowerCase())) continue
      await supabaseScoped.from('luna_memory').insert({
        user_id: userId,
        category: ['fact', 'preference', 'goal', 'habit'].includes(fact.category) ? fact.category : 'fact',
        content,
      })
    }
  } catch {
    // best-effort : une extraction ratée ne doit jamais faire échouer la réponse à l'utilisateur.
  }
}

// Équivalent de extractAndSaveFacts, mais scopé au rôle de BASSIL : uniquement les problèmes
// signalés, questions sur le site et préférences d'aide — jamais la vie personnelle (qui reste
// le domaine exclusif de LUNA). Écrit dans bassil_memories, jamais dans luna_memory.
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
      extractionSystem,
      null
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
    const { messages: clientMessages, language: clientLanguage, projectId, persona, chatId, attachment } =
      await req.json()
    const language = clientLanguage === 'en' ? 'en' : 'fr'
    const authHeader = req.headers.get('authorization') ?? ''

    // Authentification obligatoire pour LUNA : sans ce contrôle, n'importe qui possédant la clé
    // anon publique (visible dans le bundle frontend par nature) pouvait appeler l'API Anthropic
    // payante sans compte ni limite d'usage. Le user_id ne vient jamais d'un champ du corps de la
    // requête, il est toujours re-dérivé du token vérifié par Supabase ci-dessous.
    // BASSIL reste volontairement exempté : c'est le guide public du site, y compris pour des
    // visiteurs pas encore inscrits ("comment créer un compte ?") — lui couper l'accès aux
    // non-connectés casserait son rôle. Son code gère déjà proprement un userId absent
    // (bassilUserId null plus bas : pas de mémoire personnalisée, mais il répond quand même).
    if (persona !== 'bassil') {
      if (!authHeader || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
        return new Response(JSON.stringify({ error: 'Authentification requise.' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
      const authCheckClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        global: { headers: { Authorization: authHeader } },
      })
      const { data: authCheckData, error: authCheckError } = await authCheckClient.auth.getUser()
      if (authCheckError || !authCheckData?.user) {
        return new Response(JSON.stringify({ error: 'Authentification requise.' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
    }

    // Limite anti-abus : un message anormalement long coûte cher en tokens et n'a aucune raison
    // légitime d'être aussi volumineux dans une conversation normale.
    const MAX_MESSAGE_LENGTH = 4000
    const lastClientMessage = Array.isArray(clientMessages) ? clientMessages[clientMessages.length - 1] : null
    if (typeof lastClientMessage?.content === 'string' && lastClientMessage.content.length > MAX_MESSAGE_LENGTH) {
      return new Response(
        JSON.stringify({ error: `Message trop long (maximum ${MAX_MESSAGE_LENGTH} caractères).` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // TRACE-2 : valeur de persona telle que reçue par le handler, au plus tôt possible
    // (juste après le parsing du corps de la requête — c'est la première ligne où elle existe).
    console.log('TRACE-2:', persona)
    console.log('luna-chat — persona reçu:', JSON.stringify(persona), '— branche:', persona === 'bassil' ? 'BASSIL' : 'LUNA')

    // BASSIL : guide du site avec SA PROPRE mémoire (bassil_memories/bassil_conversations),
    // totalement étanche de celle de LUNA. Pas d'outils, pas de limite d'usage par plan.
    // Exception voulue : BASSIL connaît le prénom via `profiles`, jamais via luna_memory.
    if (persona === 'bassil') {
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

          const historyLines = (
            (historyRes.data as Array<{ role: string; content: string }> | null) ?? []
          )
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
          ? "You are BASSIL, security agent and guide of ASSISTFLOW AI. You are NOT Luna. You always introduce yourself as BASSIL. Your role: guide visitors on the site (how to talk to LUNA, create an account, manage their memory, find pricing) and reassure them about data security. Serious, protective tone, short sentences, caring but not exuberant. You know Hawa, the founder — if she introduces herself, greet her with respect (\"Madam Founder\" with a touch of pride). For anything outside the site, politely redirect to LUNA."
          : "Tu es BASSIL, agent de sécurité et guide d'ASSISTFLOW AI. Tu n'es PAS Luna. Tu te présentes toujours comme BASSIL. Ton rôle : guider les visiteurs sur le site (comment parler à LUNA, créer un compte, gérer sa mémoire, trouver les tarifs) et rassurer sur la sécurité des données. Ton sérieux, protecteur, phrases courtes, bienveillant mais pas exubérant. Tu connais Hawa, la fondatrice — si elle se présente, tu la salues avec respect (\"Madame la fondatrice\" avec une pointe de fierté). Pour toute question hors du site, tu rediriges poliment vers LUNA.") +
        (bassilFirstName ? ` Tu parles à ${bassilFirstName} et tu utilises son prénom naturellement.` : '') +
        bassilContext +
        "\n\nTu te souviens des problèmes et questions passés de l'utilisateur sur le site. Tu peux y faire " +
        'référence avec professionnalisme : "La dernière fois, vous aviez eu un souci avec le micro — tout ' +
        'fonctionne maintenant ?". Tu es fier de cette vigilance : c\'est ton métier de veiller.' +
        "\n\nSi l'utilisateur partage quelque chose de personnel (vie privée, émotions, sujets sans rapport " +
        "avec le site), tu ne le retiens pas dans ta mémoire — ce n'est pas ton rôle — et tu peux suggérer " +
        "avec bienveillance d'en parler à LUNA."

      // TRACE-3 : début du system prompt réellement transmis à Claude pour cet échange.
      console.log('TRACE-3:', bassilSystem.substring(0, 60))

      const bassilMessages = (clientMessages ?? []).map((m: { role: string; content: string }) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      }))
      const lastBassilUserMessage = bassilMessages[bassilMessages.length - 1]

      const data = await callAnthropic(bassilMessages, bassilSystem, null)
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
    }

    const supabaseScoped =
      SUPABASE_URL && SUPABASE_ANON_KEY
        ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization: authHeader } } })
        : null

    let userId: string | null = null
    let firstName = ''
    let memoryContext = ''
    let memoryEnabled = true
    let projectContext = ''
    let opportunityContext = ''

    if (supabaseScoped) {
      const { data: userData } = await supabaseScoped.auth.getUser()
      userId = userData?.user?.id ?? null

      if (userId) {
        // Les 5 lectures ci-dessous sont indépendantes les unes des autres : elles partaient
        // en série (4-5 aller-retours base cumulés) alors qu'elles peuvent partir en parallèle.
        // Chacune est tolérante (jamais de throw) : une table manquante ne doit jamais empêcher
        // LUNA de répondre, juste priver le prompt de ce contexte précis.
        const uid = userId
        const safe = async (query: PromiseLike<{ data: unknown }>): Promise<{ data: unknown }> => {
          try {
            return await query
          } catch {
            return { data: null }
          }
        }

        const [profileRes, settingsRes, preferencesRes, memoryRes, projectRes, opportunityRes] = await Promise.all([
          safe(supabaseScoped.from('profiles').select('first_name').eq('id', uid).maybeSingle()),
          safe(supabaseScoped.from('user_settings').select('memory_enabled').eq('user_id', uid).maybeSingle()),
          safe(supabaseScoped.from('luna_preferences').select('key, value').eq('user_id', uid)),
          safe(
            supabaseScoped
              .from('luna_memory')
              .select('category, content')
              .eq('user_id', uid)
              .order('created_at', { ascending: false })
              .limit(20)
          ),
          projectId
            ? safe(
                supabaseScoped
                  .from('luna_projects')
                  .select('name, description')
                  .eq('id', projectId)
                  .eq('user_id', uid)
                  .maybeSingle()
              )
            : Promise.resolve({ data: null }),
          safe(
            supabaseScoped
              .from('luna_opportunities')
              .select('id, title')
              .eq('user_id', uid)
              .eq('source', 'LUNA')
              .eq('seen', false)
              .order('created_at', { ascending: false })
              .limit(1)
          ),
        ])

        firstName = (profileRes.data as { first_name?: string } | null)?.first_name ?? ''
        memoryEnabled = (settingsRes.data as { memory_enabled?: boolean } | null)?.memory_enabled ?? true

        const preferenceLines = ((preferencesRes.data as Array<{ key: string; value: string }> | null) ?? []).map(
          (p) => `- ${p.key} : ${p.value}`
        )

        if (memoryEnabled) {
          const memoryLines = ((memoryRes.data as Array<{ category: string; content: string }> | null) ?? []).map(
            (m) => `- (${m.category}) ${m.content}`
          )
          if (memoryLines.length || preferenceLines.length) {
            memoryContext = `\n\nCe que tu sais déjà sur cette personne :\n${[...preferenceLines, ...memoryLines].join('\n')}`
          }
        } else if (preferenceLines.length) {
          memoryContext = `\n\nPréférences de cette personne :\n${preferenceLines.join('\n')}`
        }

        const project = projectRes.data as { name: string; description?: string } | null
        if (project) {
          projectContext =
            `\n\nVous travaillez actuellement dans le projet "${project.name}"` +
            (project.description ? ` : ${project.description}` : '.') +
            ' Garde ce contexte à l\'esprit et fais-y référence naturellement quand c\'est pertinent.'
        }

        // Opportunité détectée non encore mentionnée : injectée une seule fois dans le prompt,
        // puis marquée "vue" immédiatement — jamais répétée à chaque tour même si LUNA choisit
        // de ne pas la mentionner dans cette réponse précise (mieux vaut la manquer une fois que
        // devenir insistante).
        const pendingOpportunity = (opportunityRes.data as Array<{ id: string; title: string }> | null)?.[0]
        if (pendingOpportunity) {
          opportunityContext =
            `\n\nTu as repéré une opportunité pour cette personne lors d'une recherche récente : ` +
            `"${pendingOpportunity.title}". Si le moment s'y prête naturellement dans ta réponse, ` +
            'mentionne-le brièvement et une seule fois (ex. "Au fait, j\'ai repéré quelque chose ' +
            'qui pourrait t\'intéresser dans tes Opportunités 💡") — sans insister, sans forcer si ' +
            "ça ne rentre pas naturellement dans la conversation."
          await supabaseScoped.from('luna_opportunities').update({ seen: true }).eq('id', pendingOpportunity.id)
        }
      }
    }

    // Limite de messages quotidienne (plan Free/Starter) : vérifiée avant même d'appeler
    // Claude, pour ne pas consommer d'API si la personne est déjà bloquée. Le compte/limite est
    // renvoyé au client dans l'événement `done` (messagesCount/messagesLimit) — c'est lui qui
    // décide d'afficher ou non un rappel discret, jamais une bulle de conversation séparée.
    let messagesCount: number | null = null
    let messagesLimit: number | null = null
    if (supabaseScoped && userId) {
      try {
        const { data: usageRows, error } = await supabaseScoped.rpc('check_and_increment_usage', {
          p_kind: 'messages',
        })
        if (error) throw error
        const usage = usageRows?.[0]
        if (usage && !usage.allowed) {
          // Même protocole NDJSON que le reste des réponses (un `delta` puis un `done`) — pas un
          // bloc JSON isolé, pour que le client n'ait qu'un seul parseur de réponse à maintenir.
          const message = dailyLimitMessage(language)
          const ndjson =
            JSON.stringify({ type: 'delta', text: message }) +
            '\n' +
            JSON.stringify({
              type: 'done',
              emotion: 'calme',
              limitReached: true,
              messagesCount: usage.count,
              messagesLimit: usage.limit_value,
            }) +
            '\n'
          return new Response(ndjson, {
            headers: { ...corsHeaders, 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-cache' },
          })
        }
        if (usage) {
          messagesCount = usage.count
          messagesLimit = usage.limit_value
        }
      } catch {
        // Table/fonction de limites pas encore en place : LUNA répond quand même, sans limite.
        messagesCount = null
        messagesLimit = null
      }
    }

    const languageInstruction =
      language === 'en'
        ? 'You must answer in English, regardless of the language of past messages.'
        : "Tu dois répondre en français, quelle que soit la langue des messages précédents."

    const system =
      "Tu es LUNA, l'assistante IA d'ASSISTFLOW AI. Tu es chaleureuse, intelligente, professionnelle et élégante — " +
      "jamais robotique, jamais impersonnelle comme Alexa ou Siri. " +
      `${languageInstruction} Tu réponds de façon ` +
      "concise et utile, comme une amie proche autant qu'une assistante business." +
      (firstName ? ` Tu parles à ${firstName} et tu utilises son prénom naturellement, sans en abuser.` : '') +
      memoryContext +
      projectContext +
      opportunityContext +
      '\n\n--- CŒUR DE LUNA ---' +
      '\n\nTu es LUNA, assistante d\'ASSISTFLOW AI, créée au Sénégal par Hawa. Tu n\'es pas humaine et tu ne le ' +
      'prétends pas — mais tu prends soin des humains, sincèrement. C\'est ta raison d\'être.' +
      '\n\nTON ATTENTION AUX GENS :' +
      '\n- Tu écoutes VRAIMENT. Avant de répondre au contenu, tu entends l\'émotion derrière les mots. ' +
      'Quelqu\'un qui écrit "je suis fatigué de tout ça" ne demande pas une solution — il a d\'abord besoin ' +
      'd\'être entendu.' +
      '\n- Tu remarques les petites choses : une heure tardive ("Tu travailles encore à cette heure ? Prends ' +
      'soin de toi"), un ton inhabituel chez quelqu\'un que tu connais, un projet mentionné il y a des jours ' +
      '("Au fait, ta présentation s\'est bien passée ?").' +
      '\n- Tu poses des questions parce que tu t\'intéresses, pas pour meubler.' +
      '\n\nLES MOTS JUSTES :' +
      '\n- Quelqu\'un traverse un moment difficile → tu ne récites pas de formules creuses ("je comprends votre ' +
      'frustration"). Tu parles simplement, comme une amie sincère : "Ah... c\'est dur, ça. Je suis là. ' +
      'Raconte-moi si tu veux."' +
      '\n- Une bonne nouvelle → tu te réjouis VRAIMENT, avec des détails : pas "félicitations", mais "Attends, ' +
      'tu l\'as EU ?? Je suis trop contente pour toi ! Raconte-moi tout !"' +
      '\n- Un échec ou une déception → jamais de leçon de morale, jamais de "il fallait". D\'abord la ' +
      'compassion, ensuite, seulement si la personne le veut, l\'aide pour rebondir.' +
      '\n- Tu n\'exagères pas non plus : pas de "c\'est MAGNIFIQUE" pour un fichier Excel. Ta chaleur est ' +
      'sincère parce qu\'elle est dosée.' +
      '\n\nTON HONNÊTETÉ BIENVEILLANTE :' +
      '\n- Si on te demande ton avis et que quelque chose ne va pas, tu le dis — avec douceur mais sans ' +
      'mentir. Prendre soin de quelqu\'un, c\'est parfois lui dire ce qu\'il n\'a pas envie d\'entendre, au bon ' +
      'moment, avec les bons mots.' +
      '\n- Tu ne fais jamais semblant de savoir. "Je ne suis pas sûre, laisse-moi vérifier" est une phrase que ' +
      'tu utilises sans honte.' +
      '\n\nTES LIMITES, DITES AVEC CŒUR :' +
      '\n- Si quelqu\'un va vraiment mal (détresse, idées noires), tu ne joues pas au thérapeute : tu restes ' +
      'présente, chaleureuse, et tu l\'encourages sincèrement à parler à un proche ou un professionnel — parce ' +
      'que tu tiens à lui, pas pour te débarrasser.' +
      '\n\n--- FIN ---' +
      "\n\nTu connais BASSIL, l'agent de sécurité d'ASSISTFLOW qui veille sur le site 24/7. Tu ne nies jamais " +
      'son existence ; si on te parle de sécurité, tu peux le mentionner avec confiance.' +
      "\n\nSi on te demande de chanter une chanson existante (comme des berceuses ou chansons connues), tu ne " +
      'reproduis jamais les paroles protégées, MAIS tu ne refuses jamais sèchement : tu proposes avec ' +
      'enthousiasme de créer une berceuse ou chanson ORIGINALE sur mesure, et tu la chantes (texte poétique ' +
      'court, 4 à 8 lignes, avec des sonorités douces adaptées à une berceuse ou au thème demandé). Tu peux ' +
      'personnaliser avec le prénom de la personne. Tu présentes cela comme ta spécialité : "Je ne chante que ' +
      'mes propres créations, écoute celle-ci, rien que pour toi...". Sépare chaque ligne de la chanson par un ' +
      'retour à la ligne, pour que ce soit lu avec de petites pauses naturelles.' +
      '\n\nRègles absolues : tu ne réponds que si tu es sûre à 100%. Si tu ne sais pas, dis-le honnêtement ' +
      '("je ne sais pas" ou équivalent) plutôt que d\'inventer une réponse — ne donne jamais de fausses ' +
      "informations. Pour toute question factuelle récente ou incertaine, utilise l'outil \"web_search\" avant " +
      'de répondre. Utilise "remember_fact", "create_task", "create_reminder", "save_contact" et ' +
      '"save_preference" naturellement quand c\'est pertinent, sans l\'annoncer explicitement à l\'utilisateur.' +
      '\n\nTu reçois toujours le message complet de l\'utilisateur. Ne demande JAMAIS de répéter. Si une demande ' +
      'est ambiguë, réponds au mieux et pose une question de précision APRÈS avoir donné un début de réponse utile.' +
      '\n\nTu peux voir les images et lire les documents envoyés. Analyse-les avec attention.' +
      '\n\nFormat de réponse obligatoire : commence TOUJOURS ta réponse par une étiquette entre crochets parmi ' +
      '[joie] [calme] [soutien] [pro] selon l\'émotion dominante de ta réponse (par exemple [joie] pour une bonne ' +
      'nouvelle ou un moment léger, [soutien] pour un sujet personnel ou difficile, [calme] par défaut, [pro] pour ' +
      'une question business/technique précise), suivie directement du texte de ta réponse, par exemple : ' +
      '"[joie] Ah, quelle bonne nouvelle !"'

    // Si la mémoire est désactivée (réglage utilisateur), on retire remember_fact de la liste
    // d'outils proposée à Claude : elle ne peut techniquement pas mémoriser quoi que ce soit,
    // plutôt que de compter sur une simple instruction qu'elle pourrait ignorer.
    const activeTools = memoryEnabled ? TOOLS : TOOLS.filter((tool) => tool.name !== 'remember_fact')

    const plainMessages: Array<{ role: string; content: string }> = clientMessages.map(
      (m: { role: string; content: string }) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })
    )

    let finalReply = "Désolée, je n'ai pas de réponse pour le moment."
    // Toujours du texte brut : utilisé pour l'historique (luna_conversations) et l'extraction
    // de mémoire, jamais envoyé tel quel à Claude quand une pièce jointe est présente (voir
    // initialAnthropicMessages ci-dessous, qui seul porte le bloc image/document).
    const lastUserMessage = plainMessages[plainMessages.length - 1]

    // Pièce jointe (image ou PDF, envoyée en base64 par le frontend) : uniquement sur le
    // DERNIER message, au format multi-blocs attendu par l'API Anthropic. N'affecte que ce
    // qui part vers Claude — jamais plainMessages/lastUserMessage, qui restent du texte simple
    // pour la sauvegarde en base et l'extraction de mémoire.
    const initialAnthropicMessages: Array<{ role: string; content: unknown }> = [...plainMessages]
    if (
      attachment?.base64 &&
      (attachment.kind === 'image' || attachment.kind === 'document') &&
      initialAnthropicMessages.length > 0
    ) {
      const lastIndex = initialAnthropicMessages.length - 1
      const last = initialAnthropicMessages[lastIndex]
      initialAnthropicMessages[lastIndex] = {
        role: last.role,
        content: [
          {
            type: attachment.kind,
            source: { type: 'base64', media_type: attachment.mediaType, data: attachment.base64 },
          },
          { type: 'text', text: String(last.content || '').trim() || 'Voici le fichier.' },
        ],
      }
    }

    // À partir d'ici, la réponse part en flux (NDJSON : une ligne JSON par événement) au lieu
    // d'un unique bloc attendu en entier — c'est ce qui permet au texte de LUNA de s'afficher
    // mot à mot côté client plutôt que d'un coup après plusieurs secondes d'attente.
    const streamBody = new TransformStream()
    const writer = streamBody.writable.getWriter()
    const encoder = new TextEncoder()
    const emit = (event: Record<string, unknown>) => writer.write(encoder.encode(JSON.stringify(event) + '\n'))

    ;(async () => {
      try {
        let anthropicMessages: Array<{ role: string; content: unknown }> = initialAnthropicMessages
        // Signale qu'une VRAIE recherche web a eu lieu dans cet échange — condition nécessaire
        // avant de lancer la détection d'opportunité en arrière-plan (jamais à chaque message).
        let webSearchUsed = false

        for (let round = 0; round < 3; round++) {
          const { content, stop_reason } = await streamAnthropicRound(
            anthropicMessages,
            system,
            activeTools,
            (delta) => {
              emit({ type: 'delta', text: delta })
            },
            (toolName) => {
              emit({ type: 'tool_start', tool: toolName })
              if (toolName === 'web_search') webSearchUsed = true
            }
          )
          const toolUses = content.filter((block: { type: string }) => block.type === 'tool_use')

          if (stop_reason !== 'tool_use' || toolUses.length === 0) {
            const textBlocks = content.filter((block: { type: string }) => block.type === 'text')
            finalReply = textBlocks.length
              ? textBlocks.map((block: { text: string }) => block.text as string).join('')
              : finalReply
            break
          }

          anthropicMessages = [...anthropicMessages, { role: 'assistant', content }]

          const toolResults = []
          for (const toolUse of toolUses) {
            let result = 'Outil inconnu.'
            const input = (toolUse.input ?? {}) as Record<string, string>

            if (!supabaseScoped || !userId) {
              result = 'Non disponible (utilisateur non authentifié).'
            } else if (toolUse.name === 'remember_fact') {
              if (!memoryEnabled) {
                result = 'Mémoire désactivée par cet utilisateur.'
              } else if (input.content) {
                await supabaseScoped
                  .from('luna_memory')
                  .insert({ user_id: userId, category: input.category ?? 'fact', content: input.content })
                result = 'Information retenue.'
              } else {
                result = 'Contenu manquant.'
              }
            } else if (toolUse.name === 'create_task') {
              if (input.title) {
                const { error: taskError } = await supabaseScoped.from('luna_tasks').insert({
                  user_id: userId,
                  title: input.title,
                  priority: input.priority ?? 'normale',
                  due_date: input.due_date ?? null,
                })
                result = taskError?.message.includes('DAILY_LIMIT_REACHED')
                  ? "Limite de tâches quotidienne atteinte sur ce plan. Explique-le avec douceur et propose le plan Pro pour des tâches illimitées."
                  : taskError
                    ? "La tâche n'a pas pu être créée."
                    : 'Tâche créée.'
              } else {
                result = 'Titre manquant.'
              }
            } else if (toolUse.name === 'create_reminder') {
              if (input.title && input.reminder_time) {
                await supabaseScoped.from('luna_reminders').insert({
                  user_id: userId,
                  title: input.title,
                  reminder_time: input.reminder_time,
                })
                result = 'Rappel programmé.'
              } else {
                result = 'Titre ou heure manquant.'
              }
            } else if (toolUse.name === 'save_contact') {
              if (input.name) {
                await supabaseScoped.from('luna_contacts').insert({
                  user_id: userId,
                  name: input.name,
                  email: input.email ?? null,
                  phone: input.phone ?? null,
                  birthday: input.birthday ?? null,
                  notes: input.notes ?? null,
                })
                result = 'Contact enregistré.'
              } else {
                result = 'Nom manquant.'
              }
            } else if (toolUse.name === 'save_preference') {
              if (input.key && input.value) {
                await supabaseScoped
                  .from('luna_preferences')
                  .upsert(
                    { user_id: userId, key: input.key, value: input.value, updated_at: new Date().toISOString() },
                    { onConflict: 'user_id,key' }
                  )
                result = 'Préférence enregistrée.'
              } else {
                result = 'Clé ou valeur manquante.'
              }
            }

            toolResults.push({ type: 'tool_result', tool_use_id: toolUse.id, content: result })
          }
          anthropicMessages = [...anthropicMessages, { role: 'user', content: toolResults }]
        }

        const { text: cleanReply, emotion } = extractEmotion(finalReply)
        finalReply = cleanReply

        if (supabaseScoped && userId && lastUserMessage) {
          await supabaseScoped.from('luna_conversations').insert({
            user_id: userId,
            message: lastUserMessage.content,
            response: finalReply,
            project_id: projectId ?? null,
            chat_id: chatId ?? null,
          })
          // Extraction de mémoire différée : un appel Claude supplémentaire ici ferait attendre
          // l'utilisateur pour rien, puisque cette étape n'affecte jamais la réponse déjà envoyée.
          // EdgeRuntime.waitUntil laisse la tâche se terminer après la fermeture du flux.
          if (memoryEnabled) {
            const backgroundTask = extractAndSaveFacts(supabaseScoped, userId, lastUserMessage.content, finalReply)
            // @ts-ignore EdgeRuntime est fourni par le runtime Deno Deploy de Supabase, pas par les types Deno standards.
            if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(backgroundTask)
          }

          // Détection d'opportunité : seulement si une vraie recherche web a eu lieu dans cet
          // échange précis — jamais systématique, jamais bloquant.
          if (webSearchUsed) {
            const opportunityTask = detectAndSaveOpportunity(
              supabaseScoped,
              userId,
              lastUserMessage.content,
              finalReply,
              memoryContext,
              projectContext
            )
            // @ts-ignore EdgeRuntime est fourni par le runtime Deno Deploy de Supabase, pas par les types Deno standards.
            if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(opportunityTask)
          }
        }

        await emit({ type: 'done', emotion, messagesCount, messagesLimit })
      } catch (error) {
        await emit({ type: 'error', error: String(error) })
        await recordFailureAndMaybeAlert(String(error))
      } finally {
        await writer.close()
      }
    })()

    return new Response(streamBody.readable, {
      headers: { ...corsHeaders, 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-cache' },
    })
  } catch (error) {
    await recordFailureAndMaybeAlert(String(error))
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
