import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useLanguage } from '../../i18n/LanguageContext'

// Badge "BIENTÔT" réutilisable pour toute fonctionnalité pas encore réellement branchée
// (Gmail, réseaux sociaux...). Au clic : carte honnête + capture d'email dans vision_waitlist,
// jamais un bouton "Connecter" qui ne mène nulle part.
export default function ComingSoonBadge({ feature }) {
  const { lang } = useLanguage()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!email.trim()) return
    setStatus('sending')
    const { error } = await supabase.from('vision_waitlist').insert({ email: email.trim(), feature })
    setStatus(error ? (error.code === '23505' ? 'duplicate' : 'error') : 'sent')
  }

  return (
    <>
      <button type="button" className="coming-soon-badge" onClick={() => setOpen(true)}>
        {lang === 'en' ? 'COMING SOON' : 'BIENTÔT'}
      </button>
      {open && (
        <div className="coming-soon-overlay" onClick={() => setOpen(false)}>
          <div className="coming-soon-card" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="coming-soon-close"
              onClick={() => setOpen(false)}
              aria-label={lang === 'en' ? 'Close' : 'Fermer'}
            >
              ✕
            </button>
            <p className="coming-soon-text">
              {lang === 'en'
                ? 'This feature is coming soon! LUNA learns something new every day 💙'
                : 'Cette fonctionnalité arrive bientôt ! LUNA apprend chaque jour de nouvelles choses 💙'}
            </p>
            {status === 'sent' ? (
              <p className="coming-soon-thanks">{lang === 'en' ? "You're on the list!" : 'Vous êtes sur la liste !'}</p>
            ) : status === 'duplicate' ? (
              <p className="coming-soon-thanks">
                {lang === 'en' ? 'Already registered for this one.' : 'Déjà inscrit pour celle-ci.'}
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="coming-soon-form">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder={lang === 'en' ? 'Your email' : 'Votre email'}
                />
                <button type="submit" className="coming-soon-submit" disabled={status === 'sending'}>
                  {lang === 'en' ? 'Notify me' : 'Me prévenir'}
                </button>
              </form>
            )}
            {status === 'error' && (
              <p className="field-error">
                {lang === 'en' ? 'Something went wrong, please retry.' : 'Une erreur est survenue, réessayez.'}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  )
}
