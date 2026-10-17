// Logique PURE de luna-chat, extraite de index.ts sans aucun changement de comportement pour
// qu'elle soit testable sans Deno, sans réseau et sans clé API (voir tests/luna-chat-logic.test.mjs).
// Règle : rien ici ne lit Deno.env, ne fait de requête, ni n'importe de dépendance externe.
// Syntaxe volontairement limitée au TypeScript « effaçable » (pas d'enum) pour que Node puisse
// aussi exécuter ce fichier tel quel.

// ---------- Étiquette d'émotion ----------

export const EMOTION_TAG = /^\s*\[(joie|calme|soutien|pro)\]\s*/i

export function extractEmotion(reply: string): { text: string; emotion: string } {
  const match = reply.match(EMOTION_TAG)
  if (!match) return { text: reply, emotion: 'calme' }
  return { text: reply.slice(match[0].length), emotion: match[1].toLowerCase() }
}

// ---------- Langue ----------

/** Aujourd'hui : seules 'en' et 'fr' existent ; tout le reste (absent, inconnu, mal typé) retombe sur 'fr'. */
export function resolveChatLanguage(clientLanguage: unknown): 'en' | 'fr' {
  return clientLanguage === 'en' ? 'en' : 'fr'
}

export function buildLanguageInstruction(language: string): string {
  return language === 'en'
    ? 'You must answer in English, regardless of the language of past messages.'
    : "Tu dois répondre en français, quelle que soit la langue des messages précédents."
}

export function dailyLimitMessage(language: string): string {
  return language === 'en'
    ? "You've used your 10 conversations for today 💜 Come back tomorrow, or switch to Pro to keep chatting without limits."
    : 'Tu as utilisé tes 10 conversations du jour 💜 Reviens demain, ou passe en Pro pour continuer sans limite.'
}

// ---------- Limite de taille d'un message ----------

// Un message anormalement long coûte cher en tokens et n'a aucune raison légitime d'être aussi
// volumineux dans une conversation normale.
export const MAX_MESSAGE_LENGTH = 4000

/** Vrai si le DERNIER message du client est un texte de plus de `max` caractères. */
export function exceedsMaxMessageLength(clientMessages: unknown, max: number = MAX_MESSAGE_LENGTH): boolean {
  const last = Array.isArray(clientMessages) ? clientMessages[clientMessages.length - 1] : null
  return typeof last?.content === 'string' && last.content.length > max
}

// ---------- Limiteur de débit (fenêtre glissante en mémoire) ----------

/**
 * Même algorithme qu'avant l'extraction : on garde les horodatages de la fenêtre, on ajoute
 * l'appel courant, et on refuse quand il y en a plus de `max`. `now` est injectable pour les tests.
 * Limite connue : l'état vit en mémoire de l'instance (réinitialisé à froid) et les clés inactives
 * ne sont jamais purgées.
 */
export function createRateLimiter(max: number, windowMs: number, now: () => number = Date.now) {
  const log = new Map<string, number[]>()
  return {
    isLimited(identifier: string): boolean {
      const current = now()
      const timestamps = (log.get(identifier) ?? []).filter((t) => current - t < windowMs)
      timestamps.push(current)
      log.set(identifier, timestamps)
      return timestamps.length > max
    },
    size(): number {
      return log.size
    },
  }
}
