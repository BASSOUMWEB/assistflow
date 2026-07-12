import GlassCard from '../components/ui/GlassCard'
import { useSEO } from '../hooks/useSEO'
import { LEGAL_INFO } from '../config/site'

export default function MentionsLegales() {
  useSEO({
    title: 'Mentions légales',
    description: "Mentions légales d'ASSISTFLOW AI : éditeur, propriétaire, hébergeur et informations légales.",
    path: '/mentions-legales',
  })

  return (
    <div className="page-container legal-page">
      <section className="page-hero">
        <h1 className="text-3d">Mentions légales</h1>
      </section>

      <GlassCard className="page-block">
        <h2>Éditeur du site</h2>
        <ul className="legal-list">
          <li><strong>Éditeur :</strong> {LEGAL_INFO.editor}</li>
          <li><strong>Propriétaire :</strong> {LEGAL_INFO.owner}</li>
          <li><strong>Pays :</strong> {LEGAL_INFO.country}</li>
          <li><strong>Email :</strong> {LEGAL_INFO.email}</li>
        </ul>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Hébergement</h2>
        <p>Ce site est hébergé par {LEGAL_INFO.host}.</p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Propriété intellectuelle</h2>
        <p>
          L'ensemble du contenu de ce site (textes, visuels, identité LUNA, marque ASSISTFLOW AI) est
          protégé par le droit de la propriété intellectuelle. Toute reproduction sans autorisation
          préalable est interdite.
        </p>
      </GlassCard>

      <p className="legal-copyright">
        © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.editor} — Tous droits réservés.
      </p>
    </div>
  )
}
