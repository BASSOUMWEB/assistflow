// Lancer : node --test tests/home-render.test.mjs
//
// Prouve que la page d'accueil refactorée garde EXACTEMENT la même structure que l'ancienne App.jsx
// (copie de sécurité src/App.jsx.backup) : mêmes balises, mêmes textes, mêmes tarifs, mêmes liens, mêmes
// classes. Seuls les STYLES (attributs style="" et bloc <style>) ont le droit de différer depuis la
// refonte blanche, plus l'icône 💜 devenue 💙 (plus de violet) et l'ancien avatar remplacé par l'avatar officiel.
// Méthode : rendu côté serveur (React + serveur Vite en mode SSR) des deux versions, avec le contenu
// forcé visible, en français et en anglais, puis comparaison caractère par caractère.
//
// Limites (honnêtes) : le rendu serveur n'exécute PAS les effets. La scène 3D, la voix et les
// animations ne sont donc pas couvertes par ce test — elles se vérifient dans un navigateur.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TMP_ORIGINAL = path.join(root, 'src', '.tmp-original-app.jsx')

let server
let currentLang = 'fr'
let LanguageProvider
let Original
let Refactored

before(async () => {
  // Navigateur factice minimal : le fournisseur de langue lit localStorage au rendu.
  globalThis.localStorage = {
    getItem: (key) => (key === 'assistflow_lang' ? currentLang : null),
    setItem() {},
    removeItem() {},
  }

  // L'original, copié depuis le fichier de sécurité, avec UNE seule modification : le contenu est
  // visible dès le premier rendu (sinon il n'apparaît qu'après l'animation de caméra, côté navigateur).
  const originalSource = fs.readFileSync(path.join(root, 'src', 'App.jsx.backup'), 'utf8').replace(/\r\n/g, '\n')
  const forced = originalSource.replace('useState(false);\n  const [notif', 'useState(true);\n  const [notif')
  assert.notEqual(forced, originalSource, 'le remplacement de showContent doit avoir eu lieu')
  fs.writeFileSync(TMP_ORIGINAL, forced)

  server = await createServer({
    root,
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  ;({ LanguageProvider } = await server.ssrLoadModule('/src/i18n/LanguageContext.jsx'))
  Original = (await server.ssrLoadModule('/src/.tmp-original-app.jsx')).default
  Refactored = (await server.ssrLoadModule('/src/pages/Home.jsx')).default
})

after(async () => {
  try {
    fs.rmSync(TMP_ORIGINAL, { force: true })
  } finally {
    await server?.close()
  }
})

// Retire ce qui relève de l'apparence : attributs style="…", bloc <style>, et 💜 → 💙.
const structure = (html) =>
  html
    .replace(/<style>[\s\S]*?<\/style>/g, '<style/>')
    .replace(/ style="[^"]*"/g, '')
    .replace(/💜/g, '💙')
    // Avatar : l'ancienne image /luna.png est remplacée par l'avatar officiel via <LunaAvatar />
    .replace(/\/luna-avatar\.jpg/g, '/luna.png')
    .replace(/ decoding="async"/g, '')
    .replace(/luna-avatar-img /g, '')

const render = (Component, props = {}) =>
  renderToStaticMarkup(React.createElement(LanguageProvider, null, React.createElement(Component, props)))

for (const lang of ['fr', 'en']) {
  test(`accueil (${lang}) : même structure, textes, liens et classes que l'ancienne App.jsx`, () => {
    currentLang = lang
    const before = render(Original)
    const after = render(Refactored, { initialShowContent: true })
    assert.ok(before.length > 5000, 'le contenu complet doit être rendu (sinon le test ne prouve rien)')
    assert.equal(structure(after), structure(before))
  })
}

test('accueil : contenu masqué par défaut, comme avant (animation de caméra d\'abord)', () => {
  currentLang = 'fr'
  const html = render(Refactored)
  assert.ok(!html.includes('PARLER À LUNA'), 'sans initialShowContent, le héros ne doit pas encore apparaître')
})

test('accueil : tarifs affichés inchangés (Starter gratuit / Pro 5 000 FCFA / Business 15 000 FCFA)', () => {
  currentLang = 'fr'
  const html = render(Refactored, { initialShowContent: true })
  assert.ok(html.includes('Gratuit'))
  assert.ok(html.includes('5 000 FCFA'))
  assert.ok(html.includes('15 000 FCFA'))
})

test('accueil : plus aucune couleur violette dans le HTML rendu (mode clair et sombre partagent les jetons)', () => {
  currentLang = 'fr'
  const html = render(Refactored, { initialShowContent: true })
  assert.ok(!/123,\s*47,\s*190|155,\s*89,\s*182|#7b2fbe|#9b59b6|#b39ddb/i.test(html), 'couleur violette trouvée')
  assert.ok(!html.includes('💜'))
})
