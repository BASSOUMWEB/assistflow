import { useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { useLanguage } from '../../i18n/LanguageContext'
import SSLBadge from '../ui/SSLBadge'

const NAV_LINKS = [
  { to: '/', label: 'Accueil', end: true },
  { to: '/qui-sommes-nous', label: 'Qui sommes-nous' },
  { to: '/nos-services', label: 'Nos services' },
  { to: '/tarifs', label: 'Tarifs' },
  { to: '/prestations', label: 'Prestations' },
  { to: '/vision', label: 'Vision' },
  { to: '/blog', label: 'Blog' },
  { to: '/avis', label: 'Avis' },
  { to: '/contact', label: 'Contact' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const { lang, setLang } = useLanguage()

  return (
    <header className="navbar glass">
      <Link to="/" className="navbar-logo" onClick={() => setOpen(false)}>
        <img src="/logo.webp" alt="ASSISTFLOW AI" className="navbar-logo-icon" />
      </Link>

      <div className="navbar-side-actions">
        <SSLBadge />
        <button
          type="button"
          className="lang-toggle"
          onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')}
          title="Changer de langue"
        >
          {lang === 'fr' ? 'FR/EN' : 'EN/FR'}
        </button>
      </div>

      <button
        className={`navbar-burger ${open ? 'active' : ''}`}
        aria-label="Ouvrir le menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span />
        <span />
        <span />
      </button>

      <nav className={`navbar-links ${open ? 'open' : ''}`}>
        {NAV_LINKS.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            className={({ isActive }) => (isActive ? 'active' : '')}
            onClick={() => setOpen(false)}
          >
            {link.label}
          </NavLink>
        ))}
        <div className="navbar-auth">
          <Link to="/connexion" className="navbar-link-connexion" onClick={() => setOpen(false)}>
            Connexion
          </Link>
          <Link to="/inscription" className="navbar-btn-inscription" onClick={() => setOpen(false)}>
            Inscription
          </Link>
        </div>
      </nav>
    </header>
  )
}
