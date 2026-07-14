import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { useLanguage } from '../../i18n/LanguageContext'

function relativeDate(dateStr, lang) {
  const date = new Date(dateStr)
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diffDays = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000)
  if (diffDays <= 0) return lang === 'en' ? 'Today' : "Aujourd'hui"
  if (diffDays === 1) return lang === 'en' ? 'Yesterday' : 'Hier'
  if (diffDays < 30) return lang === 'en' ? `${diffDays} days ago` : `Il y a ${diffDays} jours`
  return date.toLocaleDateString(lang === 'en' ? 'en-US' : 'fr-FR')
}

// Menu unique, présent sur toutes les pages internes (remplace l'ancienne barre du haut) :
// LUNA + historique + projets à gauche, les modules "Outils" en dessous. Écoute
// 'luna-chats-updated' pour rester synchronisé quand Luna.jsx crée/modifie une conversation
// ailleurs dans l'arbre, sans dépendre d'un store partagé.
export default function AppSidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { lang, t } = useLanguage()
  const profile = useAuthStore((s) => s.profile)
  const session = useAuthStore((s) => s.session)
  const signOut = useAuthStore((s) => s.signOut)

  const [open, setOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth > 768)
  const [chats, setChats] = useState([])
  const [chatId, setChatId] = useState(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState(null)
  const [renamingId, setRenamingId] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [projects, setProjects] = useState([])
  const [projectName, setProjectName] = useState('')
  const [creatingProject, setCreatingProject] = useState(false)
  const [showProjectForm, setShowProjectForm] = useState(false)
  const [projectError, setProjectError] = useState(null)
  const [unseenOpportunities, setUnseenOpportunities] = useState(0)

  const loadChats = () => {
    supabase
      .from('luna_chats')
      .select('id, title, created_at')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        // Preuve demandée : si l'historique reste vide alors que des conversations existent,
        // l'erreur exacte (RLS, réseau...) doit être visible plutôt que silencieusement avalée.
        if (error) console.error('[AppSidebar] échec chargement luna_chats :', error)
        setChats(data ?? [])
      })
  }

  const loadProjects = () => {
    supabase
      .from('luna_projects')
      .select('id, name, description')
      .order('created_at', { ascending: false })
      .then(({ data }) => setProjects(data ?? []))
  }

  // Petite pastille de notification sur "Opportunités" — nombre d'opportunités détectées par
  // LUNA pas encore consultées (source='LUNA', seen=false). Rafraîchie via un événement DOM
  // léger, même schéma que l'historique/les projets, pour rester à jour sans store partagé.
  const loadUnseenOpportunities = () => {
    supabase
      .from('luna_opportunities')
      .select('id', { count: 'exact', head: true })
      .eq('source', 'LUNA')
      .eq('seen', false)
      .then(({ count }) => setUnseenOpportunities(count ?? 0))
  }

  useEffect(() => {
    loadChats()
    loadProjects()
    loadUnseenOpportunities()
    window.addEventListener('luna-chats-updated', loadChats)
    window.addEventListener('luna-projects-updated', loadProjects)
    window.addEventListener('luna-opportunities-updated', loadUnseenOpportunities)
    return () => {
      window.removeEventListener('luna-chats-updated', loadChats)
      window.removeEventListener('luna-projects-updated', loadProjects)
      window.removeEventListener('luna-opportunities-updated', loadUnseenOpportunities)
    }
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    setChatId(location.pathname === '/luna' ? params.get('chat') : null)
  }, [location])

  const closeOnMobile = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) setOpen(false)
  }

  const startNewChat = () => {
    navigate('/luna')
    closeOnMobile()
  }

  const selectChat = (id) => {
    navigate(`/luna?chat=${id}`)
    setDeleteConfirmId(null)
    closeOnMobile()
  }

  const deleteChat = async (id) => {
    setChats((prev) => prev.filter((c) => c.id !== id))
    setDeleteConfirmId(null)
    if (chatId === id) navigate('/luna')
    await supabase.from('luna_chats').delete().eq('id', id)
  }

  const startRename = (chat) => {
    setRenamingId(chat.id)
    setRenameValue(chat.title ?? '')
  }

  const commitRename = async (id) => {
    const newTitle = renameValue.trim()
    setRenamingId(null)
    if (!newTitle) return
    const previous = chats.find((c) => c.id === id)?.title
    if (newTitle === previous) return
    setChats((prev) => prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c)))
    await supabase.from('luna_chats').update({ title: newTitle }).eq('id', id)
    window.dispatchEvent(new Event('luna-chats-updated'))
  }

  const selectProject = (id) => {
    navigate(`/luna?project=${id}`)
    closeOnMobile()
  }

  const handleCreateProject = async (event) => {
    event.preventDefault()
    setProjectError(null)
    if (!projectName.trim()) return
    // La création d'un projet ne dépend que de la session (auth.uid(), utilisé par la policy
    // RLS de luna_projects), jamais de la ligne `profiles` — celle-ci peut mettre du temps à
    // charger ou même ne jamais exister pour certains comptes, sans rapport avec le droit de
    // créer un projet. C'était la cause exacte de "Profil pas encore chargé, réessayez".
    if (!session?.user?.id) {
      setProjectError(lang === 'en' ? 'Not signed in, try again.' : 'Non connecté, réessayez.')
      return
    }
    setCreatingProject(true)
    const { error } = await supabase
      .from('luna_projects')
      .insert({ user_id: session.user.id, name: projectName.trim() })
    setCreatingProject(false)
    if (error) {
      console.error('[AppSidebar] création projet échouée :', error)
      setProjectError(lang === 'en' ? 'Could not create the project. Try again.' : 'Échec de la création du projet. Réessayez.')
      return
    }
    setProjectName('')
    setShowProjectForm(false)
    loadProjects()
    window.dispatchEvent(new Event('luna-projects-updated'))
  }

  const deleteProject = async (id) => {
    setProjects((prev) => prev.filter((p) => p.id !== id))
    await supabase.from('luna_projects').delete().eq('id', id)
    window.dispatchEvent(new Event('luna-projects-updated'))
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/connexion')
  }

  const TOOLS = [
    { to: '/dashboard/emails', icon: '📧', label: t('dashboard_emails') },
    { to: '/dashboard/commentaires', icon: '💬', label: t('dashboard_comments') },
    { to: '/dashboard/rendez-vous', icon: '📅', label: t('dashboard_appointments') },
    { to: '/dashboard/taches', icon: '✅', label: t('dashboard_tasks') },
    { to: '/dashboard/notes', icon: '📝', label: t('dashboard_notes') },
    { to: '/dashboard/opportunites', icon: '💼', label: t('dashboard_opportunities') },
  ]

  return (
    <>
      <button
        type="button"
        className="app-sidebar-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-label={lang === 'en' ? 'Menu' : 'Menu'}
      >
        ☰
      </button>

      {/* Zone sombre cliquable derrière le menu sur mobile : le fermer en touchant en dehors,
          comme n'importe quel menu latéral standard. Invisible et inactive sur grand écran
          (voir CSS), où le menu reste ouvert en permanence à côté du contenu. */}
      {open && <button type="button" className="app-sidebar-overlay" aria-label="Fermer le menu" onClick={() => setOpen(false)} />}

      <aside className={`app-sidebar ${open ? 'open' : 'closed'}`}>
        <button
          type="button"
          className="app-sidebar-close"
          onClick={() => setOpen(false)}
          aria-label={lang === 'en' ? 'Close menu' : 'Fermer le menu'}
        >
          ✕
        </button>

        <NavLink to="/luna" className="app-sidebar-logo" onClick={closeOnMobile}>
          <img src="/logo.png" alt="ASSISTFLOW AI" />
        </NavLink>

        <NavLink to="/luna" end className="app-sidebar-luna-link" onClick={closeOnMobile}>
          ✦ {lang === 'en' ? 'Talk to LUNA' : 'Parler à LUNA'}
        </NavLink>

        <button type="button" className="luna-new-chat" onClick={startNewChat}>
          + {lang === 'en' ? 'New conversation' : 'Nouvelle conversation'}
        </button>

        <div className="app-sidebar-scroll">
          <div className="luna-chat-list">
            {chats.map((chat) => (
              <div key={chat.id} className={`luna-chat-item${chat.id === chatId ? ' active' : ''}`}>
                {renamingId === chat.id ? (
                  <input
                    className="luna-chat-item-rename-input"
                    value={renameValue}
                    autoFocus
                    onChange={(e) => setRenameValue(e.target.value)}
                    onBlur={() => commitRename(chat.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur()
                      if (e.key === 'Escape') setRenamingId(null)
                    }}
                  />
                ) : (
                  <button type="button" className="luna-chat-item-select" onClick={() => selectChat(chat.id)}>
                    <span className="luna-chat-item-title">{chat.title}</span>
                    <span className="luna-chat-item-date">{relativeDate(chat.created_at, lang)}</span>
                  </button>
                )}
                {deleteConfirmId === chat.id ? (
                  <span className="luna-chat-item-confirm">
                    <button type="button" onClick={() => deleteChat(chat.id)} aria-label="Confirmer">
                      ✓
                    </button>
                    <button type="button" onClick={() => setDeleteConfirmId(null)} aria-label="Annuler">
                      ✕
                    </button>
                  </span>
                ) : renamingId !== chat.id ? (
                  <span className="luna-chat-item-actions">
                    <button
                      type="button"
                      className="luna-chat-item-rename"
                      onClick={() => startRename(chat)}
                      aria-label={lang === 'en' ? 'Rename' : 'Renommer'}
                      title={lang === 'en' ? 'Rename' : 'Renommer'}
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      className="luna-chat-item-delete"
                      onClick={() => setDeleteConfirmId(chat.id)}
                      aria-label={lang === 'en' ? 'Delete' : 'Supprimer'}
                      title={lang === 'en' ? 'Delete' : 'Supprimer'}
                    >
                      🗑️
                    </button>
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          <div className="app-sidebar-section">
            <div className="app-sidebar-section-header">
              <span>📁 {lang === 'en' ? 'Projects' : 'Projets'}</span>
              <button
                type="button"
                className="app-sidebar-add"
                onClick={() => setShowProjectForm((v) => !v)}
                aria-label={lang === 'en' ? 'New project' : 'Nouveau projet'}
                title={lang === 'en' ? 'New project' : 'Nouveau projet'}
              >
                +
              </button>
            </div>
            {showProjectForm && (
              <form className="app-sidebar-project-form" onSubmit={handleCreateProject}>
                <input
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder={lang === 'en' ? 'Project name' : 'Nom du projet'}
                  autoFocus
                />
                <button type="submit" disabled={creatingProject}>
                  {creatingProject ? '…' : 'OK'}
                </button>
              </form>
            )}
            {projectError && <p className="field-error">{projectError}</p>}
            <div className="luna-chat-list">
              {projects.map((project) => (
                <div key={project.id} className="luna-chat-item">
                  <button type="button" className="luna-chat-item-select" onClick={() => selectProject(project.id)}>
                    <span className="luna-chat-item-title">{project.name}</span>
                  </button>
                  <button
                    type="button"
                    className="luna-chat-item-delete"
                    onClick={() => deleteProject(project.id)}
                    aria-label={lang === 'en' ? 'Delete' : 'Supprimer'}
                    title={lang === 'en' ? 'Delete' : 'Supprimer'}
                  >
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="app-sidebar-section">
            <div className="app-sidebar-section-header">
              <span>{lang === 'en' ? 'Tools' : 'Outils'}</span>
            </div>
            <nav className="app-sidebar-tools">
              {TOOLS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => (isActive ? 'active' : '')}
                  onClick={closeOnMobile}
                >
                  {item.icon} {item.label}
                  {item.to === '/dashboard/opportunites' && unseenOpportunities > 0 && (
                    <span className="app-sidebar-badge">{unseenOpportunities}</span>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>

        <div className="app-sidebar-footer">
          <div className="app-sidebar-footer-row">
            <NavLink
              to="/dashboard/parametres"
              className={({ isActive }) => (isActive ? 'active' : '')}
              onClick={closeOnMobile}
            >
              ⚙️ {t('dashboard_settings')}
            </NavLink>
            <span className={`plan-badge plan-${profile?.plan ?? 'free'}`}>{(profile?.plan ?? 'free').toUpperCase()}</span>
          </div>
          <button type="button" className="app-sidebar-signout" onClick={handleSignOut}>
            {lang === 'en' ? 'Sign out' : 'Déconnexion'}
          </button>
        </div>
      </aside>
    </>
  )
}
