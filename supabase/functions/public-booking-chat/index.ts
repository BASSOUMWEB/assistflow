// Chat public de réservation — un commerçant (compte "business") active une page publique
// (assistflow-ai.com/r/<slug>), accessible SANS compte. Le visiteur discute avec une LUNA en
// mode réservation restreint (pas de mémoire, pas d'autres outils) qui récolte les infos et crée
// directement le rendez-vous chez le commerçant, statut "en_attente" (le commerçant confirme
// depuis son dashboard habituel — aucune réservation publique n'est auto-confirmée).
//
// Sécurité : le visiteur n'a pas de JWT Supabase (pas de compte) — cette fonction utilise
// service_role pour lire le strict nécessaire (business_name, booking_enabled) via le slug
// public, et pour insérer la réservation. Elle ne renvoie JAMAIS d'autre donnée du commerçant.
//
// Déploiement : supabase functions deploy public-booking-chat
// Secrets requis : ANTHROPIC_API_KEY (déjà configuré), SUPABASE_SERVICE_ROLE_KEY (déjà configuré).

import { createClient } from 'npm:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY')?.trim()
const MODEL = 'claude-sonnet-5'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Anti-abus par slug (page publique, sans compte donc sans identité fiable — le slug limite déjà
// la portée d'un abus à un seul commerçant à la fois).
const RATE_LIMIT_MAX = 15
const RATE_LIMIT_WINDOW_MS = 60_000
const requestLog = new Map<string, number[]>()
function isRateLimited(key: string): boolean {
  const now = Date.now()
  const timestamps = (requestLog.get(key) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS)
  timestamps.push(now)
  requestLog.set(key, timestamps)
  return timestamps.length > RATE_LIMIT_MAX
}

const TOOLS = [
  {
    name: 'create_booking',
    description:
      "Enregistre la réservation une fois que tu as récolté toutes les informations nécessaires. N'appelle " +
      'cet outil qu\'une seule fois, quand tu es sûre d\'avoir tout.',
    input_schema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Ex: "Table pour 4", "Coupe homme", "Consultation"' },
        starts_at: { type: 'string', description: 'Date et heure ISO 8601' },
        party_size: { type: 'integer', description: 'Nombre de personnes, si pertinent' },
        customer_name: { type: 'string' },
        customer_phone: { type: 'string', description: 'Optionnel mais recommandé' },
        notes: { type: 'string', description: 'Toute précision utile, optionnel' },
      },
      required: ['title', 'starts_at', 'customer_name'],
    },
  },
]

async function callAnthropic(messages: unknown[], system: string) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({ model: MODEL, max_tokens: 500, system, tools: TOOLS, messages }),
  })
  if (!response.ok) throw new Error(await response.text())
  return response.json()
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !ANTHROPIC_API_KEY) {
    return new Response(JSON.stringify({ error: 'Réservation non configurée côté serveur.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  try {
    const { slug, messages: clientMessages } = await req.json()
    if (!slug || !Array.isArray(clientMessages) || clientMessages.length === 0) {
      return new Response(JSON.stringify({ error: 'slug et messages sont requis.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const identifier = `${slug}:${req.headers.get('x-forwarded-for') ?? 'anon'}`
    if (isRateLimited(identifier)) {
      return new Response(JSON.stringify({ error: 'Trop de messages, patiente une minute.' }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
    const { data: business } = await admin
      .from('profiles')
      .select('id, business_name, booking_enabled')
      .eq('booking_slug', slug)
      .maybeSingle()

    if (!business || !business.booking_enabled) {
      return new Response(JSON.stringify({ error: 'Page de réservation introuvable.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const businessName = business.business_name || 'ce commerce'
    const system =
      `Tu es LUNA, l'assistante de réservation de "${businessName}", créée par Hawa Bassoum (ASSISTFLOW AI). ` +
      'Chaleureuse, naturelle, professionnelle — jamais robotique. Ton unique rôle ici : aider un visiteur à ' +
      "prendre rendez-vous/réserver chez ce commerce. Tu n'as accès à AUCUNE autre information (pas de mémoire " +
      "d'autres échanges, pas d'autres outils) — si on te demande autre chose que réserver, réponds gentiment " +
      "que tu es là uniquement pour les réservations ici. Récolte, UNE question à la fois, jamais une liste : " +
      "le motif, la date et l'heure précises, le nombre de personnes si pertinent, le nom du client, et son " +
      "téléphone (utile mais optionnel). Une fois tout récolté, utilise \"create_booking\" puis confirme " +
      'chaleureusement en précisant que le commerce confirmera sous peu.'

    let anthropicMessages: Array<{ role: string; content: unknown }> = clientMessages
    let finalReply = "Désolée, je n'ai pas pu traiter ta demande."
    let booked = false

    for (let round = 0; round < 3; round++) {
      const data = await callAnthropic(anthropicMessages, system)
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
        if (toolUse.name === 'create_booking' && input.title && input.starts_at && input.customer_name) {
          const partySize = Number(input.party_size)
          const { error } = await admin.from('appointments').insert({
            user_id: business.id,
            title: input.title,
            starts_at: input.starts_at,
            party_size: Number.isFinite(partySize) && partySize > 0 ? partySize : null,
            customer_name: input.customer_name,
            customer_phone: input.customer_phone ?? null,
            notes: input.notes ?? null,
            status: 'en_attente',
          })
          result = error ? "La réservation n'a pas pu être enregistrée." : 'Réservation enregistrée.'
          booked = !error
        } else {
          result = 'Informations manquantes (titre, date/heure et nom du client requis).'
        }
        toolResults.push({ type: 'tool_result', tool_use_id: toolUse.id, content: result })
      }
      anthropicMessages = [...anthropicMessages, { role: 'user', content: toolResults }]
    }

    return new Response(JSON.stringify({ reply: finalReply, businessName, booked }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('[public-booking-chat] erreur inattendue :', error)
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
