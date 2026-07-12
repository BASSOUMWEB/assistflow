import { Link } from 'react-router-dom'
import { LEGAL_INFO } from '../../config/site'

export default function LegalFooter() {
  return (
    <footer className="public-footer">
      <nav className="legal-footer-links">
        <Link to="/contact">Contact</Link>
        <Link to="/mentions-legales">Mentions légales</Link>
        <Link to="/politique-de-confidentialite">Confidentialité</Link>
        <Link to="/conditions-utilisation">Conditions d'utilisation</Link>
        <Link to="/conditions-vente">CGV</Link>
        <Link to="/remboursement">Remboursement</Link>
        <Link to="/cookies">Cookies</Link>
      </nav>
      <p className="footer-support">
        Support : <a href={`mailto:${LEGAL_INFO.email}`}>{LEGAL_INFO.email}</a>
      </p>
      <p>
        © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.editor} — Tous droits réservés.
      </p>
    </footer>
  )
}
