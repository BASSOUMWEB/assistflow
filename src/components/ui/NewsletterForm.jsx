import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { validateEmail } from '../../utils/validation'

export default function NewsletterForm() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (validateEmail(email)) {
      setStatus('invalid')
      return
    }
    setStatus('sending')
    const { error } = await supabase.from('newsletter_subscribers').insert({ email })
    setStatus(error ? (error.code === '23505' ? 'duplicate' : 'error') : 'sent')
  }

  return (
    <div className="newsletter-block">
      <h3>Rejoignez l'univers LUNA</h3>
      <p>Actualités, conseils et nouveautés d'ASSISTFLOW AI, une fois par mois.</p>
      <form className="inline-form" onSubmit={handleSubmit}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Votre email"
          required
        />
        <button type="submit" disabled={status === 'sending'}>
          {status === 'sending' ? 'Inscription…' : "S'inscrire"}
        </button>
      </form>
      {status === 'sent' && <p className="security-alert warning">Merci, à très vite !</p>}
      {status === 'duplicate' && <p className="dashboard-note">Cet email est déjà inscrit.</p>}
      {status === 'invalid' && <p className="field-error">Format email invalide.</p>}
      {status === 'error' && <p className="auth-error">Une erreur est survenue, réessayez.</p>}
    </div>
  )
}
