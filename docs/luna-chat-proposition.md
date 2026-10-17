# Proposition de modification de `luna-chat` — langues + outil de calcul

> **BROUILLON À RELIRE. Rien n'a été modifié dans `supabase/functions/luna-chat/`, rien n'est déployé.**
> Ce document contient le code complet proposé, découpé en patchs que tu peux relire un par un.
> Aucun secret : seules les variables d'environnement déjà présentes sont utilisées.

## 0. Ce que ça change, en une phrase

LUNA répond dans la langue de l'utilisateur (détection automatique ou langue choisie), affiche un
avertissement fixe pour les langues « En test », et appelle un outil `calculate` (déjà écrit et testé :
`supabase/functions/_shared/calculate.js`, 55 tests) pour tout montant, pourcentage ou FCFA.

## 1. Principes retenus (et pourquoi)

| Décision | Raison |
|---|---|
| **Compatibilité totale avec le client actuel** : sans le nouveau champ `languageMode`, le comportement est strictement celui d'aujourd'hui (français ou anglais forcé). | Zéro risque de régression tant que le client n'est pas mis à jour. |
| **Langue de l'interface ≠ langue de conversation.** La conversation utilise une préférence séparée `luna_chat_language` dans `luna_preferences` (la clé `language` actuelle, limitée à `fr`/`en`, n'est pas touchée). | `LanguageContext` n'accepte que fr/en : mélanger les deux casserait l'interface. |
| **Détection de langue faite par le modèle lui-même**, qui la signale par une étiquette `[lang:xx]` après l'étiquette d'émotion. | Aucun appel supplémentaire (donc ni coût ni latence en plus), même mécanisme que l'étiquette d'émotion déjà en production. |
| **L'avertissement « niveau en apprentissage » est un texte fixe affiché par le client**, jamais généré par le modèle. | On n'invente aucune traduction de l'avertissement dans une langue peu maîtrisée. |
| **`calculate` est traité avant la vérification d'authentification des outils** (c'est une fonction pure, sans accès base). | L'appel `luna-chat` est déjà authentifié plus haut ; inutile de bloquer le calcul si `supabaseScoped` est absent. |

## 2. Nouveau fichier : `supabase/functions/_shared/language-levels.ts`

Copie minimale du registre côté serveur (Deno ne peut pas importer `src/`). **Source de vérité : `src/i18n/languages.js`** ;
un test (§7) vérifie que les deux listes restent identiques.

```ts
// Niveaux de qualité VISÉS (objectifs, jamais des mesures) — miroir de src/i18n/languages.js.
export type Level = 'excellent' | 'good' | 'testing'

export const LANGUAGE_LEVELS: Record<string, { name: string; level: Level }> = {
  fr: { name: 'français', level: 'excellent' },
  en: { name: 'anglais', level: 'excellent' },
  es: { name: 'espagnol', level: 'excellent' },
  pt: { name: 'portugais', level: 'excellent' },
  ar: { name: 'arabe', level: 'excellent' },
  de: { name: 'allemand', level: 'excellent' },
  it: { name: 'italien', level: 'excellent' },
  zh: { name: 'chinois', level: 'excellent' },
  hi: { name: 'hindi', level: 'excellent' },
  ru: { name: 'russe', level: 'excellent' },
  tr: { name: 'turc', level: 'excellent' },
  id: { name: 'indonésien', level: 'excellent' },
  sw: { name: 'swahili', level: 'good' },
  ln: { name: 'lingala', level: 'good' },
  wo: { name: 'wolof', level: 'good' },
  ha: { name: 'haoussa', level: 'good' },
  yo: { name: 'yoruba', level: 'good' },
  am: { name: 'amharique', level: 'good' },
  bn: { name: 'bengali', level: 'good' },
  ur: { name: 'ourdou', level: 'good' },
  ja: { name: 'japonais', level: 'good' },
  ko: { name: 'coréen', level: 'good' },
  sg: { name: 'sango', level: 'testing' },
  bm: { name: 'bambara', level: 'testing' },
  ff: { name: 'peul', level: 'testing' },
  rw: { name: 'kinyarwanda', level: 'testing' },
  mg: { name: 'malgache', level: 'testing' },
}

export type LanguageMode = 'auto' | 'fixed'

/** Entrée client → langue de conversation. Tout ce qui est inconnu retombe sur le comportement actuel. */
export function resolveLanguageRequest(
  rawLanguage: unknown,
  rawMode: unknown
): { code: string; mode: LanguageMode } {
  const code = typeof rawLanguage === 'string' ? rawLanguage.toLowerCase().slice(0, 3) : 'fr'
  const known = code in LANGUAGE_LEVELS ? code : 'fr'
  // Sans `languageMode` (ancien client) : langue forcée, exactement comme aujourd'hui.
  return { code: known, mode: rawMode === 'auto' ? 'auto' : 'fixed' }
}

export function needsLearningWarning(code: string): boolean {
  return LANGUAGE_LEVELS[code]?.level === 'testing'
}

export function languageName(code: string): string {
  return LANGUAGE_LEVELS[code]?.name ?? code
}
```

## 3. Patch `supabase/functions/luna-chat/index.ts`

### 3.1 Imports (en haut, après la ligne d'import de `providers/anthropic.ts`)

```ts
import { calculate } from '../_shared/calculate.js'
import {
  languageName,
  LANGUAGE_LEVELS,
  needsLearningWarning,
  resolveLanguageRequest,
} from '../_shared/language-levels.ts'
```

### 3.2 Étiquette de langue (remplace `EMOTION_TAG` et `extractEmotion`, lignes ~119-125)

```ts
// [joie] / [calme] / [soutien] / [pro], suivie d'une étiquette de langue facultative [lang:xx].
const EMOTION_TAG = /^\s*\[(joie|calme|soutien|pro)\]\s*(?:\[lang:([a-z]{2,3})\]\s*)?/i

function extractEmotion(reply: string): { text: string; emotion: string; detectedLanguage: string | null } {
  const match = reply.match(EMOTION_TAG)
  if (!match) return { text: reply, emotion: 'calme', detectedLanguage: null }
  const lang = match[2]?.toLowerCase() ?? null
  return {
    text: reply.slice(match[0].length),
    emotion: match[1].toLowerCase(),
    // Un code hors registre est ignoré : on n'affiche jamais un avertissement pour une langue inconnue.
    detectedLanguage: lang && lang in LANGUAGE_LEVELS ? lang : null,
  }
}
```

### 3.3 Lecture de la requête (ligne ~330-332)

Remplacer :

```ts
const { messages: clientMessages, language: clientLanguage, projectId, chatId, attachment } = await req.json()
const language = clientLanguage === 'en' ? 'en' : 'fr'
```

par :

```ts
const {
  messages: clientMessages,
  language: clientLanguage,
  languageMode: clientLanguageMode, // 'auto' | 'fixed' ; absent chez les anciens clients
  projectId,
  chatId,
  attachment,
} = await req.json()
const { code: chatLanguage, mode: languageMode } = resolveLanguageRequest(clientLanguage, clientLanguageMode)
// Les messages système fixes (limite quotidienne, etc.) restent en français ou anglais uniquement.
const language = chatLanguage === 'en' ? 'en' : 'fr'
```

`dailyLimitMessage(language)` et tout le code existant qui lit `language` continuent de fonctionner à l'identique.

### 3.4 Instruction de langue (remplace `languageInstruction`, lignes ~668-671)

```ts
const learningLanguages = Object.entries(LANGUAGE_LEVELS)
  .filter(([, v]) => v.level === 'testing')
  .map(([code, v]) => `${v.name} (${code})`)
  .join(', ')

let languageInstruction: string
if (languageMode === 'fixed' && (chatLanguage === 'fr' || chatLanguage === 'en')) {
  // Comportement actuel, mot pour mot.
  languageInstruction =
    chatLanguage === 'en'
      ? 'You must answer in English, regardless of the language of past messages.'
      : 'Tu dois répondre en français, quelle que soit la langue des messages précédents.'
} else if (languageMode === 'fixed') {
  languageInstruction = `Tu dois répondre en ${languageName(chatLanguage)}, quelle que soit la langue des messages précédents.`
} else {
  languageInstruction =
    "Réponds dans la langue du DERNIER message de l'utilisateur. Si ce message est trop court ou ambigu pour " +
    `le savoir, garde la langue de la conversation, ou ${languageName(chatLanguage)} par défaut.`
}

languageInstruction +=
  " Juste après l'étiquette d'émotion, ajoute l'étiquette de langue de ta réponse avec son code ISO 639-1, " +
  'par exemple "[joie][lang:fr] ..." ou "[calme][lang:sw] ...". ' +
  "N'invente JAMAIS de mots, de proverbes ou de règles de grammaire : si tu n'es pas sûre d'un mot ou d'une " +
  "tournure, dis-le simplement et utilise des phrases plus simples. " +
  `Dans ces langues, ton niveau est encore en apprentissage : ${learningLanguages}. Ne prétends jamais les ` +
  "maîtriser ; si l'utilisateur te corrige, remercie-le et retiens la correction pour la conversation en cours."
```

### 3.5 Règle de calcul dans le prompt (ajouter à la fin de la chaîne `system`, avant le bloc « CŒUR DE LUNA » ou juste après `languageInstruction`)

```ts
const calculationRule =
  ' Pour TOUT calcul (montant, pourcentage, TVA, marge, bénéfice, chiffre d\'affaires, seuil de rentabilité, ' +
  'conversion, FCFA), tu DOIS appeler l\'outil "calculate" : tu ne calcules JAMAIS de tête, quelle que soit la ' +
  'langue. Recopie le champ "formatted" du résultat. Si le résultat contient ok:false, explique simplement le ' +
  'problème (division par zéro, nombre ambigu...) et demande la précision nécessaire ; n\'invente aucun résultat. ' +
  'Pour un nombre ambigu comme "1.500", demande à l\'utilisateur s\'il veut dire 1,5 ou 1 500.'
```

et l'insérer : `${languageInstruction}${calculationRule} Par défaut, tes réponses sont COURTES ...`

### 3.6 Exécution de l'outil (dans la boucle `for (const toolUse of toolUses)`, ligne ~876)

Remplacer le début de la chaîne `if / else if` :

```ts
if (!supabaseScoped || !userId) {
  result = 'Non disponible (utilisateur non authentifié).'
} else if (toolUse.name === 'remember_fact') {
```

par :

```ts
if (toolUse.name === 'calculate') {
  // Fonction pure, sans accès base : jamais d'exception (voir _shared/calculate.js).
  result = JSON.stringify(calculate(toolUse.input))
} else if (!supabaseScoped || !userId) {
  result = 'Non disponible (utilisateur non authentifié).'
} else if (toolUse.name === 'remember_fact') {
```

### 3.7 Réponse finale (lignes ~1008 et ~1054)

```ts
const { text: cleanReply, emotion, detectedLanguage } = extractEmotion(finalReply)
// ...
await emit({
  type: 'done',
  emotion,
  language: detectedLanguage,
  learningWarning: detectedLanguage ? needsLearningWarning(detectedLanguage) : false,
  messagesCount,
  messagesLimit,
})
```

## 4. Patch `supabase/functions/luna-chat/providers/anthropic.ts`

```ts
import { CALCULATE_TOOL_DEFINITION } from '../../_shared/calculate.js'

export const TOOLS = [
  { type: 'web_search_20250305', name: 'web_search', max_uses: 3 },
  // ... les outils existants, inchangés ...
  CALCULATE_TOOL_DEFINITION,
]
```

Ni `openai.ts` ni `gemini.ts` ne sont concernés (non utilisés).

## 5. Leçons par langue (**seulement après application de la migration** `docs/migration-luna-lessons-langue.sql`)

⚠️ **Ordre obligatoire : migration d'abord, code ensuite.** Si ce code est déployé avant les colonnes `langue` /
`type`, l'insertion échoue silencieusement (l'erreur est ignorée par le `try/catch` existant) et les corrections
sont perdues.

Dans `detectAndSaveLesson` (ligne ~223), ajouter les colonnes (la langue détectée est passée en paramètre) :

```ts
await admin.from('luna_lessons').insert({
  correction_text: String(parsed.correction).slice(0, 500),
  contexte: parsed.contexte ? String(parsed.contexte).slice(0, 100) : null,
  statut: 'en_attente',              // TOUJOURS en attente : validation humaine obligatoire
  langue: detectedLanguage ?? null,
  type: parsed.type === 'vocabulaire' ? 'vocabulaire' : 'fait',
})
```

Et à la lecture des leçons **validées** (ligne ~404), ne charger que celles de la langue en cours ou sans langue :

```ts
.from('luna_lessons')
.select('correction_text')
.eq('statut', 'validee')
.or(`langue.is.null,langue.eq.${chatLanguage}`)
```

Une leçon n'est jamais utilisée sans passer par `/admin` (`statut = 'validee'`).

## 6. Patch client (hors edge function) — `src/pages/Luna.jsx`

1. Envoyer `languageMode` et la langue de conversation dans le corps de la requête `luna-chat` (valeurs lues depuis
   les nouveaux réglages ; **par défaut `'fixed'` + langue de l'interface = comportement actuel**).
2. Nettoyer la nouvelle étiquette pendant le flux (sinon `[lang:sw]` s'afficherait) :

```js
function stripEmotionTag(text) {
  const match = text.match(/^\s*\[[a-zàâäéèêëïîôöùûüç]+\]\s*(?:\[lang:[a-z]{2,3}\]\s*)?/i)
  if (match) return text.slice(match[0].length)
  // étiquette encore en cours d'arrivée dans le flux : ne rien afficher plutôt que "[jo" ou "[joie][la"
  if (/^\s*\[[^\]]*$/.test(text) && text.length < 24) return ''
  if (/^\s*\[[a-zàâäéèêëïîôöùûüç]+\]\s*\[[^\]]*$/i.test(text) && text.length < 32) return ''
  return text
}
```

3. Sur l'événement `done`, si `learningWarning` est vrai, afficher sous la réponse une ligne fixe (jamais générée
   par le modèle), dans la langue de l'interface (fr / en) :
   - FR : « Mon niveau en {langue} est encore en apprentissage — corrige-moi si je me trompe. »
   - EN : "My level in {language} is still being learned — please correct me if I'm wrong."
4. Réglage « Langue de LUNA » dans `Parametres.jsx` : *Automatique* / choix dans le registre, enregistré dans
   `luna_preferences` sous la clé `luna_chat_language` (et `luna_chat_language_mode`).

## 7. Tests proposés avant tout déploiement

**Automatisés (à écrire avec ton accord, sans réseau) :** `resolveLanguageRequest` (inconnu → `fr`, absent →
`fixed`), `extractEmotion` (avec / sans `[lang:xx]`, code inconnu ignoré), `needsLearningWarning`, et un test
d'égalité entre `LANGUAGE_LEVELS` et `src/i18n/languages.js` (codes + niveaux).

**Manuels, après déploiement sur un projet de test (jamais directement en production) :**

| # | Scénario | Résultat attendu |
|---|---|---|
| 1 | Ancien client (sans `languageMode`), message en français | Réponse identique à aujourd'hui |
| 2 | `auto`, message en espagnol | Réponse en espagnol, aucune étiquette visible |
| 3 | `auto`, message en bambara | Réponse prudente + ligne d'avertissement fixe affichée |
| 4 | « Combien font 18 % de 1 250 000 FCFA ? » (fr, en, es) | Appel `calculate`, résultat 225 000 FCFA |
| 5 | « Divise 500 par 0 » | LUNA explique, aucun nombre inventé |
| 6 | « 1.500 FCFA × 2 » | LUNA demande si 1,5 ou 1 500 |
| 7 | Correction d'un mot en wolof | Ligne `luna_lessons` en `en_attente` avec `langue='wo'`, jamais utilisée avant validation |
| 8 | Mémoire, projets, rendez-vous, recherche web | Inchangés |

## 8. Risques connus

- **Le modèle peut oublier l'étiquette `[lang:xx]`** : dans ce cas aucun avertissement n'est affiché
  (`detectedLanguage = null`). Mitigation possible : afficher aussi l'avertissement quand la langue **choisie** par
  l'utilisateur est « En test ».
- **Le modèle peut mal détecter** une langue proche (peul / wolof, par exemple). L'avertissement reste un
  garde-fou, pas une garantie.
- **La qualité réelle dans les langues « Bon » et « En test » n'est pas mesurée.** Elle ne peut l'être que par
  des locuteurs natifs (voir `docs/rapport-luna-langues.md`).
- **Coût / latence** : le prompt s'allonge de quelques centaines de caractères ; l'outil `calculate` ajoute un
  aller-retour modèle uniquement quand un calcul est demandé.
- **Déploiement** : `luna-chat` est la fonction centrale. Déployer d'abord sur un projet de test, avoir une
  sauvegarde, et pouvoir revenir à la version précédente (`git revert`, puis `supabase functions deploy luna-chat`).
