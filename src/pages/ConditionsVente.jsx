import GlassCard from '../components/ui/GlassCard'
import { useSEO } from '../hooks/useSEO'
import { LEGAL_INFO } from '../config/site'

export default function ConditionsVente() {
  useSEO({
    title: 'Conditions générales de vente',
    description: 'Conditions générales de vente des abonnements ASSISTFLOW AI.',
    path: '/conditions-vente',
  })

  return (
    <div className="page-container legal-page">
      <section className="page-hero">
        <h1 className="text-3d">Conditions générales de vente</h1>
      </section>

      <GlassCard className="page-block">
        <h2>Objet</h2>
        <p>
          Les présentes conditions générales de vente régissent la souscription aux abonnements Starter, Pro
          et Business d'ASSISTFLOW AI.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Prix et facturation</h2>
        <p>
          Les tarifs sont indiqués en FCFA sur la page Tarifs, toutes taxes applicables comprises.
          L'abonnement est facturé mensuellement, par reconduction automatique, jusqu'à résiliation par
          l'utilisateur.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Essai gratuit</h2>
        <p>
          Chaque nouveau compte bénéficie de 7 jours d'essai gratuit, sans carte bancaire requise.
          À l'issue de l'essai, l'accès aux fonctionnalités payantes nécessite la souscription d'un plan.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Résiliation</h2>
        <p>
          L'utilisateur peut résilier son abonnement à tout moment depuis son tableau de bord. La
          résiliation prend effet à la fin de la période de facturation en cours.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Contact</h2>
        <p>Pour toute question commerciale, contactez-nous à {LEGAL_INFO.email}.</p>
      </GlassCard>

      <p className="legal-copyright">
        © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.editor} — Tous droits réservés.
      </p>
    </div>
  )
}
