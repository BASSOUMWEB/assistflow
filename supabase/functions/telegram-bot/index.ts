// Bot Telegram pour LUNA — reçoit les messages via webhook, répond avec la même personnalité et
// la même identité que sur le site (voir ../_shared/luna-persona.ts), avec une mémoire propre à
// chaque utilisateur Telegram (chat_id), totalement séparée des comptes du site (pas de JWT
// Supabase pour un utilisateur Telegram, donc pas de lien avec un compte ASSISTFLOW existant).
//
// Déploiement : supabase functions deploy telegram-bot
// Secrets requis :
//   supabase secrets set TELEGRAM_BOT_TOKEN=...          (donné par @BotFather)
//   supabase secrets set TELEGRAM_WEBHOOK_SECRET=...      (choisi par vous, chaîne aléatoire)
//   ANTHROPIC_API_KEY déjà configuré pour luna-chat, réutilisé ici.
//
// Portée volontairement réduite par rapport au site : LUNA garde ici sa personnalité, son
// identité et une mémoire long terme (remember_fact), mais PAS les outils rendez-vous/tâches/
// opportunités — ces tables sont liées par clé étrangère à de vrais comptes Supabase (auth.users),
// qu'un utilisateur Telegram n'a pas. À reconsidérer si un jour les comptes Telegram et
// ASSISTFLOW sont reliés (ex. code de liaison tapé par l'utilisateur).

import { createClient } from 'npm:@supabase/supabase-js@2'
import { buildLunaSystemPrompt, extractEmotion } from '../_shared/luna-persona.ts'

const TELEGRAM_BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN')
const TELEGRAM_WEBHOOK_SECRET = Deno.env.get('TELEGRAM_WEBHOOK_SECRET')
const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')?.trim()
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const MODEL = 'claude-sonnet-5'
const TELEGRAM_API = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`

const TOOLS = [
  { type: 'web_search_20250305', name: 'web_search', max_uses: 3 },
  {
    name: 'remember_fact',
    description:
      "Enregistre durablement une information sur l'utilisateur (préférence, objectif, habitude, fait personnel) pour t'en souvenir. À utiliser naturellement, sans l'annoncer.",
    input_schema: {
      type: 'object',
      properties: {
        category: { type: 'string', enum: ['preference', 'goal', 'fact', 'habit'] },
        content: { type: 'string', description: 'Le fait à retenir, formulé clairement et brièvement' },
      },
      required: ['category', 'content'],
    },
  },
]

const TOOLS_INSTRUCTIONS =
  'Utilise "remember_fact" naturellement quand c\'est pertinent, sans l\'annoncer explicitement à ' +
  "l'utilisateur — mais reste sélective : chaque outil utilisé retarde ta réponse, donc n'en appelle jamais " +
  "pour un simple échange informel ou quand l'information n'a clairement aucune valeur à retenir. Tu n'as " +
  'PAS accès ici aux rendez-vous, tâches ou opportunités du site ASSISTFLOW — si on te le demande, dis avec ' +
  'douceur que cette fonction est disponible sur le site (assistflow-ai.com), pas encore ici sur Telegram.'

// Anti-abus : même principe que luna-chat (fenêtre glissante en mémoire), gardé simple et
// spécifique à cette fonction plutôt que partagé — la réinitialisation au redémarrage à froid est
// une défense complémentaire, pas un remplacement d'un vrai rate limiting côté plateforme.
const RATE_LIMIT_MAX = 20
const RATE_LIMIT_WINDOW_MS = 60_000
const requestLog = new Map<string, number[]>()
function isRateLimited(chatId: string): boolean {
  const now = Date.now()
  const timestamps = (requestLog.get(chatId) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS)
  timestamps.push(now)
  requestLog.set(chatId, timestamps)
  return timestamps.length > RATE_LIMIT_MAX
}

async function callAnthropic(messages: unknown[], system: string, tools: unknown[] | null) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
      'anthropic-beta': 'web-search-2025-03-05',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: tools ? 1024 : 300,
      system,
      ...(tools ? { tools } : {}),
      messages,
    }),
  })
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

async function sendTelegramMessage(chatId: number, text: string) {
  // Telegram limite un message à 4096 caractères — découpé au cas où une réponse serait plus
  // longue (rare vu la consigne "réponses courtes", mais mieux vaut ne jamais échouer sur ça).
  const MAX_LEN = 4000
  const chunks: string[] = []
  let remaining = text
  while (remaining.length > MAX_LEN) {
    chunks.push(remaining.slice(0, MAX_LEN))
    remaining = remaining.slice(MAX_LEN)
  }
  chunks.push(remaining)

  for (const chunk of chunks) {
    await fetch(`${TELEGRAM_API}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: chunk }),
    })
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok')

  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_WEBHOOK_SECRET || !ANTHROPIC_API_KEY || !SUPABASE_URL || !SERVICE_ROLE_KEY) {
    console.error('[telegram-bot] secrets manquants')
    return new Response('ok') // toujours 200 à Telegram, même en erreur de config (sinon il réessaiera en boucle)
  }

  // Telegram signe chaque appel webhook avec ce header, dont la valeur est celle choisie au
  // moment de setWebhook — rejette toute requête qui ne vient pas réellement de Telegram.
  if (req.headers.get('x-telegram-bot-api-secret-token') !== TELEGRAM_WEBHOOK_SECRET) {
    return new Response('forbidden', { status: 403 })
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

  try {
    const update = await req.json()
    const message = update?.message
    const chatId = message?.chat?.id
    const text = message?.text?.trim()
    if (!chatId || !text) return new Response('ok')

    const chatIdStr = String(chatId)
    if (isRateLimited(chatIdStr)) {
      await sendTelegramMessage(chatId, 'Doucement 💜 réessaie dans une minute.')
      return new Response('ok')
    }

    const firstName = message?.from?.first_name ?? ''
    const username = message?.from?.username ?? null

    const { data: existingUser } = await admin
      .from('telegram_users')
      .select('first_name, last_seen_at')
      .eq('chat_id', chatIdStr)
      .maybeSingle()

    const isFirstEver = !existingUser
    const hoursSinceLastSeen = existingUser
      ? (Date.now() - new Date(existingUser.last_seen_at).getTime()) / 3_600_000
      : 0

    await admin
      .from('telegram_users')
      .upsert(
        { chat_id: chatIdStr, first_name: firstName || existingUser?.first_name || null, username, last_seen_at: new Date().toISOString() },
        { onConflict: 'chat_id' }
      )

    if (text === '/start') {
      const welcome = isFirstEver
        ? `🌙 Bonjour${firstName ? ` ${firstName}` : ''} ! Je suis LUNA, l'assistante d'ASSISTFLOW AI, créée par Hawa Bassoum. Ravie de te retrouver ici sur Telegram — parle-moi comme tu le ferais sur le site, je me souviendrai de nos échanges. 💜`
        : `🌙 Bon retour${firstName ? ` ${firstName}` : ''} ! Je suis toujours là. De quoi veux-tu parler ?`
      await admin.from('telegram_conversations').insert({ chat_id: chatIdStr, message: text, response: welcome })
      await sendTelegramMessage(chatId, welcome)
      return new Response('ok')
    }

    const [memoryRes, historyRes] = await Promise.all([
      admin
        .from('telegram_memory')
        .select('category, content')
        .eq('chat_id', chatIdStr)
        .order('created_at', { ascending: false })
        .limit(20),
      admin
        .from('telegram_conversations')
        .select('message, response')
        .eq('chat_id', chatIdStr)
        .order('created_at', { ascending: false })
        .limit(10),
    ])

    const memoryLines = (memoryRes.data ?? []).map((m: { category: string; content: string }) => `- (${m.category}) ${m.content}`)
    let contextBlocks = memoryLines.length
      ? `\n\nCe que tu sais déjà sur cette personne :\n${memoryLines.join('\n')}`
      : ''

    if (isFirstEver) {
      contextBlocks +=
        "\n\nC'est la toute première fois que cette personne te parle sur Telegram : présente-toi " +
        'chaleureusement avant de répondre à sa demande.'
    } else if (hoursSinceLastSeen >= 1) {
      const label = hoursSinceLastSeen >= 24 ? `${Math.floor(hoursSinceLastSeen / 24)} jour(s)` : `${Math.round(hoursSinceLastSeen)} heure(s)`
      contextBlocks += `\n\nCette personne revient après une absence d'environ ${label}. Accueille-la chaleureusement pour son retour, avec une formulation variée, sans être répétitive.`
    }

    const system = buildLunaSystemPrompt({
      language: 'fr',
      firstName,
      contextBlocks,
      toolsInstructions: TOOLS_INSTRUCTIONS,
    })

    // Historique récent (le plus ancien en premier) pour donner le fil de la conversation à Claude.
    const history = (historyRes.data ?? []).reverse().flatMap((row: { message: string; response: string }) => [
      { role: 'user', content: row.message },
      { role: 'assistant', content: row.response },
    ])

    let anthropicMessages: Array<{ role: string; content: unknown }> = [...history, { role: 'user', content: text }]
    let finalReply = "Désolée, je n'ai pas de réponse pour le moment."

    for (let round = 0; round < 3; round++) {
      const data = await callAnthropic(anthropicMessages, system, TOOLS)
      const content = data.content ?? []
      const toolUses = content.filter((b: { type: string }) => b.type === 'tool_use')

      if (data.stop_reason !== 'tool_use' || toolUses.length === 0) {
        const textBlocks = content.filter((b: { type: string }) => b.type === 'text')
        finalReply = textBlocks.length ? textBlocks.map((b: { text: string }) => b.text).join('') : finalReply
        break
      }

      anthropicMessages = [...anthropicMessages, { role: 'assistant', content }]
      const toolResults = []
      for (const toolUse of toolUses) {
        let result = 'Outil inconnu.'
        const input = (toolUse.input ?? {}) as Record<string, string>
        if (toolUse.name === 'remember_fact' && input.content) {
          await admin.from('telegram_memory').insert({
            chat_id: chatIdStr,
            category: ['fact', 'preference', 'goal', 'habit'].includes(input.category) ? input.category : 'fact',
            content: input.content,
          })
          result = 'Information retenue.'
        }
        toolResults.push({ type: 'tool_result', tool_use_id: toolUse.id, content: result })
      }
      anthropicMessages = [...anthropicMessages, { role: 'user', content: toolResults }]
    }

    const { text: cleanReply } = extractEmotion(finalReply)
    finalReply = cleanReply || finalReply

    await admin.from('telegram_conversations').insert({ chat_id: chatIdStr, message: text, response: finalReply })
    await sendTelegramMessage(chatId, finalReply)

    return new Response('ok')
  } catch (error) {
    console.error('[telegram-bot] erreur inattendue :', error)
    return new Response('ok') // toujours 200 : une erreur ne doit jamais faire boucler Telegram en réessais
  }
})
