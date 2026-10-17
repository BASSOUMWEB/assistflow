// Lancer : node --test tests/prices.test.mjs
// Les tarifs existent à deux endroits (translations.js pour l'accueil, data/services.js pour les autres
// pages). Ce test vérifie que ce qui est AFFICHÉ concorde entre les deux, et que les montants en FCFA
// valent Starter gratuit / Pro 5 000 / Business 15 000. Il ne modifie jamais un tarif.
//
// À SIGNALER À HAWA (non corrigé, règle : toute question tarifaire passe par elle) : la version
// ANGLAISE affiche « $9 » (Pro) et « $25 » (Business) sur l'accueil ET sur la page Tarifs, alors que
// les montants de référence sont 5 000 et 15 000 FCFA. Les deux endroits concordent entre eux ; ce
// test ne dit pas si ces montants en dollars sont voulus.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TRANSLATIONS } from '../src/i18n/translations.js'
import { PRICING_PLANS } from '../src/data/services.js'

for (const lang of ['fr', 'en']) {
  test(`tarifs (${lang}) : prix affichés identiques entre l'accueil et la page Tarifs`, () => {
    const home = {
      starter: TRANSLATIONS[lang].home_plan_starter_price,
      pro: TRANSLATIONS[lang].home_plan_pro_price,
      business: TRANSLATIONS[lang].home_plan_business_price,
    }
    const plans = Object.fromEntries(PRICING_PLANS[lang].map((p) => [p.id, p.price]))
    // Seule différence tolérée : la casse de « Gratuit / GRATUIT » pour le plan gratuit.
    assert.equal(home.pro, plans.pro)
    assert.equal(home.business, plans.business)
    assert.equal(home.starter.toLowerCase(), plans.starter.toLowerCase())
  })
  test(`tarifs (${lang}) : montants de référence Starter 0 / Pro 5 000 / Business 15 000 FCFA`, () => {
    const plans = Object.fromEntries(PRICING_PLANS[lang].map((p) => [p.id, p.priceValueXOF]))
    assert.deepEqual(plans, { starter: 0, pro: 5000, business: 15000 })
  })
}

test('tarifs (fr) : prix affichés en FCFA', () => {
  assert.equal(TRANSLATIONS.fr.home_plan_pro_price, '5 000 FCFA')
  assert.equal(TRANSLATIONS.fr.home_plan_business_price, '15 000 FCFA')
})
