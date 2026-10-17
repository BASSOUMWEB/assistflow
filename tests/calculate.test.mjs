// Lancer : node --test tests/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calculate, formatNumber, parseLocalizedNumber, ERROR } from '../supabase/functions/_shared/calculate.js'

const expr = (expression) => calculate({ operation: 'expression', expression })
const ok = (r) => {
  assert.equal(r.ok, true, JSON.stringify(r))
  return r.result
}
const fails = (r, code) => {
  assert.equal(r.ok, false, `devait échouer : ${JSON.stringify(r)}`)
  assert.equal(r.error, code, JSON.stringify(r))
}
const near = (actual, expected, eps = 1e-6) => assert.ok(Math.abs(actual - expected) < eps, `${actual} ≉ ${expected}`)

// ---------- Expressions ----------
test('priorité des opérateurs', () => assert.equal(ok(expr('2+3*4')), 14))
test('parenthèses', () => assert.equal(ok(expr('(2+3)*4')), 20))
test('division décimale', () => assert.equal(ok(expr('10/4')), 2.5))
test('flottants : 0.1 + 0.2 = 0.3 exactement', () => assert.equal(ok(expr('0.1+0.2')), 0.3))
test('FCFA avec espaces et suffixe', () => assert.equal(ok(expr('1 250 000 FCFA + 350 000 FCFA')), 1600000))
test('virgule décimale et séparateur de milliers', () => assert.equal(ok(expr('2 500,50 * 2')), 5001))
test('points multiples = séparateurs de milliers', () => assert.equal(ok(expr('1.250.000 - 250 000')), 1000000))
test('"250.000" seul est AMBIGU : refusé, jamais deviné (risque d\x27erreur ×1000)', () => {
  fails(expr('1.250.000 - 250.000'), ERROR.AMBIGUOUS_NUMBER)
  fails(expr('1,500 * 2'), ERROR.AMBIGUOUS_NUMBER)
})
test('décimaux clairs acceptés : 0.125, 2.50, 1,5', () => {
  assert.equal(ok(expr('0.125 * 8')), 1)
  assert.equal(ok(expr('2.50 * 2')), 5)
  assert.equal(ok(expr('1,5 * 2')), 3)
})
test('nombres négatifs et moins unaire', () => assert.equal(ok(expr('-5 + 3')), -2))
test('puissance associative à droite', () => assert.equal(ok(expr('2^3^2')), 512))
test('100 + 20% = 120 (comme une calculette)', () => assert.equal(ok(expr('100 + 20%')), 120))
test('100 - 10% = 90', () => assert.equal(ok(expr('100 - 10%')), 90))
test('20% * 50 = 10 (pourcentage seul = /100)', () => assert.equal(ok(expr('20% * 50')), 10))
test('multiplication écrite x, × et ÷', () => {
  assert.equal(ok(expr('50 x 3')), 150)
  assert.equal(ok(expr('50 × 3 ÷ 5')), 30)
})
test('fonctions : sqrt, min, max, round', () => {
  assert.equal(ok(expr('sqrt(16)')), 4)
  assert.equal(ok(expr('min(3; 1; 2)')), 1)
  assert.equal(ok(expr('min(3, 1, 2)')), 1)
  assert.equal(ok(expr('max(1; 5)')), 5)
  assert.equal(ok(expr('round(3.14159; 2)')), 3.14)
  assert.equal(ok(expr('round(2.5)')), 3)
})

// ---------- Cas limites et rejets ----------
test('division par zéro', () => fails(expr('1/0'), ERROR.DIVISION_BY_ZERO))
test('0/0', () => fails(expr('0/0'), ERROR.DIVISION_BY_ZERO))
test('0 puissance négative', () => fails(expr('0^-1'), ERROR.DIVISION_BY_ZERO))
test('racine d\'un négatif', () => fails(expr('sqrt(-4)'), ERROR.INVALID_INPUT))
test('expression incomplète', () => fails(expr('2 +'), ERROR.INVALID_EXPRESSION))
test('parenthèse non fermée', () => fails(expr('(2+3'), ERROR.INVALID_EXPRESSION))
test('deux nombres sans opérateur', () => fails(expr('2 3'), ERROR.INVALID_EXPRESSION))
test('expression vide', () => fails(expr('   '), ERROR.INVALID_EXPRESSION))
test('injection de code refusée (pas d\'eval)', () => {
  fails(expr('process.exit()'), ERROR.INVALID_EXPRESSION)
  fails(expr('alert(1)'), ERROR.INVALID_EXPRESSION)
  fails(expr('constructor'), ERROR.INVALID_EXPRESSION)
  fails(expr('1;2'), ERROR.INVALID_EXPRESSION)
  fails(expr('`1`'), ERROR.INVALID_EXPRESSION)
})
test('imbrication excessive refusée', () => fails(expr('('.repeat(100) + '1' + ')'.repeat(100)), ERROR.INVALID_EXPRESSION))
test('expression trop longue refusée', () => fails(expr('1+'.repeat(200) + '1'), ERROR.INVALID_EXPRESSION))
test('résultat infini refusé', () => fails(expr('9^999'), ERROR.NOT_FINITE))
test('entrée nulle ou opération inconnue ne lève jamais', () => {
  fails(calculate(null), ERROR.UNSUPPORTED)
  fails(calculate({ operation: 'hack' }), ERROR.UNSUPPORTED)
  fails(calculate(undefined), ERROR.UNSUPPORTED)
})

// ---------- Pourcentages ----------
test('pourcentage d\'un montant (chaînes FCFA acceptées)', () => {
  assert.equal(ok(calculate({ operation: 'percent_of', base: '1 000 000', percent: '15' })), 150000)
  assert.equal(ok(calculate({ operation: 'percent_of', base: 200000, percent: 18 })), 36000)
})
test('variation en pourcentage', () => {
  assert.equal(ok(calculate({ operation: 'percent_change', from: 80, to: 100 })), 25)
  assert.equal(ok(calculate({ operation: 'percent_change', from: 100, to: 80 })), -20)
})
test('variation depuis zéro impossible', () => fails(calculate({ operation: 'percent_change', from: 0, to: 5 }), ERROR.DIVISION_BY_ZERO))
test('HT → TTC et TTC → HT (18 %)', () => {
  const ttc = calculate({ operation: 'add_percent', value: 100000, percent: 18 })
  assert.equal(ttc.result, 118000)
  assert.equal(ttc.details.tax, 18000)
  const ht = calculate({ operation: 'remove_percent', value: 118000, percent: 18 })
  assert.equal(ht.result, 100000)
  assert.equal(ht.details.tax, 18000)
})
test('remove_percent avec -100 % impossible', () => fails(calculate({ operation: 'remove_percent', value: 10, percent: -100 }), ERROR.DIVISION_BY_ZERO))

// ---------- Gestion : marge, CA, bénéfice, seuil ----------
test('marge : montant, taux de marge et taux de marque', () => {
  const r = calculate({ operation: 'margin', cost: 600000, price: 1000000 })
  assert.equal(r.result, 400000)
  assert.equal(r.details.margin_rate_percent, 40)
  near(r.details.markup_percent, 66.6666666667, 1e-6)
  assert.equal(r.formatted, '400 000 FCFA')
})
test('marge négative (vente à perte)', () => {
  const r = calculate({ operation: 'margin', cost: 1000, price: 800 })
  assert.equal(r.result, -200)
  assert.equal(r.details.margin_rate_percent, -25)
})
test('marge avec prix de vente nul', () => fails(calculate({ operation: 'margin', cost: 10, price: 0 }), ERROR.DIVISION_BY_ZERO))
test('marge avec coût nul : taux de marque indéfini (null), pas d\'erreur', () => {
  const r = calculate({ operation: 'margin', cost: 0, price: 500 })
  assert.equal(r.result, 500)
  assert.equal(r.details.markup_percent, null)
})
test('chiffre d\'affaires', () => {
  assert.equal(ok(calculate({ operation: 'revenue', unit_price: '2 500 FCFA', quantity: '40' })), 100000)
  assert.equal(calculate({ operation: 'revenue', unit_price: 2500, quantity: 40 }).formatted, '100 000 FCFA')
})
test('quantité négative refusée', () => fails(calculate({ operation: 'revenue', unit_price: 10, quantity: -1 }), ERROR.INVALID_INPUT))
test('bénéfice avec plusieurs coûts', () => {
  const r = calculate({ operation: 'profit', revenue: 1000000, costs: [300000, '200 000'] })
  assert.equal(r.result, 500000)
  assert.equal(r.details.profit_rate_percent, 50)
})
test('bénéfice négatif (perte)', () => assert.equal(ok(calculate({ operation: 'profit', revenue: 100, costs: 250 })), -150))
test('seuil de rentabilité', () => {
  const r = calculate({ operation: 'break_even', fixed_costs: 500000, unit_price: 2500, unit_variable_cost: 1000 })
  assert.equal(r.result, 334) // 333,33 arrondi à l'unité supérieure
  assert.equal(r.details.revenue_threshold, 835000)
})
test('seuil de rentabilité impossible si prix ≤ coût variable', () => {
  fails(calculate({ operation: 'break_even', fixed_costs: 1000, unit_price: 500, unit_variable_cost: 500 }), ERROR.INVALID_INPUT)
  fails(calculate({ operation: 'break_even', fixed_costs: 1000, unit_price: 400, unit_variable_cost: 500 }), ERROR.INVALID_INPUT)
})
test('entrée non numérique refusée proprement', () => {
  fails(calculate({ operation: 'revenue', unit_price: 'beaucoup', quantity: 2 }), ERROR.INVALID_INPUT)
  fails(calculate({ operation: 'percent_of', base: NaN, percent: 5 }), ERROR.INVALID_INPUT)
  fails(calculate({ operation: 'percent_of', base: Infinity, percent: 5 }), ERROR.INVALID_INPUT)
})

// ---------- Conversions ----------
test('conversions d\'unités', () => {
  assert.equal(ok(calculate({ operation: 'convert', value: 5, from: 'km', to: 'm' })), 5000)
  assert.equal(ok(calculate({ operation: 'convert', value: 2, from: 'kg', to: 'g' })), 2000)
  assert.equal(ok(calculate({ operation: 'convert', value: 1500, from: 'ml', to: 'l' })), 1.5)
})
test('températures', () => {
  assert.equal(ok(calculate({ operation: 'convert', value: 100, from: 'C', to: 'F' })), 212)
  assert.equal(ok(calculate({ operation: 'convert', value: 0, from: 'c', to: 'k' })), 273.15)
})
test('température sous le zéro absolu refusée', () => fails(calculate({ operation: 'convert', value: -300, from: 'c', to: 'k' }), ERROR.INVALID_INPUT))
test('conversion entre grandeurs incompatibles', () => fails(calculate({ operation: 'convert', value: 1, from: 'm', to: 'kg' }), ERROR.UNSUPPORTED))
test('parité FCFA ↔ EUR (655,957)', () => {
  near(ok(calculate({ operation: 'convert_currency', amount: 655957, from: 'XOF', to: 'EUR' })), 1000)
  near(ok(calculate({ operation: 'convert_currency', amount: 100, from: 'EUR', to: 'XOF' })), 65595.7)
})
test('autre devise sans taux fourni : refus, jamais de taux inventé', () => {
  fails(calculate({ operation: 'convert_currency', amount: 10, from: 'USD', to: 'XOF' }), ERROR.UNSUPPORTED)
  assert.equal(ok(calculate({ operation: 'convert_currency', amount: 10, from: 'USD', to: 'XOF', rate: 600 })), 6000)
})
test('taux négatif ou nul refusé', () => fails(calculate({ operation: 'convert_currency', amount: 10, from: 'USD', to: 'XOF', rate: 0 }), ERROR.INVALID_INPUT))

// ---------- Lecture et mise en forme des nombres ----------
test('parseLocalizedNumber : formats courants', () => {
  assert.equal(parseLocalizedNumber('1,5'), 1.5)
  assert.equal(parseLocalizedNumber('0.125'), 0.125)
  assert.equal(parseLocalizedNumber('2.50'), 2.5)
  assert.equal(parseLocalizedNumber('1 500'), 1500)
  assert.equal(parseLocalizedNumber('1 500 000'), 1500000)
  assert.equal(parseLocalizedNumber('1,234,567'), 1234567)
  assert.equal(parseLocalizedNumber('1.234,56'), 1234.56)
  assert.equal(parseLocalizedNumber('-2 500 FCFA'), -2500)
})
test('parseLocalizedNumber : textes invalides', () => {
  assert.throws(() => parseLocalizedNumber('1.500'), /ambigu/i)
  assert.throws(() => parseLocalizedNumber('abc'))
  assert.throws(() => parseLocalizedNumber('1,23,45'))
  assert.throws(() => parseLocalizedNumber(''))
})
test('formatNumber', () => {
  assert.equal(formatNumber(1250000), '1 250 000')
  assert.equal(formatNumber(-1234.5), '-1 234,5')
  assert.equal(formatNumber(0), '0')
})
