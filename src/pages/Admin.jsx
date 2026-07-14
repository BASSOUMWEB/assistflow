import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import GlassCard from '../components/ui/GlassCard'
import MagneticButton from '../components/ui/MagneticButton'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'
import { ADMIN_EMAILS } from '../config/site'

export default function Admin() {
  const navigate = useNavigate()
  const session = useAuthStore((s) => s.session)
  const loading = useAuthStore((s) => s.loading)
  const [users, setUsers] = useState(null)
  const [stats, setStats] = useState(null)
  const [error, setError] = useState(null)
  const [lessons, setLessons] = useState(null)

  const loadLessons = () => {
    supabase.rpc('admin_list_lessons').then(({ data }) => setLessons(data ?? []))
  }

  useEffect(() => {
    if (loading) return
    if (!session || !ADMIN_EMAILS.includes(session.user?.email)) {
      navigate('/')
      return
    }
    // La redirection ci-dessus est juste du confort d'UX : la vraie protection est côté
    // base (is_admin() vérifie auth.email() côté serveur), ces appels échoueraient de
    // toute façon pour un autre compte, même en contournant cette page.
    Promise.all([supabase.rpc('admin_list_users'), supabase.rpc('admin_site_stats')]).then(
      ([usersRes, statsRes]) => {
        if (usersRes.error || statsRes.error) {
          setError(usersRes.error?.message ?? statsRes.error?.message)
          return
        }
        setUsers(usersRes.data ?? [])
        setStats(statsRes.data?.[0] ?? null)
      }
    )
    loadLessons()
  }, [loading, session, navigate])

  const reviewLesson = async (id, status) => {
    setLessons((prev) => prev.map((l) => (l.id === id ? { ...l, statut: status } : l)))
    await supabase.rpc('admin_review_lesson', { p_id: id, p_status: status })
  }

  if (!session || !ADMIN_EMAILS.includes(session.user?.email)) return null

  return (
    <div className="page-container admin-page">
      <section className="page-hero">
        <h1 className="text-3d">Administration</h1>
        <p className="page-hero-subtitle">ASSISTFLOW AI — accès restreint</p>
      </section>

      {error && <p className="auth-error">{error}</p>}

      {stats && (
        <div className="admin-stats-grid">
          <GlassCard className="dashboard-tile">
            <h3>Utilisateurs</h3>
            <p className="admin-stat-number">{stats.total_users}</p>
          </GlassCard>
          <GlassCard className="dashboard-tile">
            <h3>Conversations LUNA</h3>
            <p className="admin-stat-number">{stats.total_conversations}</p>
          </GlassCard>
          <GlassCard className="dashboard-tile">
            <h3>Tâches créées</h3>
            <p className="admin-stat-number">{stats.total_tasks}</p>
          </GlassCard>
          <GlassCard className="dashboard-tile">
            <h3>Opportunités</h3>
            <p className="admin-stat-number">{stats.total_opportunities}</p>
          </GlassCard>
          <GlassCard className="dashboard-tile">
            <h3>Newsletter</h3>
            <p className="admin-stat-number">{stats.newsletter_subscribers}</p>
          </GlassCard>
        </div>
      )}

      <GlassCard className="page-block">
        <h2>Utilisateurs inscrits</h2>
        {!users ? (
          <p>Chargement…</p>
        ) : (
          <ul className="item-list">
            {users.map((user) => (
              <li key={user.id}>
                <span>
                  <strong>{user.first_name}</strong> · {user.email} · {user.mode}
                  {user.trial_ends_at && new Date(user.trial_ends_at) > new Date()
                    ? ` · essai jusqu'au ${new Date(user.trial_ends_at).toLocaleDateString('fr-FR')}`
                    : ''}
                </span>
                <span>{new Date(user.created_at).toLocaleDateString('fr-FR')}</span>
              </li>
            ))}
          </ul>
        )}
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Corrections proposées par les utilisateurs</h2>
        <p className="page-hero-subtitle" style={{ textAlign: 'left' }}>
          Faits généraux corrigés par des utilisateurs — validez uniquement ceux qui sont réellement vrais et
          100% généraux (aucune info personnelle) avant qu'ils ne profitent à tout le monde.
        </p>
        {!lessons ? (
          <p>Chargement…</p>
        ) : lessons.filter((l) => l.statut === 'en_attente').length === 0 ? (
          <p className="dashboard-note">Aucune correction en attente.</p>
        ) : (
          <ul className="item-list">
            {lessons
              .filter((l) => l.statut === 'en_attente')
              .map((lesson) => (
                <li key={lesson.id}>
                  <span>
                    {lesson.contexte && <strong>{lesson.contexte} · </strong>}
                    {lesson.correction_text}
                  </span>
                  <span className="danger-confirm-actions">
                    <MagneticButton className="btn-primary" onClick={() => reviewLesson(lesson.id, 'validee')}>
                      Valider
                    </MagneticButton>
                    <button type="button" onClick={() => reviewLesson(lesson.id, 'rejetee')}>
                      Rejeter
                    </button>
                  </span>
                </li>
              ))}
          </ul>
        )}
      </GlassCard>
    </div>
  )
}
