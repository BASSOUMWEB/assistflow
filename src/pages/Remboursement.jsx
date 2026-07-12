import GlassCard from '../components/ui/GlassCard'
import { useSEO } from '../hooks/useSEO'
import { LEGAL_INFO } from '../config/site'

export default function Remboursement() {
  useSEO({
    title: 'Politique de remboursement',
    description: "Politique de remboursement de 14 jours sur les abonnements ASSISTFLOW AI.",
    path: '/remboursement',
  })

  return (
    <div className="page-container legal-page">
      <section className="page-hero">
        <h1 className="text-3d">Politique de remboursement</h1>
        <p className="page-hero-subtitle">Satisfait ou remboursé sous 14 jours</p>
      </section>

      <GlassCard className="page-block">
        <h2>Délai de remboursement</h2>
        <p>
          Si vous n'êtes pas satisfait de votre abonnement, vous pouvez demander un remboursement intégral
          dans les 14 jours suivant votre premier paiement, sans justification.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Comment demander un remboursement</h2>
        <p>
          Écrivez-nous à {LEGAL_INFO.email} ou via la page{' '}
          <a href="/contact">Contact</a> en indiquant l'email associé à votre compte. Le remboursement est
          traité sous 5 jours ouvrés vers le moyen de paiement utilisé.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Après 14 jours</h2>
        <p>
          Passé ce délai, l'abonnement peut être résilié à tout moment pour éviter tout renouvellement,
          mais les paiements déjà effectués ne sont pas remboursables.
        </p>
      </GlassCard>

      <p className="legal-copyright">
        © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.editor} — Tous droits réservés.
      </p>
    </div>
  )
}
