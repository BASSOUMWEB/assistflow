import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { useLanguage } from '../../i18n/LanguageContext'
import { WHATSAPP_NUMBER, WHATSAPP_DEFAULT_MESSAGE, TELEGRAM_BOT_URL } from '../../config/site'
import { NAV_GROUPS, EXTRA_ITEMS } from '../../config/navigation'
import Icon from '../ui/Icon'

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="16" cy="16" r="16" fill="#25D366" />
      <path
        fill="#fff"
        d="M23.47 8.52A10.4 10.4 0 0 0 16.02 5.3c-5.74 0-10.4 4.66-10.4 10.4 0 1.83.48 3.62 1.4 5.2L5.3 26.7l6-1.57a10.37 10.37 0 0 0 4.97 1.27h.01c5.74 0 10.4-4.66 10.4-10.4a10.35 10.35 0 0 0-3.21-7.48Zm-7.45 16-.01.01a8.63 8.63 0 0 1-4.4-1.2l-.32-.19-3.56.93.95-3.47-.21-.36a8.62 8.62 0 0 1-1.32-4.58c0-4.77 3.88-8.65 8.66-8.65a8.6 8.6 0 0 1 6.12 2.54 8.6 8.6 0 0 1 2.53 6.12c0 4.77-3.88 8.65-8.44 8.85Zm4.75-6.48c-.26-.13-1.54-.76-1.78-.85-.24-.09-.41-.13-.59.13-.17.26-.67.85-.82 1.02-.15.17-.3.19-.56.06-.26-.13-1.09-.4-2.08-1.29-.77-.68-1.29-1.53-1.44-1.79-.15-.26-.02-.4.11-.53.12-.12.26-.3.39-.45.13-.15.17-.26.26-.43.09-.17.04-.32-.02-.45-.06-.13-.59-1.42-.81-1.94-.21-.51-.43-.44-.59-.45h-.5c-.17 0-.45.06-.68.32-.24.26-.89.87-.89 2.12 0 1.25.91 2.46 1.04 2.63.13.17 1.79 2.74 4.35 3.84.61.26 1.08.42 1.45.53.61.19 1.16.17 1.6.1.49-.07 1.54-.63 1.75-1.24.22-.61.22-1.13.15-1.24-.06-.11-.24-.17-.5-.3Z"
      />
    </svg>
  )
}

function TelegramIcon() {
  return (
    <svg viewBox="0 0 32 32" width="18" height="18" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="16" cy="16" r="16" fill="#26A5E4" />
      <path
        fill="#fff"
        d="m22.9 9.9-2.87 13.53c-.22.97-.79 1.2-1.6.75l-4.42-3.26-2.13 2.05c-.24.24-.43.43-.88.43l.32-4.48 8.15-7.37c.35-.32-.08-.49-.55-.18l-10.08 6.35-4.34-1.36c-.94-.29-.96-.94.2-1.4l16.96-6.54c.79-.29 1.48.19 1.24 1.48Z"
      />
    </svg>
  )
}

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
  const { lang } = useLanguage()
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

  const pick = (text) => text[lang === 'en' ? 'en' : 'fr']

  // Numéro à configurer dans src/config/site.js (WHATSAPP_NUMBER) — le bouton reste visible
  // mais pointe vers /contact tant qu'il n'est pas renseigné, plutôt que vers un faux numéro.
  const whatsappHref = WHATSAPP_NUMBER
    ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_DEFAULT_MESSAGE)}`
    : '/contact'

  const renderNavItem = (item) => (
    <NavLink
      key={item.id}
      to={item.to}
      end={item.end}
      className={({ isActive }) => `app-nav-item${isActive ? ' active' : ''}`}
      onClick={closeOnMobile}
    >
      <Icon name={item.icon} />
      <span className="app-nav-label">{pick(item.label)}</span>
      {item.status === 'soon' && <span className="app-nav-tag">{lang === 'en' ? 'Soon' : 'Bientôt'}</span>}
      {item.id === 'opportunities' && unseenOpportunities > 0 && (
        <span className="app-sidebar-badge">{unseenOpportunities}</span>
      )}
    </NavLink>
  )

  const firstName = profile?.first_name || session?.user?.email?.split('@')[0] || 'LUNA'

  return (
    <>
      <button
        type="button"
        className="app-sidebar-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-label={lang === 'en' ? 'Menu' : 'Menu'}
        aria-expanded={open}
      >
        <Icon name="menu" size={20} />
      </button>

      {/* Zone sombre cliquable derrière le menu sur mobile : le fermer en touchant en dehors,
          comme n'importe quel menu latéral standard. Invisible et inactive sur grand écran
          (voir CSS), où le menu reste ouvert en permanence à côté du contenu. */}
      {open && <button type="button" className="app-sidebar-overlay" aria-label="Fermer le menu" onClick={() => setOpen(false)} />}

      <aside className={`app-sidebar ${open ? 'open' : 'closed'}`} aria-label={lang === 'en' ? 'Main navigation' : 'Navigation principale'}>
        <div className="app-sidebar-head">
          <NavLink to="/dashboard" className="app-sidebar-logo" onClick={closeOnMobile}>
            <img src="/logo.png" alt="ASSISTFLOW AI" />
          </NavLink>
          <button
            type="button"
            className="app-sidebar-close"
            onClick={() => setOpen(false)}
            aria-label={lang === 'en' ? 'Close menu' : 'Fermer le menu'}
          >
            ✕
          </button>
        </div>

        <div className="app-sidebar-scroll">
          <nav className="app-nav" aria-label={lang === 'en' ? 'Sections' : 'Sections'}>
            {NAV_GROUPS.map((group) => (
              <div key={group.id} className="app-nav-group">
                <p className="app-nav-group-label">{pick(group.label)}</p>
                {group.items.map(renderNavItem)}
              </div>
            ))}
            <div className="app-nav-group">
              <p className="app-nav-group-label">{lang === 'en' ? 'More' : 'Plus'}</p>
              {EXTRA_ITEMS.map(renderNavItem)}
            </div>
          </nav>

          <div className="app-sidebar-section">
            <div className="app-sidebar-section-header">
              <span>{lang === 'en' ? 'Recent conversations' : 'Conversations récentes'}</span>
              <button
                type="button"
                className="app-sidebar-add"
                onClick={startNewChat}
                aria-label={lang === 'en' ? 'New conversation' : 'Nouvelle conversation'}
                title={lang === 'en' ? 'New conversation' : 'Nouvelle conversation'}
              >
                +
              </button>
            </div>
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
              {chats.length === 0 && (
                <p className="app-sidebar-empty">{lang === 'en' ? 'No conversation yet.' : 'Aucune conversation pour le moment.'}</p>
              )}
            </div>
          </div>

          <div className="app-sidebar-section">
            <div className="app-sidebar-section-header">
              <span>{lang === 'en' ? 'My projects' : 'Mes projets'}</span>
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
              {projects.length === 0 && (
                <p className="app-sidebar-empty">{lang === 'en' ? 'No project yet.' : 'Aucun projet pour le moment.'}</p>
              )}
            </div>
          </div>

          <div className="app-sidebar-section">
            <div className="app-sidebar-section-header">
              <span>{lang === 'en' ? 'Contact LUNA' : 'Joindre LUNA'}</span>
            </div>
            <nav className="app-sidebar-tools">
              <a
                href={whatsappHref}
                target={WHATSAPP_NUMBER ? '_blank' : undefined}
                rel={WHATSAPP_NUMBER ? 'noreferrer' : undefined}
                onClick={closeOnMobile}
                className="app-sidebar-social-link"
                title={!WHATSAPP_NUMBER ? (lang === 'en' ? 'Not configured yet — using the contact page' : "Pas encore configuré — utilise la page contact") : undefined}
              >
                <WhatsAppIcon /> {lang === 'en' ? 'Contact on WhatsApp' : 'Contacter sur WhatsApp'}
              </a>
              <a
                href={TELEGRAM_BOT_URL}
                target="_blank"
                rel="noreferrer"
                onClick={closeOnMobile}
                className="app-sidebar-social-link"
              >
                <TelegramIcon /> {lang === 'en' ? 'Talk to LUNA on Telegram' : 'Parler à LUNA sur Telegram'}
              </a>
            </nav>
          </div>
        </div>

        <div className="app-sidebar-footer">
          <div className="app-sidebar-user">
            <span className="app-sidebar-user-initial" aria-hidden="true">
              {firstName.slice(0, 1).toUpperCase()}
            </span>
            <span className="app-sidebar-user-name">{firstName}</span>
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
