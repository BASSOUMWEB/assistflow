import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import GlassCard from '../components/ui/GlassCard'
import MagneticButton from '../components/ui/MagneticButton'
import LegalFooter from '../components/layout/LegalFooter'
// WhatsApp désactivé pour l'instant (contact par email uniquement) — décommenter cet import et
// le <WhatsAppButton /> plus bas pour réactiver.
// import WhatsAppButton from '../components/ui/WhatsAppButton'
import SSLBadge from '../components/ui/SSLBadge'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'
import { useBassilToastStore } from '../store/bassilToastStore'
import { useLanguage } from '../i18n/LanguageContext'
import { validateEmail, validatePassword } from '../utils/validation'
import LunaAvatar from '../components/ui/LunaAvatar'

export default function Signup() {
  const navigate = useNavigate()
  const signUp = useAuthStore((s) => s.signUp)
  const session = useAuthStore((s) => s.session)
  const error = useAuthStore((s) => s.error)
  const showBassilToast = useBassilToastStore((s) => s.showBassilToast)
  const { t } = useLanguage()
  const [firstName, setFirstName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState('amie')
  const [ageRange, setAgeRange] = useState('')
  const [loading, setLoading] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [pendingConfirmation, setPendingConfirmation] = useState(false)

  // Une session peut déjà exister en arrivant ici (lien de confirmation d'email qui établit une
  // session automatiquement via detectSessionInUrl) — sans ce garde-fou, un utilisateur déjà
  // confirmé/connecté verrait quand même le formulaire d'inscription plutôt que d'entrer
  // directement dans l'app.
  useEffect(() => {
    if (session && !pendingConfirmation) navigate('/dashboard', { replace: true })
  }, [session, pendingConfirmation, navigate])

  const handleSubmit = async (event) => {
    event.preventDefault()

    const errors = {
      firstName: firstName.trim() ? null : 'Prénom requis.',
      email: validateEmail(email),
      password: validatePassword(password),
    }
    if (errors.firstName || errors.email || errors.password) {
      setFieldErrors(errors)
      return
    }
    setFieldErrors({})

    setLoading(true)
    const { data, error: signUpError } = await signUp({ email, password, firstName, mode })
    setLoading(false)
    if (signUpError) return
    if (data?.session) {
      // Optionnel (mission "protection des mineurs") : si renseigné à l'inscription, on
      // l'enregistre tout de suite ; sinon l'utilisateur pourra toujours le faire plus tard
      // depuis Paramètres. Sans session (confirmation email requise), impossible d'écrire dans
      // user_settings (RLS = auth.uid()) — on ne perd rien, juste reporté à plus tard.
      if (ageRange) {
        await supabase
          .from('user_settings')
          .upsert({ user_id: data.session.user.id, age_range: ageRange }, { onConflict: 'user_id' })
      }
      showBassilToast('Votre compte est maintenant sécurisé et surveillé.', 'info')
      navigate('/dashboard')
    } else {
      // La confirmation d'email est activée sur ce projet Supabase : pas de session tant
      // que le lien reçu par email n'est pas cliqué.
      setPendingConfirmation(true)
    }
  }

  if (pendingConfirmation) {
    return (
      <div className="auth-page">
        <LunaAvatar alt="LUNA" className="auth-mini-luna" />
        <GlassCard className="auth-card">
          <h2 className="text-3d">Vérifiez votre email</h2>
          <p className="security-alert warning">
            🌙 Un email de confirmation vient de vous être envoyé à {email}. Cliquez sur le lien pour activer
            votre compte, puis connectez-vous.
          </p>
          <p className="auth-switch">
            <Link to="/connexion">Aller à la connexion</Link>
          </p>
        </GlassCard>
        <LegalFooter />
      </div>
    )
  }

  return (
    <div className="auth-page">
      <LunaAvatar alt="LUNA" className="auth-mini-luna" />
      <GlassCard className="auth-card">
        <h2 className="text-3d">Inscription</h2>
        <p className="auth-trial-note">7 jours d'essai gratuit, sans carte bancaire.</p>
        <form onSubmit={handleSubmit} noValidate>
          <label>
            Prénom
            <input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              autoComplete="given-name"
              required
            />
            {fieldErrors.firstName && <span className="field-error">{fieldErrors.firstName}</span>}
          </label>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
            {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
          </label>
          <label>
            Mot de passe
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={8}
            />
            {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
            <span className="field-hint">Minimum 8 caractères.</span>
          </label>
          <div className="mode-choice">
            <button
              type="button"
              className={mode === 'amie' ? 'active' : ''}
              onClick={() => setMode('amie')}
            >
              Amie personnelle
            </button>
            <button
              type="button"
              className={mode === 'business' ? 'active' : ''}
              onClick={() => setMode('business')}
            >
              Assistant business
            </button>
          </div>
          <label>
            Âge (optionnel)
            <select value={ageRange} onChange={(e) => setAgeRange(e.target.value)}>
              <option value="">Préférer ne pas répondre pour l'instant</option>
              <option value="under13">Moins de 13 ans</option>
              <option value="13-17">13-17 ans</option>
              <option value="18plus">18 ans et plus</option>
            </select>
            <span className="field-hint">Permet à LUNA d'adapter son langage. Modifiable plus tard dans Paramètres.</span>
          </label>
          {error && <p className="auth-error">{error}</p>}
          <MagneticButton type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Création…' : 'CRÉER MON COMPTE'}
          </MagneticButton>
        </form>
        <p className="auth-switch">
          Déjà un compte ? <Link to="/connexion">Connexion</Link>
        </p>
        <SSLBadge />
        <div className="bassil-mini-badge">
          <img
            src="/bassil.png"
            alt="BASSIL"
            onError={(e) => {
              const span = document.createElement('span')
              span.textContent = '🛡️'
              span.style.cssText =
                'width:32px;height:32px;border-radius:50%;background:var(--surface);border:2px solid var(--border);display:flex;align-items:center;justify-content:center;font-size:15px;'
              e.currentTarget.replaceWith(span)
            }}
          />
          <span>{t('bassil_secure_badge')}</span>
        </div>
      </GlassCard>
      <LegalFooter />
      {/* <WhatsAppButton /> */}
    </div>
  )
}
