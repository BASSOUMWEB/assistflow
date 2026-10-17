// Fournisseur Anthropic (Claude) — chemin principal de LUNA : c'est le seul fournisseur qui
// gère aujourd'hui le tool-use complet (mémoire, tâches, contacts, préférences) et la
// recherche web native d'Anthropic (web_search_20250305, exécutée côté serveur Anthropic —
// pas de round-trip tool_result à gérer nous-mêmes, contrairement aux autres outils
// ci-dessous). Les fournisseurs OpenAI/Gemini (voir ../router.ts) ne gèrent pour l'instant
// que des réponses simples sans outils.

// .trim() défensif : un espace ou saut de ligne collé par erreur lors d'un copier-coller du
// secret suffit à faire échouer Anthropic avec "invalid x-api-key", silencieusement.
export const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')?.trim()
const MODEL = 'claude-sonnet-5'

export const TOOLS = [
  {
    type: 'web_search_20250305',
    name: 'web_search',
    max_uses: 3,
  },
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
  {
    name: 'create_task',
    description: "Crée une tâche pour l'utilisateur quand il te demande de lui rappeler de faire quelque chose.",
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        priority: { type: 'string', enum: ['basse', 'normale', 'haute'] },
        due_date: { type: 'string', description: 'Date ISO 8601, optionnelle' },
      },
      required: ['title'],
    },
  },
  {
    name: 'create_reminder',
    description: 'Programme un rappel ponctuel à une heure précise.',
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        reminder_time: { type: 'string', description: 'Date et heure ISO 8601' },
      },
      required: ['title', 'reminder_time'],
    },
  },
  {
    name: 'save_contact',
    description: "Enregistre une personne importante mentionnée par l'utilisateur.",
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        email: { type: 'string' },
        phone: { type: 'string' },
        birthday: { type: 'string', description: 'Date ISO 8601 (AAAA-MM-JJ), optionnelle' },
        notes: { type: 'string' },
      },
      required: ['name'],
    },
  },
  {
    name: 'save_preference',
    description:
      'Enregistre une préférence structurée clé/valeur (ex: key="langue", value="français", ou key="heure_reveil", value="07:00").',
    input_schema: {
      type: 'object',
      properties: {
        key: { type: 'string' },
        value: { type: 'string' },
      },
      required: ['key', 'value'],
    },
  },
  {
    name: 'create_appointment',
    description:
      "Prend un rendez-vous pour l'utilisateur (ex: réservation restaurant, rendez-vous pro) quand il te le demande. " +
      "Pour un usage professionnel (ex: un restaurant qui note une réservation cliente), remplis customer_name/" +
      'customer_phone/party_size si ces informations sont données.',
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Ex: "Dîner au Baobab", "RDV dentiste", "Réservation table"' },
        starts_at: { type: 'string', description: 'Date et heure ISO 8601' },
        location: { type: 'string', description: 'Lieu, optionnel' },
        customer_name: { type: 'string', description: "Nom du client, si différent de l'utilisateur (usage pro)" },
        customer_phone: { type: 'string', description: 'Téléphone du client, optionnel' },
        party_size: { type: 'integer', description: 'Nombre de personnes, optionnel (ex: réservation restaurant)' },
        notes: { type: 'string', description: 'Toute précision utile, optionnel' },
      },
      required: ['title', 'starts_at'],
    },
  },
  {
    name: 'list_appointments',
    description:
      "Liste les prochains rendez-vous de l'utilisateur quand il demande son planning, ou pour vérifier une " +
      'disponibilité avant de proposer un nouveau créneau.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'cancel_appointment',
    description:
      "Annule un rendez-vous existant. Appelle TOUJOURS list_appointments d'abord si tu n'as pas déjà " +
      "l'appointment_id exact dans la conversation en cours — ne devine jamais un identifiant.",
    input_schema: {
      type: 'object',
      properties: {
        appointment_id: { type: 'string', description: 'id exact renvoyé par list_appointments' },
      },
      required: ['appointment_id'],
    },
  },
  {
    name: 'create_opportunity',
    description:
      "Enregistre une opportunité d'affaires (piste commerciale, demande de devis, partenariat...) mentionnée par l'utilisateur.",
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        source: { type: 'string', description: 'Ex: "Instagram", "TikTok", "bouche à oreille"' },
        description: { type: 'string', description: 'Optionnel' },
      },
      required: ['title'],
    },
  },
]

export function isAnthropicAvailable(): boolean {
  return Boolean(ANTHROPIC_API_KEY)
}

export async function callAnthropic(messages: unknown[], system: string, tools: unknown[] | null = TOOLS) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
      // pdfs-2024-09-25 : nécessaire pour envoyer un bloc "document" (PDF) en base64 — inoffensif
      // pour les requêtes sans PDF, Anthropic ignore les beta flags non pertinents à la requête.
      'anthropic-beta': 'web-search-2025-03-05,pdfs-2024-09-25',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: tools ? 1024 : 300,
      system,
      ...(tools ? { tools } : {}),
      messages,
    }),
  })
  if (!response.ok) {
    throw new Error(await response.text())
  }
  return response.json()
}

// Variante streamée : identique à callAnthropic mais lit la réponse en Server-Sent Events et
// appelle onTextDelta(text) au fur et à mesure que le texte arrive, pour un affichage
// progressif côté client (vitesse perçue) au lieu d'attendre la réponse complète. Reconstruit
// quand même le message complet (texte + tool_use) pour que la boucle d'outils fonctionne
// exactement comme avec callAnthropic.
export async function streamAnthropicRound(
  messages: unknown[],
  system: string,
  tools: unknown[] | null,
  onTextDelta: (text: string) => void,
  onToolStart?: (toolName: string) => void
): Promise<{ content: Array<Record<string, unknown>>; stop_reason: string }> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
      // pdfs-2024-09-25 : nécessaire pour envoyer un bloc "document" (PDF) en base64 — inoffensif
      // pour les requêtes sans PDF, Anthropic ignore les beta flags non pertinents à la requête.
      'anthropic-beta': 'web-search-2025-03-05,pdfs-2024-09-25',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: tools ? 1024 : 300,
      system,
      stream: true,
      ...(tools ? { tools } : {}),
      messages,
    }),
  })
  if (!response.ok || !response.body) {
    throw new Error(await response.text())
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  // deno-lint-ignore no-explicit-any
  const blocks: Record<number, any> = {}
  let stopReason = 'end_turn'

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const jsonStr = line.slice(6).trim()
      if (!jsonStr) continue
      // deno-lint-ignore no-explicit-any
      let event: any
      try {
        event = JSON.parse(jsonStr)
      } catch {
        continue
      }

      if (event.type === 'content_block_start') {
        blocks[event.index] = { ...event.content_block, _partialJson: '' }
        // Recherche web native Anthropic : signalée dès que le bloc server_tool_use démarre,
        // avant même que la requête de recherche soit connue — c'est le plus tôt possible pour
        // afficher "Recherche sur internet..." côté client plutôt qu'après coup.
        if (event.content_block?.type === 'server_tool_use' && event.content_block?.name === 'web_search') {
          onToolStart?.('web_search')
        }
      } else if (event.type === 'content_block_delta') {
        const block = blocks[event.index]
        if (!block) continue
        if (event.delta.type === 'text_delta') {
          block.text = (block.text ?? '') + event.delta.text
          onTextDelta(event.delta.text)
        } else if (event.delta.type === 'input_json_delta') {
          block._partialJson += event.delta.partial_json
        }
      } else if (event.type === 'content_block_stop') {
        const block = blocks[event.index]
        if (block?.type === 'tool_use') {
          try {
            block.input = block._partialJson ? JSON.parse(block._partialJson) : {}
          } catch {
            block.input = {}
          }
        }
        if (block) delete block._partialJson
      } else if (event.type === 'message_delta') {
        stopReason = event.delta?.stop_reason ?? stopReason
      }
    }
  }

  const content = Object.keys(blocks)
    .map(Number)
    .sort((a, b) => a - b)
    .map((k) => blocks[k])

  return { content, stop_reason: stopReason }
}
