import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSEO } from '../hooks/useSEO'

// Page publique de réservation — AUCUN compte requis. Un commerçant "business" active ceci
// depuis Paramètres (business_name + booking_slug + booking_enabled) et partage ce lien à ses
// clients. Discute avec public-booking-chat, une LUNA en mode réservation restreint (voir cette
// fonction) qui crée directement le rendez-vous chez CE commerçant, statut "en_attente".
export default function PublicBooking() {
  const { slug } = useParams()
  useSEO({ title: 'Réserver', description: 'Réservez directement en ligne.', path: `/r/${slug}` })

  const [businessName, setBusinessName] = useState(null)
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Bonjour 🌙 Je suis LUNA. Que puis-je réserver pour toi ?' },
  ])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [booked, setBooked] = useState(false)

  const send = async (event) => {
    event.preventDefault()
    const content = input.trim()
    if (!content || sending) return

    const nextMessages = [...messages, { role: 'user', content }]
    setMessages(nextMessages)
    setInput('')
    setSending(true)
    setError(null)

    const { data, error: fnError } = await supabase.functions.invoke('public-booking-chat', {
      body: { slug, messages: nextMessages },
    })
    setSending(false)

    if (fnError || data?.error) {
      setError(data?.error ?? 'Une erreur est survenue, réessaie.')
      return
    }
    if (data.businessName) setBusinessName(data.businessName)
    if (data.booked) setBooked(true)
    setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }])
  }

  return (
    <div className="page-container" style={{ maxWidth: 560 }}>
      <section className="page-hero">
        <h1 className="text-3d">{businessName ? `Réserver chez ${businessName}` : 'Réservation'}</h1>
        <p className="page-hero-subtitle">Discute avec LUNA pour réserver — aucun compte requis.</p>
      </section>

      <div className="luna-page-messages" style={{ maxHeight: 'none', minHeight: 200 }}>
        {messages.map((message, i) => (
          <div key={i} className={`luna-message ${message.role}`}>
            {message.content}
          </div>
        ))}
      </div>

      {booked && <p className="security-alert warning">✅ Réservation envoyée — le commerce te confirmera bientôt.</p>}
      {error && <p className="field-error">{error}</p>}

      <form className="luna-page-input" onSubmit={send}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Écris ta demande…"
          disabled={sending}
        />
        <button type="submit" disabled={sending} aria-label="Envoyer">
          ➤
        </button>
      </form>
    </div>
  )
}
