import { useLocation } from 'react-router-dom'
import { useLanguage } from '../../i18n/LanguageContext'
import useTheme from '../../hooks/useTheme'
import { NAV_GROUPS, EXTRA_ITEMS, SOON_PAGES } from '../../config/navigation'
import Icon from '../ui/Icon'

const ALL_ITEMS = [...NAV_GROUPS.flatMap((g) => g.items), ...EXTRA_ITEMS]

function currentTitle(pathname, lang) {
  const key = lang === 'en' ? 'en' : 'fr'
  const soon = /^\/dashboard\/bientot\/([^/]+)/.exec(pathname)
  if (soon && SOON_PAGES[soon[1]]) return SOON_PAGES[soon[1]].title[key]
  // L'élément le plus précis (adresse la plus longue) qui correspond à l'adresse courante.
  const match = ALL_ITEMS.filter((item) => pathname === item.to || (!item.end && pathname.startsWith(`${item.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0]
  return match ? match.label[key] : 'LUNA'
}

/** Barre du haut de toutes les pages internes : titre de la page, recherche (Ctrl+K), langue, thème. */
export default function AppTopbar({ onOpenSearch }) {
  const { pathname } = useLocation()
  const { lang, setLang } = useLanguage()
  const { theme, setTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <header className="app-topbar">
      <h1 className="app-topbar-title">{currentTitle(pathname, lang)}</h1>

      <div className="app-topbar-actions">
        <button type="button" className="app-topbar-search" onClick={onOpenSearch}>
          <Icon name="search" size={16} />
          <span>{lang === 'en' ? 'Search' : 'Rechercher'}</span>
          <kbd>Ctrl K</kbd>
        </button>

        <div className="app-topbar-lang" role="group" aria-label={lang === 'en' ? 'Language' : 'Langue'}>
          <button type="button" className={lang === 'fr' ? 'active' : ''} aria-pressed={lang === 'fr'} onClick={() => setLang('fr')}>
            FR
          </button>
          <button type="button" className={lang === 'en' ? 'active' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
            EN
          </button>
        </div>

        <button
          type="button"
          className="app-topbar-icon"
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
          aria-pressed={isDark}
          aria-label={isDark ? (lang === 'en' ? 'Switch to light mode' : 'Passer en mode blanc') : lang === 'en' ? 'Switch to dark mode' : 'Passer en mode sombre'}
          title={isDark ? (lang === 'en' ? 'Light mode' : 'Mode blanc') : lang === 'en' ? 'Dark mode' : 'Mode sombre'}
        >
          <Icon name={isDark ? 'sun' : 'moon'} size={18} />
        </button>
      </div>
    </header>
  )
}
