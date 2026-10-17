// Routeur multi-IA : décide quel fournisseur traite une demande "réponse simple" (sans
// outils). Tant qu'OPENAI_API_KEY / GEMINI_API_KEY ne sont pas configurées, routeSimpleReply
// renvoie toujours null et tout continue de passer par le pipeline Anthropic complet
// (mémoire + outils + limites) dans index.ts — rien ne change tant que ces clés n'existent pas.
//
// À terme : questions profondes/outils → Anthropic, créativité/contenu → OpenAI,
// recherche web (via le grounding Google Search de Gemini) → Gemini. LUNA garde toujours la
// même personnalité (même `system` prompt) et la même voix côté client, quel que soit le
// fournisseur qui a réellement généré le texte — l'utilisateur ne voit jamais la différence.

import { isOpenAIAvailable, callOpenAI } from './providers/openai.ts'
import { isGeminiAvailable, callGemini } from './providers/gemini.ts'

import { classifyIntent, type Intent } from './intent.ts'

// Réexport : la classification vit dans intent.ts (pure, testable sans Deno).
export { classifyIntent }
export type { Intent }

export async function routeSimpleReply(
  intent: Intent,
  messages: Array<{ role: string; content: string }>,
  system: string
): Promise<{ reply: string; provider: string } | null> {
  if (intent === 'creative' && isOpenAIAvailable()) {
    return { reply: await callOpenAI(messages, system), provider: 'openai' }
  }
  if (intent === 'web_search' && isGeminiAvailable()) {
    return { reply: await callGemini(messages, system), provider: 'gemini' }
  }
  return null
}
