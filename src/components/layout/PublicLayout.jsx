import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import LegalFooter from './LegalFooter'
// WhatsApp désactivé pour l'instant (contact par email uniquement) — décommenter ces 2 lignes
// (l'import ci-dessus et le <WhatsAppButton /> ci-dessous) pour réactiver.
// import WhatsAppButton from '../ui/WhatsAppButton'
import NewsletterForm from '../ui/NewsletterForm'

export default function PublicLayout() {
  return (
    <div className="public-layout">
      <Navbar />
      <main className="public-main">
        <Outlet />
      </main>
      <NewsletterForm />
      <LegalFooter />
      {/* <WhatsAppButton /> */}
    </div>
  )
}
