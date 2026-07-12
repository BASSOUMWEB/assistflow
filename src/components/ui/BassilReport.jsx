import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

export default function BassilReport() {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    supabase
      .from('security_reports')
      .select('summary, report_date, events_count, lockouts_count')
      .order('report_date', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (active) {
          setReport(data)
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [])

  if (loading) return null

  return (
    <p className="dashboard-note">
      {report?.summary ??
        "Aucun rapport pour le moment. BASSIL enverra son premier rapport à LUNA dès que la fonction bassil-daily-report sera planifiée."}
    </p>
  )
}
