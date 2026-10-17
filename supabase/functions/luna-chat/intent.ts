// Classification d'intention (routage multi-IA), extraite de router.ts SANS changement de logique.
// Fichier pur (aucun import, aucun accès à Deno.env) pour pouvoir être testé sans Deno ni clé API.
// router.ts le réexporte : ses importeurs actuels (aucun en production) ne changent pas.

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
