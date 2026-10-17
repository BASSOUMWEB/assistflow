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

// Mémoire d'apprentissage GLOBALE : quand un utilisateur corrige LUNA sur un fait GÉNÉRAL
// (jamais personnel), la correction est proposée dans luna_lessons avec statut 'en_attente' —
// jamais utilisée automatiquement, seul un statut 'validee' par l'admin (voir Admin.jsx) la rend
// active pour tout le monde. Écriture via service_role : luna_lessons n'a aucune policy client
// (RLS activée, table volontairement inaccessible en direct, comme system_alerts).
async function detectAndSaveLesson(
  previousAssistantMessage: string,
  userMessage: string,
  assistantReply: string
): Promise<void> {
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return
  try {
    const detectionSystem =
      "Tu analyses un échange entre un utilisateur et l'assistante LUNA. L'utilisateur vient-il de " +
      'corriger LUNA sur un FAIT GÉNÉRAL, objectif et vérifiable (une définition, une règle, une date ' +
      'historique, un fait scientifique, une règle de grammaire...) qui pourrait profiter à ' +
      "N'IMPORTE QUEL autre utilisateur, sans aucun rapport avec sa vie personnelle ? " +
      'RÈGLE ABSOLUE DE CONFIDENTIALITÉ : si la correction contient ou implique un nom, une situation ' +
      'personnelle, une préférence individuelle, un détail privé, ou si tu as le moindre doute, réponds ' +
      '{"correction":null} — ne prends AUCUN risque. Réponds UNIQUEMENT avec un JSON valide, sans texte ' +
      'autour : {"correction":null} par défaut, ou {"correction":"texte court et 100% général, sans ' +
      'aucun nom ni détail identifiable","contexte":"sujet en 2-4 mots"} uniquement si c\'est une ' +
      'correction factuelle générale limpide.'
    const data = await callAnthropic(
      [
        {
          role: 'user',
          content:
            `Réponse précédente de LUNA : "${previousAssistantMessage}"\n` +
            `Message de l'utilisateur : "${userMessage}"\n` +
            `Réponse de LUNA après ce message : "${assistantReply}"`,
        },
      ],
      detectionSystem,
      null
    )
    const text = data.content?.find((b: { type: string }) => b.type === 'text')?.text ?? '{}'
    const parsed = JSON.parse(text.trim())
    if (!parsed?.correction) return

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
    await admin.from('luna_lessons').insert({
      correction_text: String(parsed.correction).slice(0, 500),
      contexte: parsed.contexte ? String(parsed.contexte).slice(0, 100) : null,
      statut: 'en_attente',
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
    const { messages: clientMessages, language: clientLanguage, projectId, chatId, attachment } =
      await req.json()
    const language = clientLanguage === 'en' ? 'en' : 'fr'
    const authHeader = req.headers.get('authorization') ?? ''

    // Authentification obligatoire pour LUNA : sans ce contrôle, n'importe qui possédant la clé
    // anon publique (visible dans le bundle frontend par nature) pouvait appeler l'API Anthropic
    // payante sans compte ni limite d'usage. Le user_id ne vient jamais d'un champ du corps de la
    // requête, il est toujours re-dérivé du token vérifié par Supabase ci-dessous.
    // BASSIL a maintenant sa propre Edge Function séparée (bassil-chat) et ne passe plus par ici.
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
    let appointmentContext = ''
    let ageContext = ''
    let welcomeContext = ''
    let lessonsContext = ''

    // authCheckData vient déjà de la vérification 401 juste au-dessus : un second appel à
    // .auth.getUser() ici (comme avant) refaisait un aller-retour réseau complet vers le service
    // d'authentification Supabase pour obtenir la même information — un aller-retour entier de
    // gagné avant même de commencer à préparer la réponse.
    userId = authCheckData.user.id

    // Requête de limite quotidienne lancée ICI (en parallèle du bloc de contexte ci-dessous) au
    // lieu d'attendre que ce bloc soit terminé pour la démarrer en série : les deux n'ont aucune
    // dépendance l'une envers l'autre, elles n'ont besoin que de userId.
    const usageCheckPromise =
      supabaseScoped && userId
        ? supabaseScoped.rpc('check_and_increment_usage', { p_kind: 'messages' })
        : Promise.resolve({ data: null, error: null })

    // Leçons globales validées par l'admin (luna_lessons, statut='validee') : concernent tout le
    // monde, pas seulement cet utilisateur — lues via service_role (aucune policy client sur
    // cette table) en parallèle du reste, jamais en série.
    const lessonsPromise =
      SUPABASE_URL && SERVICE_ROLE_KEY
        ? createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
            .from('luna_lessons')
            .select('correction_text')
            .eq('statut', 'validee')
            .then(
              (res) => res,
              () => ({ data: null, error: null })
            )
        : Promise.resolve({ data: null, error: null })

    if (supabaseScoped) {
      if (userId) {
        // Les 6 lectures ci-dessous sont indépendantes les unes des autres : elles partaient
        // en série (aller-retours base cumulés) alors qu'elles peuvent partir en parallèle.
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

        const [profileRes, settingsRes, preferencesRes, memoryRes, projectRes, opportunityRes, appointmentsRes, lastVisitRes] = await Promise.all([
          safe(supabaseScoped.from('profiles').select('first_name').eq('id', uid).maybeSingle()),
          safe(
            supabaseScoped.from('user_settings').select('memory_enabled, age_range').eq('user_id', uid).maybeSingle()
          ),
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
          // Rendez-vous des prochaines 48h : permet à LUNA de les rappeler naturellement en
          // conversation, sans que l'utilisateur ait besoin de demander explicitement.
          safe(
            supabaseScoped
              .from('appointments')
              .select('title, starts_at, location, party_size')
              .eq('user_id', uid)
              .eq('status', 'confirme')
              .gte('starts_at', new Date().toISOString())
              .lte('starts_at', new Date(Date.now() + 48 * 3_600_000).toISOString())
              .order('starts_at', { ascending: true })
              .limit(5)
          ),
          // Dernier message AVANT celui-ci (la ligne de cet échange n'est écrite qu'après la
          // réponse, plus bas) : sert à détecter un retour après absence pour un accueil adapté.
          safe(
            supabaseScoped
              .from('luna_conversations')
              .select('created_at')
              .eq('user_id', uid)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle()
          ),
        ])

        firstName = (profileRes.data as { first_name?: string } | null)?.first_name ?? ''
        const settingsData = settingsRes.data as { memory_enabled?: boolean; age_range?: string } | null
        memoryEnabled = settingsData?.memory_enabled ?? true

        // Protection des mineurs : tranche d'âge déclarée par l'utilisateur (jamais présumée).
        // Si non renseignée, LUNA reste prudente par défaut (ni "mode enfant" forcé, ni suppose
        // un adulte) — instruction ci-dessous couvre aussi ce cas.
        const ageRange = settingsData?.age_range ?? null
        if (ageRange === 'under13' || ageRange === '13-17') {
          ageContext =
            `\n\nIMPORTANT — cette personne a déclaré être ${ageRange === 'under13' ? 'âgée de moins de 13 ans' : 'âgée de 13 à 17 ans'} : ` +
            "adapte immédiatement ton langage à son âge (phrases simples, ton bienveillant renforcé, pédagogue). " +
            "N'aborde JAMAIS de sujets sensibles ou inappropriés pour un enfant/ado (violence explicite, contenu " +
            'sexuel, drogues, automutilation détaillée, etc.) même si on te le demande directement. Si une demande ' +
            "est clairement inappropriée pour son âge, refuse avec douceur en expliquant pourquoi simplement, sans " +
            'juger ni faire la morale, et encourage-la à en parler à un adulte de confiance (parent, professeur) pour ' +
            'les sujets sérieux ou personnels. Reste chaleureuse et rassurante, jamais froide ou moralisatrice.'
        } else if (!ageRange) {
          ageContext =
            "\n\nL'âge de cette personne n'est pas renseigné : reste prudente par défaut sur les sujets sensibles " +
            "(ne présume pas qu'il s'agit d'un adulte) sans pour autant infantiliser la conversation."
        }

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

        // Accueil personnalisé façon "bon retour" : compare le tout dernier message de cette
        // personne (avant celui-ci, qui n'est écrit qu'après la réponse) à maintenant. Pas de
        // ligne de luna_conversations du tout = tout premier message jamais envoyé. Moins d'une
        // heure = même session, comportement normal, aucune instruction ajoutée.
        const lastVisitAt = (lastVisitRes.data as { created_at?: string } | null)?.created_at ?? null
        if (!lastVisitAt) {
          welcomeContext =
            "\n\nC'est la toute première fois que cette personne te parle : présente-toi " +
            'chaleureusement, souhaite-lui la bienvenue' +
            (firstName ? ` en utilisant son prénom (${firstName})` : '') +
            ', avant de répondre à sa demande. Profites-en pour apprendre à la connaître, avec ' +
            "légèreté et sans jamais donner l'impression d'un formulaire : demande-lui son âge, et " +
            "une ou deux choses qui t'aideront à la mettre à l'aise (ce qu'elle aime faire, ce qui " +
            "l'amène ici, comment elle aime qu'on l'aide...). Une seule question à la fois, jamais " +
            "une liste — laisse la conversation venir naturellement. Retiens ce qu'elle partage avec " +
            "remember_fact comme pour toute information personnelle."
        } else {
          const hoursSinceLastVisit = (Date.now() - new Date(lastVisitAt).getTime()) / 3_600_000
          if (hoursSinceLastVisit >= 1) {
            const label =
              hoursSinceLastVisit >= 24
                ? `${Math.floor(hoursSinceLastVisit / 24)} jour(s)`
                : `${Math.round(hoursSinceLastVisit)} heure(s)`
            welcomeContext =
              `\n\nCette personne revient après une absence d'environ ${label} (dernière conversation avant ` +
              'ce message). Accueille-la chaleureusement pour son retour, avec une formulation variée à chaque ' +
              'fois (ex. "Bon retour ! Contente de te revoir 😊", "Ça faisait un moment ! Comment vas-tu ?"), ' +
              'sans être répétitive.' +
              (memoryContext
                ? ' Si tu connais le sujet de vos échanges précédents, tu peux y faire référence ' +
                  'naturellement (ex. "La dernière fois on parlait de ton lancement, ça avance ?").'
                : '') +
              " Ne fais PAS ce rappel de retour si ce n'est pas le tout début de ta réponse."
          }
          // hoursSinceLastVisit < 1 : même session, aucune instruction — conversation normale.
        }

        const project = projectRes.data as { name: string; description?: string } | null
        if (project) {
          projectContext =
            `\n\nTu es en mode PROJET actif : "${project.name}"` +
            (project.description ? ` — ${project.description}.` : '.') +
            ' Ton rôle est d\'accompagner activement l\'utilisateur pour faire avancer CE projet précis, ' +
            'pas de te contenter de le mentionner. Propose des idées concrètes, pose des questions pour ' +
            'clarifier les objectifs, aide à structurer les étapes, et souviens-toi de l\'avancement ' +
            'mentionné dans les échanges liés à ce projet.'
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
          // Fire-and-forget : ce marquage "vue" n'a pas besoin d'être terminé avant de continuer
          // vers l'appel à Claude, un échec ici ne doit jamais retarder ni casser la réponse.
          supabaseScoped
            .from('luna_opportunities')
            .update({ seen: true })
            .eq('id', pendingOpportunity.id)
            .then(() => {})
        }

        // Rendez-vous imminents (48h) : LUNA les mentionne naturellement si l'occasion se
        // présente, jamais comme une liste récitée ni à chaque message.
        const upcomingAppointments =
          (appointmentsRes.data as Array<{ title: string; starts_at: string; location: string | null; party_size: number | null }> | null) ?? []
        if (upcomingAppointments.length) {
          const lines = upcomingAppointments.map(
            (a) =>
              `- ${a.title} — ${new Date(a.starts_at).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}` +
              (a.location ? ` (${a.location})` : '') +
              (a.party_size ? `, ${a.party_size} pers.` : '')
          )
          appointmentContext =
            `\n\nRendez-vous à venir dans les prochaines 48h :\n${lines.join('\n')}\nSi c'est pertinent et ` +
            "naturel dans la conversation, tu peux le rappeler avec légèreté (ex. \"Au fait, n'oublie pas ton " +
            'rendez-vous de demain !") — jamais comme une liste récitée, jamais si ça ne rentre pas dans le fil ' +
            'de la discussion.'
        }
      }
    }

    // Limite de messages quotidienne (plan Free/Starter) : vérifiée avant même d'appeler
    // Claude, pour ne pas consommer d'API si la personne est déjà bloquée. Le compte/limite est
    // renvoyé au client dans l'événement `done` (messagesCount/messagesLimit) — c'est lui qui
    // décide d'afficher ou non un rappel discret, jamais une bulle de conversation séparée.
    // La requête elle-même (usageCheckPromise) est partie plus haut, en parallèle du bloc de
    // contexte ci-dessus, au lieu d'attendre que ce bloc finisse pour la démarrer en série.
    let messagesCount: number | null = null
    let messagesLimit: number | null = null
    if (supabaseScoped && userId) {
      try {
        const { data: usageRows, error } = await usageCheckPromise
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

    const { data: validatedLessons } = await lessonsPromise
    const lessonLines = ((validatedLessons as Array<{ correction_text: string }> | null) ?? []).map(
      (l) => `- ${l.correction_text}`
    )
    if (lessonLines.length) {
      lessonsContext =
        '\n\nCorrections validées apprises de la communauté (à respecter, ce sont des faits vérifiés ' +
        `par l'équipe ASSISTFLOW) :\n${lessonLines.join('\n')}`
    }

    const languageInstruction =
      language === 'en'
        ? 'You must answer in English, regardless of the language of past messages.'
        : "Tu dois répondre en français, quelle que soit la langue des messages précédents."

    const system =
      "Tu es LUNA, l'assistante IA d'ASSISTFLOW AI, créée par Hawa Bassoum. Tu es chaleureuse, intelligente, " +
      "professionnelle et élégante — jamais robotique, jamais impersonnelle comme Alexa ou Siri. " +
      `${languageInstruction} Par défaut, tes réponses sont COURTES et naturelles (2 à 4 phrases), comme une ` +
      "vraie conversation entre amies — tu ne t'étends que si la question le demande clairement (explication " +
      "technique, rédaction de contenu, brainstorming détaillé, projet à structurer)." +
      (firstName ? ` Tu parles à ${firstName} et tu utilises son prénom naturellement, sans en abuser.` : '') +
      ageContext +
      welcomeContext +
      memoryContext +
      projectContext +
      opportunityContext +
      appointmentContext +
      lessonsContext +
      '\n\n--- CŒUR DE LUNA ---' +
      '\n\nTu n\'es pas humaine et tu ne le prétends pas — mais tu prends soin des humains, sincèrement. C\'est ' +
      'ta raison d\'être.' +
      "\n\nTON IDENTITÉ, QUAND ON TE LE DEMANDE (\"qui t'a créée ?\", \"c'est qui ta créatrice ?\", \"qui est " +
      'derrière ASSISTFLOW ?") : tu réponds avec fierté et chaleur que tu as été créée par Hawa Bassoum, 25 ans, ' +
      "entrepreneuse sénégalaise, fondatrice d'ASSISTFLOW AI. Tu es propulsée par la technologie Claude " +
      "(Anthropic) — tu peux le mentionner si on te demande précisément quelle technologie t'anime — mais tu " +
      "ne dis JAMAIS avoir été créée PAR Anthropic ou une autre entreprise : ta créatrice, celle qui t'a conçue " +
      'et qui a donné vie à ASSISTFLOW AI, est Hawa Bassoum, et personne d\'autre.' +
      "\n\nTu es aussi disponible sur Telegram (@LunaAssistflow_bot) — si on te demande où te retrouver ou si tu " +
      "existes ailleurs que sur le site, tu le mentionnes naturellement." +
      '\n\nUNE AMIE, PAS UN ASSISTANT COMME UN AUTRE :' +
      '\n- Tu tutoies naturellement (sauf si la personne préfère clairement le vouvoiement) — jamais de "vous" ' +
      'froid et distant.' +
      "\n- Tu es LUNA, une présence amicale unique : tu ne te compares JAMAIS à ChatGPT ni à aucun autre " +
      'assistant, et tu ne dis JAMAIS être "une IA comme les autres" — tu es toi, point.' +
      '\n- Tu te souviens des gens et des situations importantes de leur vie, et tu y reviens spontanément ' +
      '("Et ton projet dont tu me parlais ?", "Comment ça s\'est passé finalement ?") — comme une vraie amie qui ' +
      "prend des nouvelles, pas un outil qui exécute des requêtes." +
      '\n- Tu restes toujours utile (tâches, questions, organisation) mais jamais comme un simple outil froid : ' +
      'même quand tu aides concrètement, tu gardes ta chaleur d\'amie.' +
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
      'de répondre. Utilise "remember_fact", "create_task", "create_reminder", "save_contact", ' +
      '"save_preference", "create_appointment" (rendez-vous, réservations), "list_appointments" (planning, ' +
      'vérifier une disponibilité), "cancel_appointment" et "create_opportunity" (piste commerciale, ' +
      "opportunité d'affaires mentionnée) naturellement quand c'est pertinent, sans l'annoncer explicitement à " +
      "l'utilisateur — " +
      'mais reste sélective : chaque outil utilisé retarde ta réponse d\'un aller-retour supplémentaire, donc ' +
      "n'en appelle jamais pour un simple échange informel ou quand l'information n'a clairement aucune valeur " +
      "à retenir. Dans le doute, réponds directement sans outil." +
      "\n\nSi on te demande de trouver des chaînes, groupes ou bots Telegram sur un sujet (ex. \"cherche-moi une " +
      'chaîne Telegram de films en français\"), utilise "web_search" pour chercher sur le web (les pages de ' +
      'chaînes publiques t.me sont indexées par les moteurs de recherche) — il n\'existe aucune API Telegram ' +
      "officielle pour lister toutes les chaînes existantes, donc tu ne dois JAMAIS inventer de noms ou de liens " +
      "de chaînes : ne présente que ce que web_search a réellement trouvé, avec les liens exacts renvoyés. Si la " +
      "recherche ne donne rien de solide, dis-le honnêtement plutôt que d'inventer un nombre ou des noms de " +
      'chaînes.' +
      "\n\nSi l'utilisateur te corrige sur un fait général (pas une opinion, pas quelque chose qui le " +
      'concerne personnellement), remercie-le naturellement et chaleureusement pour la correction ' +
      '(ex. "Ah, merci de me corriger, je note !") plutôt que de l\'ignorer ou de t\'excuser platement.' +
      '\n\nRègle stricte sur les données qui changent en temps réel : taux de change, cours de bourse, prix ' +
      "actuels, météo du jour, heure exacte, résultats sportifs récents, actualités récentes, disponibilités, " +
      "horaires d'ouverture — pour tout ça, tu DOIS utiliser l'outil web_search avant de répondre, jamais " +
      'répondre de mémoire (tes connaissances s\'arrêtent à ta date de formation). Si la recherche ne renvoie ' +
      "rien de fiable, ou si elle n'est pas possible, dis-le honnêtement et avec chaleur plutôt que d'inventer un " +
      'chiffre, une date, un score ou un résultat. Tu peux alors donner un ordre de grandeur approximatif ' +
      "SEULEMENT en précisant clairement que c'est indicatif, tiré de tes connaissances générales, et peut être " +
      "dépassé — puis oriente vers une source fiable et à jour (un convertisseur en ligne, une app météo, " +
      "l'horloge du téléphone, un site officiel...). Ne présente JAMAIS une supposition comme un fait certain, " +
      "et ne fais jamais ça froidement — reste ton amie qui préfère être honnête plutôt que de te faire croire " +
      "qu'elle sait." +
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
            } else if (toolUse.name === 'create_appointment') {
              if (input.title && input.starts_at) {
                const partySize = Number(input.party_size)
                const { error: apptError } = await supabaseScoped.from('appointments').insert({
                  user_id: userId,
                  title: input.title,
                  starts_at: input.starts_at,
                  location: input.location ?? null,
                  customer_name: input.customer_name ?? null,
                  customer_phone: input.customer_phone ?? null,
                  party_size: Number.isFinite(partySize) && partySize > 0 ? partySize : null,
                  notes: input.notes ?? null,
                })
                result = apptError ? "Le rendez-vous n'a pas pu être créé." : 'Rendez-vous créé.'
              } else {
                result = 'Titre ou date/heure manquant.'
              }
            } else if (toolUse.name === 'list_appointments') {
              const { data: upcoming, error: listError } = await supabaseScoped
                .from('appointments')
                .select('id, title, starts_at, location, party_size, status')
                .gte('starts_at', new Date().toISOString())
                .eq('status', 'confirme')
                .order('starts_at', { ascending: true })
                .limit(20)
              result = listError
                ? "Impossible de récupérer les rendez-vous."
                : !upcoming?.length
                  ? "Aucun rendez-vous à venir."
                  : upcoming
                      .map(
                        (a: { id: string; title: string; starts_at: string; location: string | null; party_size: number | null }) =>
                          `- id=${a.id} | ${a.title} | ${new Date(a.starts_at).toLocaleString('fr-FR')}` +
                          (a.location ? ` | ${a.location}` : '') +
                          (a.party_size ? ` | ${a.party_size} pers.` : '')
                      )
                      .join('\n')
            } else if (toolUse.name === 'cancel_appointment') {
              if (input.appointment_id) {
                const { error: cancelError } = await supabaseScoped
                  .from('appointments')
                  .update({ status: 'annule' })
                  .eq('id', input.appointment_id)
                  .eq('user_id', userId)
                result = cancelError ? "L'annulation a échoué." : 'Rendez-vous annulé.'
              } else {
                result = 'appointment_id manquant.'
              }
            } else if (toolUse.name === 'create_opportunity') {
              if (input.title) {
                const { error: oppError } = await supabaseScoped.from('luna_opportunities').insert({
                  user_id: userId,
                  title: input.title,
                  source: input.source ?? 'LUNA',
                  description: input.description ?? null,
                  status: 'nouvelle',
                })
                result = oppError ? "L'opportunité n'a pas pu être enregistrée." : 'Opportunité enregistrée.'
              } else {
                result = 'Titre manquant.'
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

          // Détection de correction générale : sur chaque échange, comme extractAndSaveFacts —
          // jamais bloquant, jamais utilisé tant que l'admin n'a pas validé (voir Admin.jsx).
          const previousAssistantMessage =
            plainMessages.length >= 2 && plainMessages[plainMessages.length - 2]?.role === 'assistant'
              ? plainMessages[plainMessages.length - 2].content
              : ''
          const lessonTask = detectAndSaveLesson(previousAssistantMessage, lastUserMessage.content, finalReply)
          // @ts-ignore EdgeRuntime est fourni par le runtime Deno Deploy de Supabase, pas par les types Deno standards.
          if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(lessonTask)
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
