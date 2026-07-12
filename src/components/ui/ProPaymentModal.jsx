import GlassCard from './GlassCard'
import { LEGAL_INFO } from '../../config/site'
import { useLanguage } from '../../i18n/LanguageContext'

export default function ProPaymentModal({ plan, email, onClose }) {
  const { lang } = useLanguage()
  const subject =
    lang === 'en' ? `${plan.name} activation — ${email}` : `Activation ${plan.name} — ${email}`
  const mailtoHref = `mailto:${LEGAL_INFO.email}?subject=${encodeURIComponent(subject)}`

  return (
    <div className="pro-payment-overlay" onClick={onClose}>
      <GlassCard className="pro-payment-modal" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="pro-payment-close" onClick={onClose} aria-label="Fermer">
          ✕
        </button>

        <h2>{plan.name}</h2>

        <p className="pro-payment-steps">
          {lang === 'en' ? (
            <>
              To activate your <strong>{plan.name}</strong> account, write to us at{' '}
              <strong>{LEGAL_INFO.email}</strong> from your account email — we'll send you the instructions within
              minutes.
            </>
          ) : (
            <>
              Pour activer ton compte <strong>{plan.name}</strong>, écris-nous à{' '}
              <strong>{LEGAL_INFO.email}</strong> depuis l'email de ton compte — nous t'envoyons les instructions en
              quelques minutes.
            </>
          )}
        </p>

        <p className="pro-payment-badge">
          {lang === 'en' ? 'Activation guaranteed within 24h 🛡️' : 'Activation garantie sous 24h 🛡️'}
        </p>

        <a href={mailtoHref} className="magnetic-button btn-primary pro-payment-mailto">
          <span>{lang === 'en' ? '✉️ WRITE TO US' : '✉️ NOUS ÉCRIRE'}</span>
        </a>

        <button type="button" className="magnetic-button btn-secondary pro-payment-close-btn" onClick={onClose}>
          {lang === 'en' ? 'Close' : 'Fermer'}
        </button>
      </GlassCard>
    </div>
  )
}
