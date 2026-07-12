import GlassCard from '../../components/ui/GlassCard'
import ComingSoonBadge from '../../components/ui/ComingSoonBadge'
import BackToLuna from '../../components/ui/BackToLuna'

export default function Emails() {
  return (
    <GlassCard className="dashboard-panel">
      <div className="dashboard-panel-header">
        <div className="dashboard-panel-title">
          <BackToLuna />
          <h2>Emails</h2>
        </div>
        <ComingSoonBadge feature="gmail" />
      </div>
      <p>LUNA pourra bientôt lire, trier et répondre à vos emails automatiquement.</p>
      <p className="dashboard-note">
        Cette fonctionnalité nécessite une connexion Gmail sécurisée, en préparation.
      </p>
    </GlassCard>
  )
}
