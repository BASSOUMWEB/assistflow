import { WHATSAPP_NUMBER, WHATSAPP_DEFAULT_MESSAGE } from '../../config/site'

export default function WhatsAppButton() {
  const href = WHATSAPP_NUMBER
    ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_DEFAULT_MESSAGE)}`
    : null

  return (
    <a
      href={href ?? '/contact'}
      target={href ? '_blank' : undefined}
      rel={href ? 'noreferrer' : undefined}
      className="whatsapp-button"
      title={href ? 'Écrire sur WhatsApp' : 'WhatsApp bientôt disponible — contactez-nous'}
      aria-label="Contacter le support WhatsApp"
    >
      💬
    </a>
  )
}
