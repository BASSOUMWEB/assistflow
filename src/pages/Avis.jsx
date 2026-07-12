import { useEffect, useState } from 'react'
import GlassCard from '../components/ui/GlassCard'
import MagneticButton from '../components/ui/MagneticButton'
import { useSEO } from '../hooks/useSEO'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'

function Stars({ value, onChange }) {
  return (
    <div className="stars-input">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={n <= value ? 'star active' : 'star'}
          onClick={() => onChange?.(n)}
          disabled={!onChange}
          aria-label={`${n} étoiles`}
        >
          ★
        </button>
      ))}
    </div>
  )
}

export default function Avis() {
  useSEO({
    title: 'Avis clients',
    description: "Découvrez les avis des utilisateurs d'ASSISTFLOW AI et de LUNA.",
    path: '/avis',
  })

  const session = useAuthStore((s) => s.session)
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [status, setStatus] = useState(null)

  const loadReviews = () => {
    supabase
      .from('reviews')
      .select('rating, comment, luna_response, created_at')
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => {
        setReviews(data ?? [])
        setLoading(false)
      })
  }

  useEffect(() => {
    loadReviews()
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!comment.trim()) return
    setStatus('sending')
    const { error } = await supabase
      .from('reviews')
      .insert({ user_id: session.user.id, rating, comment })
    setStatus(error ? 'error' : 'sent')
    if (!error) {
      setComment('')
      loadReviews()
    }
  }

  const average = reviews.length
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : null

  return (
    <div className="page-container">
      <section className="page-hero">
        <h1 className="text-3d">Avis clients</h1>
        <p className="page-hero-subtitle">
          {average ? `${average} / 5 sur ${reviews.length} avis` : "Soyez la première personne à laisser un avis"}
        </p>
      </section>

      {session ? (
        <GlassCard className="page-block">
          <h2>Laisser un avis</h2>
          <form className="contact-form" onSubmit={handleSubmit}>
            <Stars value={rating} onChange={setRating} />
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Votre expérience avec LUNA…"
              rows={3}
            />
            {status === 'sent' && <p className="security-alert warning">Merci pour votre avis !</p>}
            {status === 'error' && <p className="auth-error">Une erreur est survenue, veuillez réessayer.</p>}
            <MagneticButton type="submit" className="btn-primary" disabled={status === 'sending'}>
              PUBLIER
            </MagneticButton>
          </form>
        </GlassCard>
      ) : (
        <p className="dashboard-note" style={{ textAlign: 'center' }}>
          <a href="/connexion">Connectez-vous</a> pour laisser un avis vérifié.
        </p>
      )}

      {loading ? (
        <p>Chargement…</p>
      ) : (
        <div className="reviews-grid">
          {reviews.map((review, i) => (
            <GlassCard key={i} className="review-card">
              <Stars value={review.rating} />
              <p>{review.comment}</p>
              {review.luna_response && (
                <p className="review-luna-response">🌙 LUNA : {review.luna_response}</p>
              )}
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  )
}
