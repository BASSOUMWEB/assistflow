import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'assistflow_theme'
export const THEME_EVENT = 'luna-theme-change'

function readTheme() {
  const attribute = document.documentElement.getAttribute('data-theme')
  return attribute === 'dark' ? 'dark' : 'light'
}

/** Applique un thème ('light' | 'dark') : attribut <html>, couleur de la barre du navigateur, mémoire locale, événement. */
export function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light'
  document.documentElement.setAttribute('data-theme', next)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#0A0A0A' : '#FFFFFF')
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // stockage indisponible : le thème s'applique quand même pour cette session
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: next }))
  return next
}

/** Thème courant (blanc par défaut) et fonction pour en changer. Le choix est conservé entre les sessions. */
export default function useTheme() {
  const [theme, setThemeState] = useState(readTheme)

  useEffect(() => {
    const onChange = (event) => setThemeState(event.detail === 'dark' ? 'dark' : 'light')
    window.addEventListener(THEME_EVENT, onChange)
    return () => window.removeEventListener(THEME_EVENT, onChange)
  }, [])

  const setTheme = useCallback((next) => setThemeState(applyTheme(next)), [])
  return { theme, setTheme }
}
