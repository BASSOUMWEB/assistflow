import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import GlassCard from '../components/ui/GlassCard'
import MagneticButton from '../components/ui/MagneticButton'
import LegalFooter from '../components/layout/LegalFooter'
import { supabase } from '../lib/supabase'
import { validatePassword } from '../utils/validation'
import LunaAvatar from '../components/ui/LunaAvatar'

export default function ResetPassword() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [fieldError, setFieldError] = useState(null)
  const [status, setStatus] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    const passwordError = validatePassword(password)
    if (passwordError) {
      setFieldError(passwordError)
      return
    }
    setFieldError(null)
    setStatus('saving')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setStatus('error')
      return
    }
    setStatus('done')
    setTimeout(() => navigate('/dashboard'), 1500)
  }

  return (
    <div className="auth-page">
      <LunaAvatar alt="LUNA" className="auth-mini-luna" />
      <GlassCard className="auth-card">
        <h2 className="text-3d">Nouveau mot de passe</h2>
        {status === 'done' ? (
          <p className="security-alert warning">Mot de passe mis à jour, redirection…</p>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <label>
              Nouveau mot de passe
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              {fieldError && <span className="field-error">{fieldError}</span>}
              <span className="field-hint">Minimum 8 caractères.</span>
            </label>
            {status === 'error' && (
              <p className="auth-error">
                Le lien a peut-être expiré. Redemandez un lien depuis la page mot de passe oublié.
              </p>
            )}
            <MagneticButton type="submit" className="btn-primary" disabled={status === 'saving'}>
              {status === 'saving' ? 'Enregistrement…' : 'ENREGISTRER'}
            </MagneticButton>
          </form>
        )}
      </GlassCard>
      <LegalFooter />
    </div>
  )
}
