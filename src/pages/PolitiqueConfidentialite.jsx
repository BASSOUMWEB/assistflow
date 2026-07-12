import GlassCard from '../components/ui/GlassCard'
import { useSEO } from '../hooks/useSEO'
import { LEGAL_INFO } from '../config/site'

export default function PolitiqueConfidentialite() {
  useSEO({
    title: 'Politique de confidentialité',
    description:
      "Politique de confidentialité et RGPD d'ASSISTFLOW AI : quelles données sont collectées par LUNA et comment elles sont protégées.",
    path: '/politique-de-confidentialite',
  })

  return (
    <div className="page-container legal-page">
      <section className="page-hero">
        <h1 className="text-3d">Politique de confidentialité</h1>
        <p className="page-hero-subtitle">Conforme au RGPD</p>
      </section>

      <GlassCard className="page-block">
        <h2>Données collectées</h2>
        <p>
          Lorsque vous créez un compte ASSISTFLOW AI, nous collectons votre prénom, votre email et les
          informations que vous confiez à LUNA (notes, tâches, rendez-vous, opportunités) afin de vous
          fournir le service. Ces données sont stockées de façon sécurisée via notre prestataire Supabase.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Finalité du traitement</h2>
        <p>
          Vos données sont utilisées exclusivement pour faire fonctionner votre assistante LUNA
          (authentification, personnalisation, gestion de vos tâches et rendez-vous). Elles ne sont ni
          vendues, ni partagées à des fins publicitaires.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Vos droits (RGPD)</h2>
        <p>
          Conformément au Règlement Général sur la Protection des Données, vous disposez d'un droit
          d'accès, de rectification, de suppression et de portabilité de vos données. Vous pouvez exercer
          ces droits à tout moment en nous contactant à {LEGAL_INFO.email}.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Sécurité</h2>
        <p>
          Vos données sont protégées par chiffrement et surveillées par notre agent de sécurité BASSIL,
          en service 24/7.
        </p>
      </GlassCard>

      <p className="legal-copyright">
        © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.editor} — Tous droits réservés.
      </p>
    </div>
  )
}
