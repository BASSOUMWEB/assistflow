import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { useLanguage } from '../../i18n/LanguageContext'
import { dashboardGreeting } from '../../utils/greeting'
import { REAL_SKILLS } from '../../config/navigation'
import LunaAvatar from '../../components/ui/LunaAvatar'
import Icon from '../../components/ui/Icon'
import ComingSoonBadge from '../../components/ui/ComingSoonBadge'

// Accueil de l'application : panneaux construits UNIQUEMENT à partir des vraies données du compte
// (projets, tâches, rendez-vous, opportunités). Un panneau sans donnée affiche un état vide honnête,
// jamais un exemple inventé.
function usePanelData() {
  const userId = useAuthStore((s) => s.session?.user?.id)
  const [state, setState] = useState({ loading: true, error: false, projects: [], tasks: [], tasksTotal: 0, appointments: [], opportunities: 0 })

  useEffect(() => {
    if (!userId) return undefined
    let active = true
    const nowIso = new Date().toISOString()
    Promise.all([
      supabase.from('luna_projects').select('id, name, description, created_at').order('created_at', { ascending: false }).limit(4),
      supabase
        .from('luna_tasks')
        .select('id, title, priority, due_date', { count: 'exact' })
        .neq('status', 'terminee')
        .order('created_at', { ascending: false })
        .limit(5),
      supabase
        .from('appointments')
        .select('id, title, starts_at, location, status')
        .gte('starts_at', nowIso)
        .neq('status', 'annule')
        .order('starts_at', { ascending: true })
        .limit(5),
      supabase.from('luna_opportunities').select('id', { count: 'exact', head: true }).eq('source', 'LUNA').eq('seen', false),
    ])
      .then(([projects, tasks, appointments, opportunities]) => {
        if (!active) return
        const failed = [projects, tasks, appointments, opportunities].some((r) => r.error)
        if (failed) console.error('[Overview] au moins une requête a échoué :', [projects, tasks, appointments, opportunities].map((r) => r.error?.message))
        setState({
          loading: false,
          error: failed,
          projects: projects.data ?? [],
          tasks: tasks.data ?? [],
          tasksTotal: tasks.count ?? tasks.data?.length ?? 0,
          appointments: appointments.data ?? [],
          opportunities: opportunities.count ?? 0,
        })
      })
      .catch((error) => {
        console.error('[Overview] chargement impossible :', error)
        if (active) setState((s) => ({ ...s, loading: false, error: true }))
      })
    return () => {
      active = false
    }
  }, [userId])

  return state
}

function Panel({ title, icon, to, linkLabel, children, className = '' }) {
  return (
    <section className={`ov-panel ${className}`}>
      <header className="ov-panel-head">
        <h2>
          <Icon name={icon} size={18} />
          {title}
        </h2>
        {to && (
          <Link to={to} className="ov-panel-link">
            {linkLabel}
            <Icon name="arrow" size={14} />
          </Link>
        )}
      </header>
      {children}
    </section>
  )
}

export default function Overview() {
  const { lang } = useLanguage()
  const profile = useAuthStore((s) => s.profile)
  const { loading, error, projects, tasks, tasksTotal, appointments, opportunities } = usePanelData()
  const en = lang === 'en'
  const locale = en ? 'en-US' : 'fr-FR'
  const empty = (text) => <p className="ov-empty">{text}</p>

  return (
    <div className="ov">
      <section className="ov-hero">
        <div className="ov-hero-avatar">
          <LunaAvatar className="ov-hero-avatar-img" />
        </div>
        <div className="ov-hero-body">
          <p className="ov-hero-kicker">{en ? 'Your assistant' : 'Ton assistante'}</p>
          <h2 className="ov-hero-title">
            {en
              ? `${profile?.first_name ? `Hello ${profile.first_name}` : 'Hello'}, what is the plan today?`
              : dashboardGreeting(profile?.first_name)}
          </h2>
          <p className="ov-hero-text">
            {en
              ? 'Talk to LUNA by voice or text, and she organises your projects, tasks and appointments.'
              : 'Parle à LUNA à la voix ou au clavier : elle organise tes projets, tes tâches et tes rendez-vous.'}
          </p>
          <div className="ov-hero-actions">
            <Link to="/luna" className="ov-btn ov-btn-primary">
              <Icon name="chat" size={18} />
              {en ? 'Talk to LUNA' : 'Parler à LUNA'}
            </Link>
            <Link to="/dashboard/taches" className="ov-btn ov-btn-ghost">
              {en ? 'My tasks' : 'Mes tâches'}
            </Link>
          </div>
        </div>
        <dl className="ov-stats">
          <div>
            <dt>{en ? 'Open tasks' : 'Tâches à faire'}</dt>
            <dd>{loading ? '…' : tasksTotal}</dd>
          </div>
          <div>
            <dt>{en ? 'Upcoming appointments' : 'Rendez-vous à venir'}</dt>
            <dd>{loading ? '…' : appointments.length}</dd>
          </div>
          <div>
            <dt>{en ? 'New opportunities' : 'Nouvelles opportunités'}</dt>
            <dd>{loading ? '…' : opportunities}</dd>
          </div>
        </dl>
      </section>

      {error && (
        <p className="ov-error" role="alert">
          {en ? 'Some information could not be loaded. Try refreshing the page.' : "Certaines informations n'ont pas pu être chargées. Essaie d'actualiser la page."}
        </p>
      )}

      <div className="ov-grid">
        <Panel title={en ? 'Projects' : 'Projets'} icon="folder" to="/dashboard/projets" linkLabel={en ? 'See all' : 'Voir tout'}>
          {loading ? (
            <p className="ov-empty">…</p>
          ) : projects.length ? (
            <ul className="ov-list">
              {projects.map((project) => (
                <li key={project.id}>
                  <Link to={`/luna?project=${project.id}`}>
                    <span className="ov-list-title">{project.name}</span>
                    {project.description && <span className="ov-list-sub">{project.description}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            empty(en ? 'No project yet. Create one from the Projects page.' : 'Aucun projet pour le moment. Crée-en un depuis la page Projets.')
          )}
        </Panel>

        <Panel title={en ? 'Tasks' : 'Tâches'} icon="tasks" to="/dashboard/taches" linkLabel={en ? 'See all' : 'Voir tout'}>
          {loading ? (
            <p className="ov-empty">…</p>
          ) : tasks.length ? (
            <ul className="ov-list">
              {tasks.map((task) => (
                <li key={task.id}>
                  <Link to="/dashboard/taches">
                    <span className="ov-list-title">{task.title}</span>
                    <span className="ov-list-sub">
                      {task.priority === 'haute' && <span className="ov-pill ov-pill-hot">{en ? 'High priority' : 'Prioritaire'}</span>}
                      {task.due_date && new Date(task.due_date).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            empty(en ? 'Nothing to do. Enjoy!' : 'Rien à faire pour le moment.')
          )}
        </Panel>

        <Panel title={en ? 'Calendar' : 'Calendrier'} icon="calendar" to="/dashboard/rendez-vous" linkLabel={en ? 'See all' : 'Voir tout'}>
          {loading ? (
            <p className="ov-empty">…</p>
          ) : appointments.length ? (
            <ul className="ov-list">
              {appointments.map((appointment) => (
                <li key={appointment.id}>
                  <Link to="/dashboard/rendez-vous">
                    <span className="ov-list-title">{appointment.title}</span>
                    <span className="ov-list-sub">
                      {new Date(appointment.starts_at).toLocaleString(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      {appointment.location ? ` · ${appointment.location}` : ''}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            empty(en ? 'No upcoming appointment.' : 'Aucun rendez-vous à venir.')
          )}
        </Panel>

        <Panel title={en ? 'Recent files' : 'Fichiers récents'} icon="file">
          <p className="ov-empty">
            {en
              ? 'File storage is not available yet. You can already attach an image or a PDF in the chat.'
              : "Le stockage de fichiers n'est pas encore disponible. Tu peux déjà joindre une image ou un PDF dans la discussion."}
          </p>
          <div className="ov-soon">
            <ComingSoonBadge feature="documents" />
          </div>
        </Panel>

        <Panel title={en ? 'What LUNA can do' : 'Compétences de LUNA'} icon="spark" to="/dashboard/bientot/expertises" linkLabel={en ? 'Details' : 'Détails'} className="ov-panel-wide">
          <ul className="ov-skills">
            {REAL_SKILLS.map((skill) => {
              const content = (
                <>
                  <Icon name={skill.icon} size={18} />
                  <span>{skill.label[en ? 'en' : 'fr']}</span>
                </>
              )
              return (
                <li key={skill.id}>
                  {skill.to ? (
                    <Link to={skill.to} className="ov-skill">
                      {content}
                    </Link>
                  ) : (
                    <span className="ov-skill">{content}</span>
                  )}
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>
    </div>
  )
}
