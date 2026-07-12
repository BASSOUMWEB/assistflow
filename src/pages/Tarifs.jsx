import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import GlassCard from '../components/ui/GlassCard'
import ProPaymentModal from '../components/ui/ProPaymentModal'
import { useSEO } from '../hooks/useSEO'
import { PRICING_PLANS } from '../data/services'
import { SITE_NAME } from '../config/site'
import { useAuthStore } from '../store/authStore'
import { useLanguage } from '../i18n/LanguageContext'

export default function Tarifs() {
  const navigate = useNavigate()
  const session = useAuthStore((s) => s.session)
  const { lang } = useLanguage()
  const [modalPlan, setModalPlan] = useState(null)
  const plans = PRICING_PLANS[lang] ?? PRICING_PLANS.fr

  const handleChoosePlan = (plan) => {
    // La modale affiche l'email du compte connecté (à indiquer dans le mail d'activation) —
    // sinon on envoie d'abord se connecter/créer un compte.
    if (!session) {
      navigate('/connexion')
      return
    }
    setModalPlan(plan)
  }

  useSEO({
    title: 'Tarifs',
    description: 'Les plans ASSISTFLOW AI : Starter, Pro et Business.',
    path: '/tarifs',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: `Abonnements LUNA | ${SITE_NAME}`,
      offers: PRICING_PLANS.fr.map((plan) => ({
        '@type': 'Offer',
        name: plan.name,
        price: String(plan.priceValueXOF),
        priceCurrency: 'XOF',
      })),
    },
  })

  return (
    <div className="page-container">
      <section className="page-hero">
        <h1 className="text-3d">Tarifs</h1>
      </section>

      <div className="pricing-grid">
        {plans.map((plan) => (
          <GlassCard key={plan.id} className={`pricing-card ${plan.highlighted ? 'highlighted' : ''}`}>
            {plan.badge && <span className="pricing-badge">{plan.badge}</span>}
            <h3>{plan.name}</h3>
            <p className="pricing-tagline">{plan.tagline}</p>
            <div className="pricing-price">
              {plan.price} <small>{plan.period}</small>
            </div>
            <ul className="pricing-features">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>

            {plan.id === 'starter' ? (
              <Link to="/inscription" className="magnetic-button btn-primary">
                <span>{plan.cta}</span>
              </Link>
            ) : (
              <button type="button" className="magnetic-button btn-primary" onClick={() => handleChoosePlan(plan)}>
                <span>{plan.cta}</span>
              </button>
            )}
          </GlassCard>
        ))}
      </div>

      <p className="page-hero-subtitle" style={{ textAlign: 'center' }}>
        {lang === 'en'
          ? 'Simple, fast payment — instructions sent by email 💜'
          : 'Paiement simple et rapide — instructions envoyées par email 💜'}
      </p>

      {modalPlan && session && (
        <ProPaymentModal plan={modalPlan} email={session.user.email} onClose={() => setModalPlan(null)} />
      )}
    </div>
  )
}
