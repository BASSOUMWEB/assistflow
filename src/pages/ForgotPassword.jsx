import { useState } from 'react'
import { Link } from 'react-router-dom'
import GlassCard from '../components/ui/GlassCard'
import MagneticButton from '../components/ui/MagneticButton'
import LegalFooter from '../components/layout/LegalFooter'
import { supabase } from '../lib/supabase'
import { validateEmail } from '../utils/validation'
import LunaAvatar from '../components/ui/LunaAvatar'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState(null)
  const [status, setStatus] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    const emailError = validateEmail(email)
    if (emailError) {
      setFieldError(emailError)
      return
    }
    setFieldError(null)
    setStatus('sending')
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reinitialiser-mot-de-passe`,
    })
    // On affiche toujours ce message, que l'email existe ou non : ne jamais révéler si un
    // compte existe pour une adresse donnée (fuite d'information classique à éviter).
    setStatus('sent')
  }

  return (
    <div className="auth-page">
      <LunaAvatar alt="LUNA" className="auth-mini-luna" />
      <GlassCard className="auth-card">
        <h2 className="text-3d">Mot de passe oublié</h2>
        {status === 'sent' ? (
          <p className="security-alert warning">
            Si un compte existe pour cet email, un lien de réinitialisation vient d'être envoyé. Vérifiez votre
            boîte de réception.
          </p>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              {fieldError && <span className="field-error">{fieldError}</span>}
            </label>
            <MagneticButton type="submit" className="btn-primary" disabled={status === 'sending'}>
              {status === 'sending' ? 'Envoi…' : 'ENVOYER LE LIEN'}
            </MagneticButton>
          </form>
        )}
        <p className="auth-switch">
          <Link to="/connexion">← Retour à la connexion</Link>
        </p>
      </GlassCard>
      <LegalFooter />
    </div>
  )
}
