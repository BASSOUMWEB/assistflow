import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

const PLAN_LABELS = { free: 'Gratuit', starter: 'Starter', pro: 'Pro', business: 'Business' }

// Version sobre, sans barres : une simple liste, à sa place naturelle dans Paramètres plutôt
// qu'en évidence sur le tableau de bord.
export default function UsageWidget() {
  const [usage, setUsage] = useState(null)

  useEffect(() => {
    let active = true
    supabase.rpc('get_usage_today').then(({ data }) => {
      if (active && data?.[0]) setUsage(data[0])
    })
    return () => {
      active = false
    }
  }, [])

  if (!usage) return null

  return (
    <div className="usage-summary">
      <div className="usage-summary-row">
        <span>Plan actuel</span>
        <span className={`plan-badge plan-${usage.plan}`}>{PLAN_LABELS[usage.plan] ?? usage.plan}</span>
      </div>
      <div className="usage-summary-row">
        <span>Messages aujourd'hui</span>
        <span>
          {usage.messages_limit == null ? `${usage.messages_count} · illimité` : `${usage.messages_count} / ${usage.messages_limit}`}
        </span>
      </div>
      {usage.plan === 'free' && (
        <Link to="/tarifs" className="usage-upgrade-link">
          Passer en Pro →
        </Link>
      )}
    </div>
  )
}
