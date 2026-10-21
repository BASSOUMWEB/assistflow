import { Link, Navigate, useParams } from 'react-router-dom'
import { useLanguage } from '../../i18n/LanguageContext'
import { REAL_SKILLS, SOON_PAGES } from '../../config/navigation'
import Icon from '../../components/ui/Icon'
import ComingSoonBadge from '../../components/ui/ComingSoonBadge'

// Page générique des sections du menu qui ne sont pas (encore) des modules à part entière.
// Elle dit la vérité : soit la capacité existe déjà dans la discussion (status 'chat'), soit elle est
// en préparation (status 'soon', avec la liste d'attente existante). Aucune fonctionnalité simulée.
export default function Bientot() {
  const { slug } = useParams()
  const { lang } = useLanguage()
  const page = SOON_PAGES[slug]
  if (!page) return <Navigate to="/dashboard" replace />

  const key = lang === 'en' ? 'en' : 'fr'
  const en = key === 'en'
  const inChat = page.status === 'chat'

  return (
    <div className="ov">
      <section className="ov-panel ov-soon-page">
        <div className="ov-soon-icon">
          <Icon name={page.icon} size={30} />
        </div>
        <div className="ov-soon-body">
          <p className="ov-hero-kicker">{inChat ? (en ? 'Available in the chat' : 'Disponible dans la discussion') : en ? 'Coming soon' : 'Bientôt'}</p>
          <h2>{page.title[key]}</h2>
          <p>{page.text[key]}</p>

          {slug === 'expertises' && (
            <ul className="ov-skills">
              {REAL_SKILLS.map((skill) => (
                <li key={skill.id}>
                  <span className="ov-skill">
                    <Icon name={skill.icon} size={18} />
                    <span>{skill.label[key]}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="ov-hero-actions">
            <Link to="/luna" className="ov-btn ov-btn-primary">
              <Icon name="chat" size={18} />
              {en ? 'Open the chat' : 'Ouvrir la discussion'}
            </Link>
            {!inChat && <ComingSoonBadge feature={slug} />}
          </div>
        </div>
      </section>
    </div>
  )
}
