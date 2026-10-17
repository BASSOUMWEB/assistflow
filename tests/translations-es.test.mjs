// Lancer : node --test tests/translations-es.test.mjs
// Vérifie que le brouillon espagnol est structurellement cohérent avec le français. NE VÉRIFIE PAS
// la qualité de la traduction : seul un locuteur d'espagnol peut le faire.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TRANSLATIONS } from '../src/i18n/translations.js'
import { ES_TRANSLATIONS_DRAFT, ES_DRAFT_STATUS } from '../src/i18n/translations.es.js'

const fr = TRANSLATIONS.fr

test('le brouillon est marqué "à relire"', () => assert.equal(ES_DRAFT_STATUS, 'a-relire-par-un-locuteur'))

test('mêmes clés que le français (rien de manquant, rien en trop)', () => {
  const frKeys = Object.keys(fr).sort()
  const esKeys = Object.keys(ES_TRANSLATIONS_DRAFT).sort()
  assert.deepEqual(
    frKeys.filter((k) => !esKeys.includes(k)),
    [],
    'clés manquantes en espagnol'
  )
  assert.deepEqual(
    esKeys.filter((k) => !frKeys.includes(k)),
    [],
    'clés en trop en espagnol'
  )
})

test('aucune valeur vide, sauf celles vides en français', () => {
  for (const [key, value] of Object.entries(ES_TRANSLATIONS_DRAFT)) {
    if (fr[key] === '') assert.equal(value, '', key)
    else assert.ok(typeof value === 'string' && value.trim().length > 0, `${key} vide`)
  }
})

test('les marqueurs {…} sont conservés', () => {
  for (const [key, value] of Object.entries(fr)) {
    const placeholders = value.match(/\{[a-z_]+\}/g) ?? []
    for (const p of placeholders) assert.ok(ES_TRANSLATIONS_DRAFT[key].includes(p), `${key} : ${p} manquant`)
  }
})

test('les PRIX sont recopiés à l\'identique (jamais modifiés)', () => {
  for (const key of Object.keys(fr).filter((k) => /^home_plan_.*_price$/.test(k))) {
    if (/FCFA/.test(fr[key])) assert.equal(ES_TRANSLATIONS_DRAFT[key], fr[key], key)
  }
  assert.equal(ES_TRANSLATIONS_DRAFT.home_plan_pro_price, '5 000 FCFA')
  assert.equal(ES_TRANSLATIONS_DRAFT.home_plan_business_price, '15 000 FCFA')
})
