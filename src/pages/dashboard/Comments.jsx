import GlassCard from '../../components/ui/GlassCard'
import ComingSoonBadge from '../../components/ui/ComingSoonBadge'
import BackToLuna from '../../components/ui/BackToLuna'

export default function Comments() {
  return (
    <GlassCard className="dashboard-panel">
      <div className="dashboard-panel-header">
        <div className="dashboard-panel-title">
          <BackToLuna />
          <h2>Commentaires</h2>
        </div>
        <ComingSoonBadge feature="social" />
      </div>
      <p>Gérez vos commentaires TikTok, Instagram et X directement avec LUNA.</p>
    </GlassCard>
  )
}
