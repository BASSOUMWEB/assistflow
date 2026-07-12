import { useState } from 'react'
import GlassCard from '../components/ui/GlassCard'
import MagneticButton from '../components/ui/MagneticButton'
import { useSEO } from '../hooks/useSEO'
import { supabase } from '../lib/supabase'
import { LEGAL_INFO } from '../config/site'
import { validateEmail } from '../utils/validation'

export default function Contact() {
  useSEO({
    title: 'Contact',
    description: "Contactez l'équipe ASSISTFLOW AI par email ou via ce formulaire.",
    path: '/contact',
  })

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState(null)
  const [fieldError, setFieldError] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    const emailError = validateEmail(email)
    if (emailError || !name.trim() || !message.trim()) {
      setFieldError(emailError ?? 'Merci de renseigner votre nom et votre message.')
      return
    }
    setFieldError(null)
    setStatus('sending')
    const { error } = await supabase.from('contact_messages').insert({ name, email, message })
    setStatus(error ? 'error' : 'sent')
    if (!error) {
      setName('')
      setEmail('')
      setMessage('')
    }
  }

  return (
    <div className="page-container">
      <section className="page-hero">
        <h1 className="text-3d">Contact</h1>
        <p className="page-hero-subtitle">Une question ? Nous vous répondons rapidement.</p>
      </section>

      <div className="contact-grid">
        <GlassCard className="page-block contact-info">
          <h2>Nous joindre directement</h2>
          <p>
            Email : <a href={`mailto:${LEGAL_INFO.email}`}>{LEGAL_INFO.email}</a>
          </p>
          {/* WhatsApp désactivé pour l'instant (contact par email uniquement) :
          {whatsappHref ? (
            <p>
              WhatsApp :{' '}
              <a href={whatsappHref} target="_blank" rel="noreferrer">
                Écrire sur WhatsApp
              </a>
            </p>
          ) : (
            <p className="dashboard-note">WhatsApp : bientôt disponible.</p>
          )}
          */}
        </GlassCard>

        <GlassCard className="page-block">
          <h2>Envoyez-nous un message</h2>
          <form className="contact-form" onSubmit={handleSubmit}>
            <label>
              Nom
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label>
              Message
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} required />
            </label>
            {fieldError && <p className="field-error">{fieldError}</p>}
            {status === 'sent' && <p className="security-alert warning">Message envoyé, merci !</p>}
            {status === 'error' && <p className="auth-error">Une erreur est survenue, veuillez réessayer.</p>}
            <MagneticButton type="submit" className="btn-primary" disabled={status === 'sending'}>
              {status === 'sending' ? 'Envoi…' : 'ENVOYER'}
            </MagneticButton>
          </form>
        </GlassCard>
      </div>
    </div>
  )
}
