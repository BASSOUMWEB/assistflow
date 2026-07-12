import { useSEO } from '../hooks/useSEO'
import GlassCard from '../components/ui/GlassCard'
import { PRESTATIONS } from '../data/prestations'
import { SITE_NAME } from '../config/site'

export default function Prestations() {
  useSEO({
    title: 'Prestations',
    description: 'La liste complète de tout ce que LUNA peut faire pour vous, au quotidien ou en business.',
    path: '/prestations',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `Prestations LUNA | ${SITE_NAME}`,
      itemListElement: PRESTATIONS.map((item, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: item.title,
      })),
    },
  })

  return (
    <div className="page-container">
      <section className="page-hero">
        <h1 className="text-3d">Prestations</h1>
        <p className="page-hero-subtitle">Tout ce que LUNA peut faire pour vous</p>
      </section>

      <div className="prestations-grid">
        {PRESTATIONS.map((item) => (
          <GlassCard key={item.title} className="prestation-card">
            <img src={item.image} alt="" className="prestation-image" />
            <div className="prestation-icon">{item.icon}</div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </GlassCard>
        ))}
      </div>
    </div>
  )
}
