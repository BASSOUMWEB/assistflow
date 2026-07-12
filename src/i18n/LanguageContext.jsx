import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'
import { TRANSLATIONS } from './translations'

const LanguageContext = createContext(null)

function detectInitialLanguage() {
  const stored = localStorage.getItem('assistflow_lang')
  if (stored === 'fr' || stored === 'en') return stored
  return navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'fr'
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(detectInitialLanguage)
  const session = useAuthStore((s) => s.session)

  useEffect(() => {
    if (!session?.user?.id) return
    supabase
      .from('luna_preferences')
      .select('value')
      .eq('user_id', session.user.id)
      .eq('key', 'language')
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value === 'fr' || data?.value === 'en') setLangState(data.value)
      })
  }, [session?.user?.id])

  const setLang = useCallback(
    (next) => {
      setLangState(next)
      localStorage.setItem('assistflow_lang', next)
      if (session?.user?.id) {
        supabase.from('luna_preferences').upsert(
          { user_id: session.user.id, key: 'language', value: next, updated_at: new Date().toISOString() },
          { onConflict: 'user_id,key' }
        )
      }
    },
    [session?.user?.id]
  )

  const t = useCallback((key) => TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.fr[key] ?? key, [lang])

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within a LanguageProvider')
  return ctx
}
