// Lancer : node --test tests/luna-chat-logic.test.mjs
// Teste la logique PURE extraite de supabase/functions/luna-chat (sans Deno, sans réseau, sans clé,
// aucun appel payant). Ces tests décrivent le comportement ACTUEL — y compris ses défauts connus,
// signalés « (comportement actuel) » — pour détecter toute régression pendant la refonte.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { stripTypeScriptTypes } from 'node:module'
import {
  EMOTION_TAG,
  MAX_MESSAGE_LENGTH,
  buildLanguageInstruction,
  createRateLimiter,
  dailyLimitMessage,
  exceedsMaxMessageLength,
  extractEmotion,
  resolveChatLanguage,
} from '../supabase/functions/luna-chat/logic.ts'
import { classifyIntent } from '../supabase/functions/luna-chat/intent.ts'

// ---------- extractEmotion ----------
test('extractEmotion : chaque étiquette est reconnue et retirée', () => {
  for (const tag of ['joie', 'calme', 'soutien', 'pro']) {
    assert.deepEqual(extractEmotion(`[${tag}] Bonjour`), { text: 'Bonjour', emotion: tag })
  }
})
test('extractEmotion : insensible à la casse, émotion renvoyée en minuscules', () => {
  assert.deepEqual(extractEmotion('[JOIE] Super'), { text: 'Super', emotion: 'joie' })
  assert.deepEqual(extractEmotion('[Soutien] Courage'), { text: 'Courage', emotion: 'soutien' })
})
test('extractEmotion : espaces avant l\'étiquette et après', () => {
  assert.deepEqual(extractEmotion('   [calme]    Salut'), { text: 'Salut', emotion: 'calme' })
})
test('extractEmotion : sans étiquette → texte intact, émotion "calme"', () => {
  assert.deepEqual(extractEmotion('Bonjour'), { text: 'Bonjour', emotion: 'calme' })
  assert.deepEqual(extractEmotion(''), { text: '', emotion: 'calme' })
})
test('extractEmotion : étiquette inconnue ou au milieu du texte → non touchée', () => {
  assert.deepEqual(extractEmotion('[triste] Oh'), { text: '[triste] Oh', emotion: 'calme' })
  assert.deepEqual(extractEmotion('Salut [joie] toi'), { text: 'Salut [joie] toi', emotion: 'calme' })
})
test('extractEmotion : étiquette seule, ou suivie d\'un retour à la ligne', () => {
  assert.deepEqual(extractEmotion('[joie]'), { text: '', emotion: 'joie' })
  assert.deepEqual(extractEmotion('[pro]\nLigne 1\nLigne 2'), { text: 'Ligne 1\nLigne 2', emotion: 'pro' })
})
test('extractEmotion : seule la PREMIÈRE étiquette est retirée', () => {
  assert.deepEqual(extractEmotion('[joie] [calme] Texte'), { text: '[calme] Texte', emotion: 'joie' })
})
test('extractEmotion : étiquette de langue [lang:xx] pas encore gérée (comportement actuel)', () => {
  assert.deepEqual(extractEmotion('[joie][lang:sw] Habari'), { text: '[lang:sw] Habari', emotion: 'joie' })
})
test('EMOTION_TAG : sans état (pas de drapeau g) → réutilisable sans surprise', () => {
  assert.equal(EMOTION_TAG.global, false)
})

// ---------- Langue ----------
test('resolveChatLanguage : seul "en" donne anglais', () => {
  assert.equal(resolveChatLanguage('en'), 'en')
  assert.equal(resolveChatLanguage('fr'), 'fr')
})
test('resolveChatLanguage : tout le reste retombe sur "fr" (comportement actuel)', () => {
  for (const value of ['es', 'ar', 'EN', 'en-US', '', undefined, null, 0, {}, ['en']]) {
    assert.equal(resolveChatLanguage(value), 'fr', `valeur : ${JSON.stringify(value)}`)
  }
})
test('buildLanguageInstruction : textes exacts en anglais et français', () => {
  assert.equal(buildLanguageInstruction('en'), 'You must answer in English, regardless of the language of past messages.')
  assert.equal(
    buildLanguageInstruction('fr'),
    'Tu dois répondre en français, quelle que soit la langue des messages précédents.'
  )
})
test('buildLanguageInstruction : langue inconnue → français (comportement actuel)', () => {
  assert.equal(buildLanguageInstruction('es'), buildLanguageInstruction('fr'))
})
test('dailyLimitMessage : textes exacts, inconnue → français', () => {
  assert.equal(
    dailyLimitMessage('en'),
    "You've used your 10 conversations for today 💜 Come back tomorrow, or switch to Pro to keep chatting without limits."
  )
  assert.equal(
    dailyLimitMessage('fr'),
    'Tu as utilisé tes 10 conversations du jour 💜 Reviens demain, ou passe en Pro pour continuer sans limite.'
  )
  assert.equal(dailyLimitMessage('xx'), dailyLimitMessage('fr'))
})

// ---------- Taille d'un message ----------
const msg = (n) => ({ role: 'user', content: 'a'.repeat(n) })
test('exceedsMaxMessageLength : limite à 4000 caractères', () => {
  assert.equal(MAX_MESSAGE_LENGTH, 4000)
  assert.equal(exceedsMaxMessageLength([msg(4000)]), false)
  assert.equal(exceedsMaxMessageLength([msg(4001)]), true)
})
test('exceedsMaxMessageLength : seul le DERNIER message compte', () => {
  assert.equal(exceedsMaxMessageLength([msg(9000), msg(10)]), false)
  assert.equal(exceedsMaxMessageLength([msg(10), msg(9000)]), true)
})
test('exceedsMaxMessageLength : entrées invalides → false, jamais d\'exception', () => {
  for (const value of [undefined, null, 'texte', 42, {}, [], [null], [{}], [{ content: 123 }], [{ content: ['bloc'] }]]) {
    assert.equal(exceedsMaxMessageLength(value), false, JSON.stringify(value))
  }
})
test('exceedsMaxMessageLength : limite personnalisée', () => {
  assert.equal(exceedsMaxMessageLength([msg(11)], 10), true)
  assert.equal(exceedsMaxMessageLength([msg(10)], 10), false)
})
test('exceedsMaxMessageLength : un contenu en blocs (image + texte) n\'est PAS mesuré (comportement actuel)', () => {
  assert.equal(exceedsMaxMessageLength([{ role: 'user', content: [{ type: 'text', text: 'a'.repeat(99999) }] }]), false)
})

// ---------- Limiteur de débit ----------
test('createRateLimiter : 20 requêtes passent, la 21e est refusée dans la minute', () => {
  let t = 1_000
  const limiter = createRateLimiter(20, 60_000, () => t)
  for (let i = 1; i <= 20; i++) assert.equal(limiter.isLimited('u1'), false, `requête ${i}`)
  assert.equal(limiter.isLimited('u1'), true)
  assert.equal(limiter.isLimited('u1'), true)
})
test('createRateLimiter : les identifiants sont indépendants', () => {
  const limiter = createRateLimiter(1, 60_000, () => 5)
  assert.equal(limiter.isLimited('a'), false)
  assert.equal(limiter.isLimited('a'), true)
  assert.equal(limiter.isLimited('b'), false)
})
test('createRateLimiter : la fenêtre glisse (les anciennes requêtes expirent)', () => {
  let t = 0
  const limiter = createRateLimiter(2, 60_000, () => t)
  assert.equal(limiter.isLimited('u'), false) // t=0
  t = 30_000
  assert.equal(limiter.isLimited('u'), false) // 2 dans la fenêtre
  t = 40_000
  assert.equal(limiter.isLimited('u'), true) // 3 dans la fenêtre
  t = 61_000 // la requête de t=0 est sortie, celle de t=30 000 et t=40 000 restent
  assert.equal(limiter.isLimited('u'), true) // 3 de nouveau : 30k, 40k, 61k
  t = 200_000
  assert.equal(limiter.isLimited('u'), false) // tout a expiré
})
test('createRateLimiter : une requête vieille d\'exactement la fenêtre est exclue', () => {
  let t = 0
  const limiter = createRateLimiter(1, 60_000, () => t)
  assert.equal(limiter.isLimited('u'), false)
  t = 60_000
  assert.equal(limiter.isLimited('u'), false) // 60 000 - 0 < 60 000 est faux → exclue
})
test('createRateLimiter : les requêtes refusées comptent aussi (comportement actuel : on ne "récupère" pas en spammant)', () => {
  let t = 0
  const limiter = createRateLimiter(1, 60_000, () => t)
  limiter.isLimited('u')
  t = 30_000
  assert.equal(limiter.isLimited('u'), true)
  t = 70_000 // la 1re est sortie, mais la requête refusée à 30 000 compte encore
  assert.equal(limiter.isLimited('u'), true)
})
test('createRateLimiter : les clés inactives ne sont jamais purgées (défaut connu, à corriger plus tard)', () => {
  const limiter = createRateLimiter(5, 1, () => 0)
  for (let i = 0; i < 100; i++) limiter.isLimited(`user-${i}`)
  assert.equal(limiter.size(), 100)
})

// ---------- Routage par intention ----------
test('classifyIntent : créativité', () => {
  for (const text of ['Écris-moi un poème', 'raconte une histoire', 'un slogan pour ma boutique', 'rédige un mail', 'Génère une idée', 'imagine un scénario']) {
    assert.equal(classifyIntent(text), 'creative', text)
  }
})
test('classifyIntent : recherche web', () => {
  for (const text of ["Quelle est l'actualité ?", "aujourd'hui il fait quoi", 'les dernières infos', 'en ce moment', 'maintenant']) {
    assert.equal(classifyIntent(text), 'web_search', text)
  }
})
test('classifyIntent : par défaut "deep" (questions profondes / outils)', () => {
  for (const text of ['', 'Bonjour', 'Combien font 2+2 ?', 'Ajoute une tâche', 'Salut LUNA']) {
    assert.equal(classifyIntent(text), 'deep', JSON.stringify(text))
  }
})
test('classifyIntent : la créativité l\'emporte si les deux sont présents', () => {
  assert.equal(classifyIntent("Écris un poème sur l'actualité d'aujourd'hui"), 'creative')
})
test('classifyIntent : insensible à la casse', () => assert.equal(classifyIntent('ÉCRIS UN POÈME'), 'creative'))
test('classifyIntent : faux positifs connus (comportement actuel)', () => {
  assert.equal(classifyIntent('Bonne nouvelle !'), 'web_search') // "nouvelle"
  assert.equal(classifyIntent("J'ai une histoire de famille compliquée"), 'creative') // "histoire"
})

// ---------- Équivalence avec le code d'AVANT l'extraction (lu dans Git, tag pre-refonte) ----------
function originalSource() {
  try {
    return execFileSync('git', ['show', 'pre-refonte:supabase/functions/luna-chat/index.ts'], { encoding: 'utf8' })
  } catch {
    return null
  }
}
function grab(source, startMarker) {
  const start = source.indexOf(startMarker)
  assert.ok(start >= 0, `introuvable dans l'original : ${startMarker}`)
  const end = source.indexOf('\n}\n', start) + 3
  return source.slice(start, end)
}
const original = originalSource()
const equivalence = original ? test : test.skip

equivalence('équivalence : extractEmotion identique à l\'original', () => {
  const code =
    stripTypeScriptTypes(`${original.match(/const EMOTION_TAG = .*\n/)[0]}\n${grab(original, 'function extractEmotion')}`) +
    '\nreturn extractEmotion'
  const originalFn = new Function(code)()
  const samples = ['[joie] a', '[CALME]   b', '', 'x [pro] y', '[triste] z', '[joie]', '  [soutien]\nligne', '[joie] [calme] t', '[lang:sw] t']
  for (const s of samples) assert.deepEqual(extractEmotion(s), originalFn(s), JSON.stringify(s))
})
equivalence('équivalence : dailyLimitMessage identique à l\'original', () => {
  const originalFn = new Function(`${stripTypeScriptTypes(grab(original, 'function dailyLimitMessage'))}\nreturn dailyLimitMessage`)()
  for (const l of ['en', 'fr', 'es', '', 'EN']) assert.equal(dailyLimitMessage(l), originalFn(l), l)
})
equivalence('équivalence : limiteur de débit identique à l\'original (même séquence, même horloge)', () => {
  const body =
    stripTypeScriptTypes(
      `const RATE_LIMIT_MAX = 20\nconst RATE_LIMIT_WINDOW_MS = 60_000\nconst requestLog = new Map()\n${grab(original, 'function isRateLimited')}`
    ) + '\nreturn isRateLimited'
  let t = 0
  const realNow = Date.now
  Date.now = () => t
  try {
    const originalFn = new Function(body)()
    const limiter = createRateLimiter(20, 60_000, () => t)
    // 120 appels sur 3 identifiants, horloge irrégulière : les deux versions doivent répondre pareil
    for (let i = 0; i < 120; i++) {
      t += (i * 7919) % 4000
      const id = `u${i % 3}`
      assert.equal(limiter.isLimited(id), originalFn(id), `appel ${i}`)
    }
  } finally {
    Date.now = realNow
  }
})
