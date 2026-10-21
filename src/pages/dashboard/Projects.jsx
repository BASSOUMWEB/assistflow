import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { useLanguage } from '../../i18n/LanguageContext'
import Icon from '../../components/ui/Icon'

// Liste des projets (table luna_projects, déjà utilisée par la barre latérale et la discussion).
// Ouvrir un projet = ouvrir la discussion en mode projet (/luna?project=…). Créer = même insertion
// que la barre latérale ; l'événement 'luna-projects-updated' la rafraîchit.
export default function Projects() {
  const { lang } = useLanguage()
  const session = useAuthStore((s) => s.session)
  const en = lang === 'en'
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('luna_projects')
      .select('id, name, description, created_at')
      .order('created_at', { ascending: false })
    if (loadError) {
      console.error('[Projects] chargement impossible :', loadError)
      setError(en ? 'Projects could not be loaded.' : 'Les projets ne peuvent pas être chargés.')
    }
    setProjects(data ?? [])
    setLoading(false)
  }, [en])

  useEffect(() => {
    load()
    window.addEventListener('luna-projects-updated', load)
    return () => window.removeEventListener('luna-projects-updated', load)
  }, [load])

  const create = async (event) => {
    event.preventDefault()
    if (!name.trim() || !session?.user?.id) return
    setSaving(true)
    setError(null)
    const { error: insertError } = await supabase.from('luna_projects').insert({ user_id: session.user.id, name: name.trim() })
    setSaving(false)
    if (insertError) {
      console.error('[Projects] création échouée :', insertError)
      setError(en ? 'Could not create the project. Try again.' : 'Échec de la création du projet. Réessaie.')
      return
    }
    setName('')
    load()
    window.dispatchEvent(new Event('luna-projects-updated'))
  }

  return (
    <div className="ov">
      <section className="ov-panel">
        <header className="ov-panel-head">
          <h2>
            <Icon name="folder" size={18} />
            {en ? 'My projects' : 'Mes projets'}
          </h2>
        </header>
        <form className="ov-form" onSubmit={create}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={en ? 'New project name' : 'Nom du nouveau projet'} aria-label={en ? 'Project name' : 'Nom du projet'} />
          <button type="submit" className="ov-btn ov-btn-primary" disabled={saving || !name.trim()}>
            <Icon name="plus" size={16} />
            {saving ? '…' : en ? 'Create' : 'Créer'}
          </button>
        </form>
        {error && (
          <p className="ov-error" role="alert">
            {error}
          </p>
        )}
        {loading ? (
          <p className="ov-empty">…</p>
        ) : projects.length ? (
          <ul className="ov-cards">
            {projects.map((project) => (
              <li key={project.id} className="ov-card">
                <h3>{project.name}</h3>
                {project.description && <p>{project.description}</p>}
                <p className="ov-list-sub">{new Date(project.created_at).toLocaleDateString(en ? 'en-US' : 'fr-FR')}</p>
                <Link to={`/luna?project=${project.id}`} className="ov-btn ov-btn-ghost">
                  {en ? 'Open in the chat' : 'Ouvrir dans la discussion'}
                  <Icon name="arrow" size={14} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ov-empty">{en ? 'No project yet. Create your first one above.' : 'Aucun projet pour le moment. Crée le premier ci-dessus.'}</p>
        )}
      </section>
    </div>
  )
}
