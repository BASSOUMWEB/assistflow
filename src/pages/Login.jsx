import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import GlassCard from '../components/ui/GlassCard'
import MagneticButton from '../components/ui/MagneticButton'
import LegalFooter from '../components/layout/LegalFooter'
// WhatsApp désactivé pour l'instant (contact par email uniquement) — décommenter cet import et
// le <WhatsAppButton /> plus bas pour réactiver.
// import WhatsAppButton from '../components/ui/WhatsAppButton'
import SSLBadge from '../components/ui/SSLBadge'
import { useAuthStore } from '../store/authStore'
import { useBassilToastStore } from '../store/bassilToastStore'
import { useLunaVoice } from '../hooks/useLunaVoice'
import { useLanguage } from '../i18n/LanguageContext'
import { validateEmail } from '../utils/validation'
import LunaAvatar from '../components/ui/LunaAvatar'

function useCountdown(targetIso) {
  const [remaining, setRemaining] = useState(0)

  useEffect(() => {
    if (!targetIso) {
      setRemaining(0)
      return
    }
    const target = new Date(targetIso).getTime()
    const tick = () => setRemaining(Math.max(0, Math.round((target - Date.now()) / 1000)))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [targetIso])

  return remaining
}

export default function Login() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const signIn = useAuthStore((s) => s.signIn)
  const session = useAuthStore((s) => s.session)
  const error = useAuthStore((s) => s.error)
  const lockUntil = useAuthStore((s) => s.lockUntil)
  const attemptsRemaining = useAuthStore((s) => s.attemptsRemaining)
  const { speak } = useLunaVoice()
  const showBassilToast = useBassilToastStore((s) => s.showBassilToast)
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const sessionExpired = searchParams.get('expired') === '1'

  const secondsLeft = useCountdown(lockUntil && lockUntil > new Date().toISOString() ? lockUntil : null)
  const isLocked = Boolean(lockUntil) && secondsLeft > 0

  useEffect(() => {
    if (sessionExpired) speak('Ta session a expiré, reconnecte-toi.')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionExpired])

  // Une session peut déjà exister en arrivant ici (ex. lien de confirmation d'email qui établit
  // une session automatiquement via detectSessionInUrl, puis atterrissage sur /connexion) — dans
  // ce cas, montrer le formulaire de connexion serait déroutant, on entre directement dans
  // l'app plutôt que de forcer une reconnexion inutile.
  useEffect(() => {
    if (session && !sessionExpired) navigate('/dashboard', { replace: true })
  }, [session, sessionExpired, navigate])

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isLocked) return

    const emailError = validateEmail(email)
    const passwordError = password ? null : 'Mot de passe requis.'
    if (emailError || passwordError) {
      setFieldErrors({ email: emailError, password: passwordError })
      return
    }
    setFieldErrors({})

    setLoading(true)
    const { error: signInError } = await signIn({ email, password })
    setLoading(false)
    if (!signInError) {
      showBassilToast('Nouvelle connexion détectée et vérifiée.', 'info')
      navigate('/dashboard')
      return
    }
    // Le verrouillage (3 tentatives échouées) est déjà géré par BASSIL côté base
    // (check_login_lockout/record_login_attempt). Deux formes d'erreur possibles selon que le
    // compte était DÉJÀ bloqué (error.locked) ou vient de l'être à l'instant (auth.lockUntil
    // mis à jour par le store mais l'erreur brute de Supabase n'a pas de champ .locked) — on lit
    // l'état frais du store plutôt que de ne tester qu'une des deux formes.
    if (signInError?.locked || useAuthStore.getState().lockUntil) {
      showBassilToast('Activité inhabituelle détectée. Compte protégé temporairement.', 'alert')
    }
  }

  return (
    <div className="auth-page">
      <LunaAvatar alt="LUNA" className="auth-mini-luna" />
      <GlassCard className="auth-card">
        <h2 className="text-3d">Connexion</h2>
        {sessionExpired && (
          <p className="security-alert warning">🌙 Ta session a expiré, reconnecte-toi.</p>
        )}
        <form onSubmit={handleSubmit} noValidate>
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
              autoComplete="current-password"
              required
            />
            {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
          </label>

          {isLocked ? (
            <p className="security-alert">
              🛡️ BASSIL a bloqué ce compte après 3 tentatives échouées. Réessayez dans{' '}
              <strong>
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
              </strong>
              .
            </p>
          ) : (
            <>
              {error && <p className="auth-error">{error}</p>}
              {attemptsRemaining !== null && attemptsRemaining > 0 && (
                <p className="security-alert warning">
                  🛡️ BASSIL : {attemptsRemaining} tentative{attemptsRemaining > 1 ? 's' : ''} restante
                  {attemptsRemaining > 1 ? 's' : ''} avant blocage temporaire du compte.
                </p>
              )}
            </>
          )}

          <MagneticButton type="submit" className="btn-primary" disabled={loading || isLocked}>
            {loading ? 'Connexion…' : isLocked ? 'COMPTE BLOQUÉ' : 'SE CONNECTER'}
          </MagneticButton>
        </form>
        <p className="auth-switch">
          Pas encore de compte ? <Link to="/inscription">Inscription</Link>
        </p>
        <p className="auth-switch">
          <Link to="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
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
