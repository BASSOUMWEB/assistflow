// Détection heuristique du genre d'une voix Web Speech API — il n'existe AUCUN champ "gender"
// standard cross-navigateur sur SpeechSynthesisVoice, seulement un nom (ex. "Microsoft Paul",
// "Google français", "Amélie", ou parfois juste un code opaque type "fr-fr-x-frf-local" sur
// certains WebViews Android/in-app browsers). On ne peut donc que reconnaître des noms connus —
// mais la règle produit ("LUNA ne doit JAMAIS avoir une voix d'homme") est appliquée en EXCLUANT
// activement tout nom masculin connu, plutôt qu'en exigeant une reconnaissance positive du
// féminin : un nom inconnu/opaque (fréquent sur mobile) n'est jamais bloqué à tort, mais un nom
// masculin connu est TOUJOURS écarté.
const MALE_NAME_HINTS =
  /\b(thomas|daniel|paul|nicolas|antoine|guillaume|henri|bruno|pierre|louis|mathieu|matthieu|david|xavier|alex|fred|frederic|frédéric|jacques|marc|olivier|arnaud|male|homme|man)\b/i

const FEMALE_NAME_HINTS =
  /\b(amelie|amélie|audrey|aurelie|aurélie|marie|julie|hortense|denise|celine|céline|chantal|charlotte|virginie|sandrine|emilie|émilie|lea|léa|manon|samantha|victoria|fiona|moira|tessa|zira|female|femme|woman)\b/i

export function isKnownMaleVoice(voice) {
  return MALE_NAME_HINTS.test(voice?.name ?? '')
}

export function isKnownFemaleVoice(voice) {
  return FEMALE_NAME_HINTS.test(voice?.name ?? '')
}

/** Voix jamais autorisées pour LUNA (nom masculin reconnu) — à filtrer AVANT toute autre logique. */
export function excludeMaleVoices(voices) {
  return voices.filter((v) => !isKnownMaleVoice(v))
}

const PREMIUM_VOICE_HINTS = /natural|neural|denise|google/i

// Choix de voix unique pour tout le site (page LUNA, page d'accueil, Paramètres) : LUNA ne doit
// JAMAIS parler avec une voix masculine. Étapes, dans l'ordre : 1) écarte tout nom masculin connu
// AVANT toute autre logique — le reste des règles ne choisit plus jamais parmi les voix exclues ;
// 2) préférence utilisateur (Paramètres) SI elle n'est pas dans la liste exclue ; 3) langue
// demandée (fr ou en) + nom féminin reconnu ; 4) toute langue + nom féminin reconnu (mieux vaut un
// accent "générique" que risquer une voix masculine) ; 5) langue demandée, "premium" (natural/
// neural/google — historiquement féminines dans ces moteurs) ; 6) langue demandée, n'importe
// laquelle restante ; 7) n'importe laquelle restante (toute langue). Si l'exclusion vide
// complètement la liste (cas dégénéré : le seul moteur disponible sur l'appareil est nommé
// masculin), renvoie null plutôt que de choisir activement une voix masculine — le navigateur
// retombe sur son réglage par défaut, mais ce n'est jamais LUNA qui l'aura sélectionné.
export function pickLunaVoice(langPrefix, preferredName) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null
  const allVoices = window.speechSynthesis.getVoices()
  const safeVoices = excludeMaleVoices(allVoices)
  if (safeVoices.length === 0) return null

  if (preferredName) {
    const preferred = safeVoices.find((v) => v.name === preferredName)
    if (preferred) return preferred
  }

  const langVoices = safeVoices.filter((v) => v.lang?.toLowerCase().startsWith(langPrefix))

  return (
    langVoices.find((v) => isKnownFemaleVoice(v)) ||
    safeVoices.find((v) => isKnownFemaleVoice(v)) ||
    langVoices.find((v) => PREMIUM_VOICE_HINTS.test(v.name)) ||
    langVoices[0] ||
    safeVoices[0]
  )
}
