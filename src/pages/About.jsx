import { Link } from 'react-router-dom'
import GlassCard from '../components/ui/GlassCard'
import { useSEO } from '../hooks/useSEO'
import { SITE_NAME } from '../config/site'
import LunaAvatar from '../components/ui/LunaAvatar'

const TEAM = [
  { name: 'LUNA', role: 'Assistante IA', emoji: '🌙' },
  { name: 'BASSIL', role: 'Agent de sécurité', emoji: '🛡️' },
  { name: "L'équipe ASSISTFLOW", role: 'Conception & support', emoji: '💙' },
]

export default function About() {
  useSEO({
    title: 'Qui sommes-nous',
    description:
      "Découvrez l'histoire d'ASSISTFLOW AI et de LUNA, notre assistante intelligente, ainsi que notre mission et nos valeurs.",
    path: '/qui-sommes-nous',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: `Qui sommes-nous | ${SITE_NAME}`,
      description: "Histoire, mission et valeurs d'ASSISTFLOW AI et de LUNA.",
    },
  })

  return (
    <div className="page-container">
      <section className="page-hero">
        <LunaAvatar alt="LUNA, assistante IA d'ASSISTFLOW AI" className="page-hero-photo" />
        <h1 className="text-3d">Qui sommes-nous</h1>
        <p className="page-hero-subtitle">L'histoire d'ASSISTFLOW AI et de LUNA</p>
      </section>

      <GlassCard className="page-block">
        <h2>Notre histoire</h2>
        <p>
          ASSISTFLOW AI est né d'une conviction simple : chacun mérite une assistante disponible à toute
          heure, capable de comprendre ses besoins et de l'accompagner avec intelligence et bienveillance.
          C'est ainsi qu'est née LUNA, une assistante IA vocale pensée pour parler votre langue et
          comprendre votre quotidien, qu'il soit personnel ou professionnel.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Notre mission et nos valeurs</h2>
        <div className="values-grid">
          <div className="value-item">
            <strong>Proximité</strong>
            <p>Une assistante qui vous parle, vous écoute et s'adapte à vous.</p>
          </div>
          <div className="value-item">
            <strong>Sécurité</strong>
            <p>Vos données protégées 24/7, veillées par notre agent BASSIL.</p>
          </div>
          <div className="value-item">
            <strong>Excellence</strong>
            <p>Une intelligence artificielle exigeante, au service de votre temps.</p>
          </div>
        </div>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>L'équipe</h2>
        <div className="team-grid">
          {TEAM.map((member) => (
            <div key={member.name} className="team-card">
              <div className="team-avatar">{member.emoji}</div>
              <strong>{member.name}</strong>
              <span>{member.role}</span>
            </div>
          ))}
        </div>
      </GlassCard>

      <div className="page-cta">
        <Link to="/inscription" className="magnetic-button btn-primary">
          <span>REJOINDRE LUNA</span>
        </Link>
      </div>
    </div>
  )
}
