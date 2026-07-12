import { Link } from 'react-router-dom'
import GlassCard from '../components/ui/GlassCard'
import { useSEO } from '../hooks/useSEO'
import { SERVICE_MODES, PRICING_PLANS } from '../data/services'
import { SITE_NAME } from '../config/site'

export default function Services() {
  useSEO({
    title: 'Nos services',
    description:
      "LUNA en mode Amie personnelle ou Assistant business : découvrez nos plans et tarifs (Starter, Pro, Business).",
    path: '/nos-services',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: `Services LUNA | ${SITE_NAME}`,
      provider: { '@type': 'Organization', name: SITE_NAME },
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
        <h1 className="text-3d">Nos services</h1>
        <p className="page-hero-subtitle">Une LUNA adaptée à votre vie</p>
      </section>

      <div className="modes-grid">
        {SERVICE_MODES.map((mode) => (
          <GlassCard key={mode.id} className="mode-card">
            <div className="mode-icon">{mode.icon}</div>
            <h3>{mode.title}</h3>
            <p>{mode.description}</p>
          </GlassCard>
        ))}
      </div>

      <section className="page-block">
        <h2>Plans et tarifs</h2>
        <p>
          Starter {PRICING_PLANS.fr[0].price}, Pro à {PRICING_PLANS.fr[1].price} {PRICING_PLANS.fr[1].period}, Business
          à {PRICING_PLANS.fr[2].price} {PRICING_PLANS.fr[2].period}.
        </p>
      </section>

      <div className="page-cta">
        <Link to="/tarifs" className="magnetic-button btn-primary">
          <span>VOIR LES TARIFS</span>
        </Link>
      </div>
    </div>
  )
}
