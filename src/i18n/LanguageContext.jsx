import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'
import { TRANSLATIONS } from './translations'

const LanguageContext = createContext(null)

function detectInitialLanguage() {
  const stored = localStorage.getItem('assistflow_lang')
  if (stored === 'fr' || stored === 'en') return stored
  // Avant : on devinait 'en' dès que navigator.language commençait par "en" — beaucoup
  // d'ordinateurs au Sénégal (marché principal d'ASSISTFLOW) ont un système ou un navigateur
  // configuré en anglais alors que la personne parle français. Cette valeur pilote aussi
  // recognition.lang (useWakeWord.js) : un faux positif "en" faisait tenter de reconnaître de
  // la parole française avec le moteur vocal anglais — texte reconnu faux/vide/incohérent,
  // symptôme exact du bug micro remonté. Tant que la personne n'a jamais choisi explicitement
  // (aucune valeur dans localStorage), on part sur le français par défaut.
  return 'fr'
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
