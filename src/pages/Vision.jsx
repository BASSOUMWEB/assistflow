import { useState } from 'react'
import GlassCard from '../components/ui/GlassCard'
import MagneticButton from '../components/ui/MagneticButton'
import { useSEO } from '../hooks/useSEO'
import { supabase } from '../lib/supabase'
import { validateEmail } from '../utils/validation'

const FEATURES = [
  { icon: '📷', title: 'Surveillance par caméra', text: 'LUNA VISION surveille votre maison en continu.' },
  { icon: '🧑‍🤝‍🧑', title: 'Reconnaissance faciale', text: 'Elle distingue les visages connus des inconnus.' },
  { icon: '🏠', title: 'Connexion à la maison', text: 'Alertes intrusion et notifications en temps réel.' },
  { icon: '🛡️', title: 'Sécurité BASSIL', text: 'Surveillée par BASSIL, notre agent de sécurité 24/7.' },
]

export default function Vision() {
  useSEO({
    title: 'LUNA VISION',
    description: 'Le futur module de surveillance connectée de LUNA — reconnaissance faciale, alertes intrusion.',
    path: '/vision',
  })

  const [firstName, setFirstName] = useState('')
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState(null)
  const [status, setStatus] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    const emailError = validateEmail(email)
    if (!firstName.trim() || emailError) {
      setFieldError(emailError ?? 'Prénom requis.')
      return
    }
    setFieldError(null)
    setStatus('sending')
    const { error } = await supabase.from('vision_waitlist').insert({ first_name: firstName, email })
    setStatus(error ? (error.code === '23505' ? 'duplicate' : 'error') : 'sent')
    if (!error) {
      setFirstName('')
      setEmail('')
    }
  }

  return (
    <div className="page-container">
      <section className="page-hero vision-hero">
        <span className="vision-badge">BIENTÔT DISPONIBLE</span>
        <h1 className="text-3d">LUNA VISION</h1>
        <p className="page-hero-subtitle">La maison connectée, veillée par LUNA et BASSIL.</p>
      </section>

      <div className="vision-features-grid">
        {FEATURES.map((feature) => (
          <GlassCard key={feature.title} className="vision-feature-card">
            <div className="vision-feature-icon">{feature.icon}</div>
            <h3>{feature.title}</h3>
            <p>{feature.text}</p>
          </GlassCard>
        ))}
      </div>

      <GlassCard className="page-block">
        <h2>Rejoindre la liste d'attente</h2>
        {status === 'sent' ? (
          <p className="security-alert warning">
            Merci ! Vous serez parmi les premiers informés.
          </p>
        ) : (
          <form className="contact-form" onSubmit={handleSubmit}>
            <label>
              Prénom
              <input value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </label>
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            {fieldError && <span className="field-error">{fieldError}</span>}
            {status === 'duplicate' && <p className="dashboard-note">Cet email est déjà inscrit.</p>}
            {status === 'error' && <p className="auth-error">Une erreur est survenue, réessayez.</p>}
            <MagneticButton type="submit" className="btn-primary" disabled={status === 'sending'}>
              {status === 'sending' ? 'Envoi…' : "REJOINDRE LA LISTE D'ATTENTE"}
            </MagneticButton>
          </form>
        )}
      </GlassCard>
    </div>
  )
}
