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

export type Intent = 'deep' | 'creative' | 'web_search'

const CREATIVE_KEYWORDS =
  /écri(s|re|vez|t)|poème|poeme|histoire|slogan|scénario|scenario|génère|genere|invente|imagine|rédige|redige|idée créative|idee creative/i
const WEB_SEARCH_KEYWORDS =
  /actualité|actualite|aujourd'?hui|récent|recent|dernière|derniere|nouvelle|maintenant|en ce moment/i

export function classifyIntent(message: string): Intent {
  if (CREATIVE_KEYWORDS.test(message)) return 'creative'
  if (WEB_SEARCH_KEYWORDS.test(message)) return 'web_search'
  return 'deep'
}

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
