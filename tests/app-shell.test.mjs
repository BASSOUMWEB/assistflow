// Lancer : node --test tests/app-shell.test.mjs
// Vérifie la cohérence de l'application : chaque lien de la barre latérale ouvre une vraie route, les 16
// sections demandées sont présentes, l'ancien avatar n'est plus affiché par aucun composant, et le
// nouveau design ne contient ni violet ni couleur en dur.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { NAV_GROUPS, EXTRA_ITEMS, SOON_PAGES, REAL_SKILLS } from '../src/config/navigation.js'
import { LUNA_AVATAR_SRC } from '../src/config/avatar.js'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8')
const main = read('src/main.jsx')
const allItems = [...NAV_GROUPS.flatMap((g) => g.items), ...EXTRA_ITEMS]

// Routes déclarées : /luna et les enfants de /dashboard
const dashboardChildren = new Set([...main.matchAll(/<Route path="([^"]+)" element=\{<(?:Emails|Comments|Appointments|Tasks|Notes|Opportunities|Parametres|Projects|Securite|Bientot) \/>\}/g)].map((m) => m[1]))
const hasIndexOverview = /<Route index element=\{<Overview \/>\} \/>/.test(main)

test('les 16 sections demandées existent dans la barre latérale', () => {
  const labels = allItems.map((i) => i.label.fr)
  for (const wanted of [
    'Accueil', 'Discussion', 'Projets', 'Tâches', 'Calendrier', 'E-mails', 'Réseaux sociaux', 'Documents',
    'Recherche Web', 'Expertises IA', 'Création', 'Analyse', 'Shopping', 'Maison connectée', 'Sécurité BASSIL', 'Paramètres',
  ]) {
    assert.ok(labels.includes(wanted), `section manquante : ${wanted}`)
  }
})

test('chaque lien de la barre latérale correspond à une vraie route', () => {
  assert.ok(hasIndexOverview, '/dashboard doit afficher le tableau de bord (Overview)')
  for (const item of allItems) {
    if (item.to === '/luna') {
      assert.match(main, /<Route path="\/luna" element=\{<Luna \/>\}/)
    } else if (item.to === '/dashboard') {
      assert.ok(hasIndexOverview)
    } else if (item.to.startsWith('/dashboard/bientot/')) {
      const slug = item.to.split('/').pop()
      assert.ok(SOON_PAGES[slug], `page « bientôt » inconnue : ${slug}`)
      assert.ok(dashboardChildren.has('bientot/:slug'), 'route bientot/:slug manquante')
    } else {
      const child = item.to.replace('/dashboard/', '')
      assert.ok(dashboardChildren.has(child), `route manquante pour ${item.to}`)
    }
  }
})

test('liens uniques et statuts valides (aucune section fictive)', () => {
  const targets = allItems.map((i) => i.to)
  assert.equal(new Set(targets).size, targets.length, 'deux entrées pointent vers la même page')
  for (const item of allItems) assert.ok(['live', 'chat', 'soon'].includes(item.status), item.id)
})

test('les sections pas encore construites sont signalées « soon » ou « chat », jamais « live »', () => {
  const byId = Object.fromEntries(allItems.map((i) => [i.id, i]))
  for (const id of ['documents', 'create', 'analyze', 'shopping', 'smarthome', 'emails']) assert.equal(byId[id].status, 'soon', id)
  for (const id of ['web', 'skills']) assert.equal(byId[id].status, 'chat', id)
})

test('chaque icône de navigation existe dans le composant Icon', () => {
  const icons = read('src/components/ui/Icon.jsx')
  for (const name of new Set([...allItems.map((i) => i.icon), ...REAL_SKILLS.map((s) => s.icon), ...Object.values(SOON_PAGES).map((p) => p.icon)])) {
    assert.match(icons, new RegExp(`\\n  ${name}:`), `icône manquante : ${name}`)
  }
})

test('le contenu des pages « bientôt » existe en français et en anglais', () => {
  for (const [slug, page] of Object.entries(SOON_PAGES)) {
    for (const lang of ['fr', 'en']) {
      assert.ok(page.title[lang]?.length > 0 && page.text[lang]?.length > 20, `${slug} (${lang})`)
    }
  }
})

test("l'ancien avatar /luna.png n'est plus affiché par aucun composant ni page", () => {
  const offenders = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`
      if (entry.isDirectory()) walk(rel)
      else if (/\.(jsx|js)$/.test(entry.name) && !/backup/.test(entry.name) && fs.readFileSync(path.join(root, rel), 'utf8').includes('/luna.png')) offenders.push(rel)
    }
  }
  walk('src/components')
  walk('src/pages')
  assert.deepEqual(offenders, [])
})

test("le nouvel avatar officiel existe et le composant LunaAvatar l'utilise", () => {
  assert.equal(LUNA_AVATAR_SRC, '/luna-avatar.jpg')
  const file = path.join(root, 'public', 'luna-avatar.jpg')
  assert.ok(fs.existsSync(file), 'public/luna-avatar.jpg manquant')
  assert.ok(fs.statSync(file).size > 10_000 && fs.statSync(file).size < 400_000, 'taille inattendue (trop petit ou trop lourd)')
  assert.match(read('src/components/ui/LunaAvatar.jsx'), /LUNA_AVATAR_SRC/)
})

test('chaque endroit qui représente LUNA passe par <LunaAvatar />', () => {
  for (const file of [
    'src/components/home/Hero.jsx', 'src/components/ui/LunaCallScreen.jsx', 'src/components/ui/OnboardingTutorial.jsx',
    'src/pages/About.jsx', 'src/pages/Luna.jsx', 'src/pages/Login.jsx', 'src/pages/Signup.jsx', 'src/pages/ForgotPassword.jsx',
    'src/pages/ResetPassword.jsx', 'src/pages/TikTokCallback.jsx', 'src/pages/InstagramCallback.jsx', 'src/pages/dashboard/Overview.jsx',
  ]) {
    assert.match(read(file), /<LunaAvatar/, `${file} n'utilise pas LunaAvatar`)
  }
})

test('le design de l\'application n\'a ni violet ni couleur en dur (jetons uniquement)', () => {
  const css = read('src/styles/shell.css')
  assert.ok(!/#7b2fbe|#9b59b6|123,\s*47,\s*190|155,\s*89,\s*182|violet|purple/i.test(css))
  // seules couleurs en dur tolérées : le « L » blanc du repère provisoire de l'avatar
  const hard = [...css.matchAll(/#[0-9a-fA-F]{3,6}\b/g)].map((m) => m[0].toLowerCase())
  assert.deepEqual([...new Set(hard)].filter((c) => c !== '#ffffff'), [])
  for (const file of ['src/pages/dashboard/Overview.jsx', 'src/pages/dashboard/Projects.jsx', 'src/pages/dashboard/Securite.jsx', 'src/pages/dashboard/Bientot.jsx', 'src/components/layout/AppTopbar.jsx']) {
    assert.ok(!/#[0-9a-fA-F]{6}\b|rgba?\(\s*\d/.test(read(file)), `${file} contient une couleur en dur`)
  }
})

test('après connexion, on arrive sur le tableau de bord', () => {
  assert.match(read('src/pages/Login.jsx'), /navigate\('\/dashboard'/)
  assert.match(read('src/pages/Signup.jsx'), /navigate\('\/dashboard'/)
})
