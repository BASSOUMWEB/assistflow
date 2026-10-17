// Registre central des langues de LUNA. Pour ajouter une langue, ajouter UNE ligne à LANGUAGES —
// rien d'autre à modifier dans la logique.
//
// ATTENTION — honnêteté des données :
// - `level` est un OBJECTIF de qualité, jamais une mesure. Il ne devient une mesure qu'après des
//   tests avec des locuteurs natifs (voir docs/rapport-luna-langues.md).
// - `voice` n'affirme rien : la disponibilité d'une voix de synthèse dépend du navigateur ET de
//   l'appareil, elle se détecte à l'exécution (hasSpeechVoice) — jamais d'après cette liste.
//   Même chose pour la reconnaissance vocale (testable seulement en essayant : /diagnostic-voix).
// - `ui` indique si l'interface est traduite : 'ready' (fr, en), 'draft' (texte écrit mais non
//   relu par un locuteur), null (pas d'interface — la langue sert alors seulement aux
//   conversations avec LUNA, l'interface reste en français).

export const LEVELS = {
  excellent: { id: 'excellent', label: 'Excellent', warn: false },
  good: { id: 'good', label: 'Bon', warn: false },
  testing: { id: 'testing', label: 'En test', warn: true },
}

// dir : 'ltr' (gauche à droite) ou 'rtl' (droite à gauche).
// bcp47 : balise de langue passée à la reconnaissance/synthèse vocale du navigateur.
export const LANGUAGES = [
  // ---- Excellent (objectif) ----
  { code: 'fr', bcp47: 'fr-FR', name: 'Français', nativeName: 'Français', level: 'excellent', dir: 'ltr', ui: 'ready', voice: 'detect' },
  { code: 'en', bcp47: 'en-US', name: 'Anglais', nativeName: 'English', level: 'excellent', dir: 'ltr', ui: 'ready', voice: 'detect' },
  { code: 'es', bcp47: 'es-ES', name: 'Espagnol', nativeName: 'Español', level: 'excellent', dir: 'ltr', ui: 'draft', voice: 'detect' },
  { code: 'pt', bcp47: 'pt-PT', name: 'Portugais', nativeName: 'Português', level: 'excellent', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'ar', bcp47: 'ar-SA', name: 'Arabe', nativeName: 'العربية', level: 'excellent', dir: 'rtl', ui: null, voice: 'detect' },
  { code: 'de', bcp47: 'de-DE', name: 'Allemand', nativeName: 'Deutsch', level: 'excellent', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'it', bcp47: 'it-IT', name: 'Italien', nativeName: 'Italiano', level: 'excellent', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'zh', bcp47: 'zh-CN', name: 'Chinois', nativeName: '中文', level: 'excellent', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'hi', bcp47: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी', level: 'excellent', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'ru', bcp47: 'ru-RU', name: 'Russe', nativeName: 'Русский', level: 'excellent', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'tr', bcp47: 'tr-TR', name: 'Turc', nativeName: 'Türkçe', level: 'excellent', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'id', bcp47: 'id-ID', name: 'Indonésien', nativeName: 'Bahasa Indonesia', level: 'excellent', dir: 'ltr', ui: null, voice: 'detect' },

  // ---- Bon (objectif) ----
  { code: 'sw', bcp47: 'sw-KE', name: 'Swahili', nativeName: 'Kiswahili', level: 'good', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'ln', bcp47: 'ln-CD', name: 'Lingala', nativeName: 'Lingála', level: 'good', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'wo', bcp47: 'wo-SN', name: 'Wolof', nativeName: 'Wolof', level: 'good', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'ha', bcp47: 'ha-NG', name: 'Haoussa', nativeName: 'Hausa', level: 'good', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'yo', bcp47: 'yo-NG', name: 'Yoruba', nativeName: 'Yorùbá', level: 'good', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'am', bcp47: 'am-ET', name: 'Amharique', nativeName: 'አማርኛ', level: 'good', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'bn', bcp47: 'bn-BD', name: 'Bengali', nativeName: 'বাংলা', level: 'good', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'ur', bcp47: 'ur-PK', name: 'Ourdou', nativeName: 'اردو', level: 'good', dir: 'rtl', ui: null, voice: 'detect' },
  { code: 'ja', bcp47: 'ja-JP', name: 'Japonais', nativeName: '日本語', level: 'good', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'ko', bcp47: 'ko-KR', name: 'Coréen', nativeName: '한국어', level: 'good', dir: 'ltr', ui: null, voice: 'detect' },

  // ---- En test (objectif) : LUNA doit avertir qu'elle apprend encore cette langue ----
  { code: 'sg', bcp47: 'sg-CF', name: 'Sango', nativeName: 'Sängö', level: 'testing', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'bm', bcp47: 'bm-ML', name: 'Bambara', nativeName: 'Bamanankan', level: 'testing', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'ff', bcp47: 'ff-SN', name: 'Peul', nativeName: 'Fulfulde', level: 'testing', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'rw', bcp47: 'rw-RW', name: 'Kinyarwanda', nativeName: 'Ikinyarwanda', level: 'testing', dir: 'ltr', ui: null, voice: 'detect' },
  { code: 'mg', bcp47: 'mg-MG', name: 'Malgache', nativeName: 'Malagasy', level: 'testing', dir: 'ltr', ui: null, voice: 'detect' },
]

const BY_CODE = Object.fromEntries(LANGUAGES.map((l) => [l.code, l]))

export const DEFAULT_LANGUAGE = 'fr'

export function getLanguage(code) {
  return BY_CODE[code] ?? null
}

export function isKnownLanguage(code) {
  return code in BY_CODE
}

/** Direction d'écriture ('ltr' | 'rtl') — 'ltr' pour une langue inconnue. */
export function getDirection(code) {
  return BY_CODE[code]?.dir ?? 'ltr'
}

/** Langues pour lesquelles LUNA doit afficher l'avertissement "mon niveau est encore en apprentissage". */
export function needsLearningWarning(code) {
  return Boolean(LEVELS[BY_CODE[code]?.level]?.warn)
}

/** Langues dont l'interface (menus, boutons) est réellement traduite. */
export function interfaceLanguages() {
  return LANGUAGES.filter((l) => l.ui === 'ready')
}

/**
 * Détection À L'EXÉCUTION : existe-t-il une voix de synthèse pour cette langue sur CET appareil ?
 * Compare le préfixe de langue (ex. "sw") à `voice.lang` de speechSynthesis.getVoices(). Renvoie
 * false si l'API est absente ou si la liste de voix n'est pas encore chargée — jamais d'erreur.
 */
export function hasSpeechVoice(code) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return false
  const prefix = code.toLowerCase()
  return window.speechSynthesis
    .getVoices()
    .some((v) => (v.lang ?? '').toLowerCase().replace('_', '-').split('-')[0] === prefix)
}
