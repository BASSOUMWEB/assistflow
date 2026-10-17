// Lancer : node --test tests/theme-contrast.test.mjs
// Mesure (formule WCAG 2.x) les rapports de contraste des jetons de src/styles/tokens.css, en mode blanc
// ET en mode sombre, et vérifie qu'aucune couleur violette / rose n'y figure. C'est une MESURE sur les
// couleurs déclarées ; elle ne remplace pas un contrôle visuel du rendu réel.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const css = fs.readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')

function block(selectorStart) {
  const start = css.indexOf(selectorStart)
  assert.ok(start >= 0, `bloc introuvable : ${selectorStart}`)
  return css.slice(start, css.indexOf('\n}', start))
}
function tokens(source) {
  return Object.fromEntries([...source.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [m[1], m[2]]))
}
const themes = {
  light: tokens(block(":root,\n:root[data-theme='light']")),
  dark: { ...tokens(block(":root[data-theme='dark']")) },
}
// Le mode sombre hérite des jetons non redéfinis (aucun ici d'utile au contraste, mais par sécurité).
themes.dark = { ...themes.light, ...themes.dark }

const channel = (v) => {
  const c = v / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// [texte, fond, minimum, description]
const PAIRS = [
  ['text', 'bg', 7, 'texte principal sur le fond (AAA)'],
  ['text', 'bg-elev', 7, 'texte principal sur les cartes'],
  ['text-muted', 'bg', 4.5, 'texte secondaire sur le fond'],
  ['text-muted', 'bg-elev', 4.5, 'texte secondaire sur les cartes'],
  ['accent', 'bg', 4.5, 'liens et texte d\'accent sur le fond'],
  ['accent', 'bg-elev', 4.5, 'texte d\'accent sur les cartes'],
  ['accent-soft', 'bg', 4.5, 'texte « accent doux » sur le fond'],
  ['accent-soft', 'bg-elev', 4.5, 'texte « accent doux » sur les cartes'],
  ['accent-contrast', 'accent', 4.5, 'texte des boutons sur le bleu'],
  ['accent-contrast', 'accent-soft', 4.5, 'texte des boutons sur la fin du dégradé'],
  ['danger', 'bg', 4.5, 'message d\'erreur'],
  ['danger', 'bg-elev', 4.5, 'message d\'erreur sur une carte'],
  ['success', 'bg', 4.5, 'message de succès'],
]

for (const [theme, values] of Object.entries(themes)) {
  for (const [fg, bg, min, label] of PAIRS) {
    test(`contraste (${theme}) : ${label} ≥ ${min}:1`, () => {
      assert.ok(values[fg] && values[bg], `jeton manquant : ${fg} ou ${bg}`)
      const ratio = contrast(values[fg], values[bg])
      assert.ok(ratio >= min, `${fg} ${values[fg]} sur ${bg} ${values[bg]} = ${ratio.toFixed(2)}:1`)
    })
  }
}

test('le mode blanc est le défaut et les fonds correspondent à la décision (#FFFFFF / #0A0A0A)', () => {
  assert.equal(themes.light.bg.toLowerCase(), '#ffffff')
  assert.equal(themes.dark.bg.toLowerCase(), '#0a0a0a')
  assert.equal(themes.dark['bg-elev'].toLowerCase(), '#161616')
  assert.equal(themes.dark.border.toLowerCase(), '#2a2a2a')
  assert.match(css, /^:root,\n:root\[data-theme='light'\]/m, 'le blanc doit s\'appliquer sans attribut')
})

test('aucune teinte violette ou rose dans les jetons (teinte HSL 255°–345°)', () => {
  for (const [theme, values] of Object.entries(themes)) {
    for (const [name, hex] of Object.entries(values)) {
      const n = parseInt(hex.slice(1), 16)
      const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255)
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      if (max - min < 0.08) continue // gris : pas de teinte
      let h
      if (max === r) h = ((g - b) / (max - min)) % 6
      else if (max === g) h = (b - r) / (max - min) + 2
      else h = (r - g) / (max - min) + 4
      h = (h * 60 + 360) % 360
      assert.ok(h < 255 || h > 345, `${theme} --${name} ${hex} a une teinte violette/rose (${h.toFixed(0)}°)`)
    }
  }
})
