import { useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { supabase } from '../lib/supabase'
import { pickLunaVoice } from '../utils/voiceGender'

// Option B (premium, désactivée par défaut) : voix ElevenLabs via l'Edge Function "luna-voice".
// Pour l'activer une fois la clé ELEVENLABS_API_KEY configurée côté Supabase, passer à true.
const USE_ELEVENLABS = false

/** Fait parler LUNA via la Web Speech API (ou ElevenLabs si activé) et expose l'état "en train de parler". */
export function useLunaVoice() {
  const { lang } = useLanguage()
  const [speaking, setSpeaking] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const voiceRef = useRef(null)
  const unlockedRef = useRef(false)
  const lastTextRef = useRef('')
  const langPrefix = lang === 'en' ? 'en' : 'fr'

  // iOS (Safari/Chrome) bloque toute lecture audio/voix qui ne part pas DIRECTEMENT d'un geste
  // utilisateur synchrone — un speak() déclenché après un await (réponse de luna-chat) arrive
  // toujours trop tard pour iOS, silencieusement. Un utterance vide/muet, appelé de façon
  // synchrone au tout premier tap (voir Luna.jsx : envoi, tap sur l'avatar), "débloque" le moteur
  // de synthèse vocale pour le reste de la session — appelé une seule fois (unlockedRef).
  const unlockAudio = useCallback(() => {
    if (unlockedRef.current || !window.speechSynthesis) return
    unlockedRef.current = true
    try {
      const primer = new SpeechSynthesisUtterance(' ')
      primer.volume = 0
      window.speechSynthesis.speak(primer)
    } catch {
      // best-effort — si ça échoue, le watchdog de speakWithBrowser détectera le blocage.
    }
  }, [])

  useEffect(() => {
    if (!window.speechSynthesis) return
    const setVoice = () => {
      voiceRef.current = pickLunaVoice(langPrefix, localStorage.getItem('assistflow_voice_name'))
    }
    setVoice()
    window.speechSynthesis.addEventListener('voiceschanged', setVoice)
    // Filet de sécurité pour les navigateurs intégrés (Instagram, TikTok...) : sur certains
    // WebViews, getVoices() renvoie une liste vide au premier appel ET 'voiceschanged' ne se
    // déclenche jamais — sans ce ré-essai différé, voiceRef restait null pour toute la session et
    // l'utterance retombait sur la voix par défaut du système (parfois masculine). Quelques
    // essais espacés suffisent à rattraper un chargement tardif sans bloquer ni boucler.
    const retryTimers = [300, 1000, 2500, 5000].map((delay) => setTimeout(setVoice, delay))
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', setVoice)
      retryTimers.forEach(clearTimeout)
    }
  }, [langPrefix])

  const speakWithBrowser = useCallback(
    (text) => {
      lastTextRef.current = text
      window.speechSynthesis.cancel()

      // Une chanson (system prompt : lignes séparées par des retours à la ligne) se lit
      // ligne par ligne, plus lente et mélodieuse, avec de petites pauses entre chaque vers —
      // plutôt qu'un seul débit continu comme une réponse normale.
      const lines = text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)

      if (lines.length < 3) {
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.lang = lang === 'en' ? 'en-US' : 'fr-FR'
        utterance.pitch = 1.05
        utterance.rate = 0.95
        if (voiceRef.current) utterance.voice = voiceRef.current
        let started = false
        utterance.onstart = () => {
          started = true
          setSpeaking(true)
          setBlocked(false)
        }
        utterance.onend = () => setSpeaking(false)
        utterance.onerror = () => setSpeaking(false)
        window.speechSynthesis.speak(utterance)
        // Garde-fou iOS : si l'utterance n'a jamais réellement démarré (bloquée silencieusement
        // par la politique de lecture audio d'Apple), on le détecte et on propose de débloquer.
        setTimeout(() => {
          if (!started) setBlocked(true)
        }, 1200)
        return
      }

      setSpeaking(true)
      let index = 0
      const speakNextLine = () => {
        if (index >= lines.length) {
          setSpeaking(false)
          return
        }
        const utterance = new SpeechSynthesisUtterance(lines[index])
        utterance.lang = lang === 'en' ? 'en-US' : 'fr-FR'
        utterance.pitch = 1.1
        utterance.rate = 0.85
        if (voiceRef.current) utterance.voice = voiceRef.current
        utterance.onend = () => {
          index += 1
          setTimeout(speakNextLine, 350)
        }
        utterance.onerror = () => setSpeaking(false)
        window.speechSynthesis.speak(utterance)
      }
      speakNextLine()
    },
    [lang]
  )

  const speakWithElevenLabs = useCallback(async (text) => {
    try {
      setSpeaking(true)
      const { data, error } = await supabase.functions.invoke('luna-voice', { body: { text } })
      if (error || !data?.audio) throw error ?? new Error('no audio')
      const audio = new Audio(`data:audio/mpeg;base64,${data.audio}`)
      audio.onended = () => setSpeaking(false)
      audio.onerror = () => setSpeaking(false)
      await audio.play()
    } catch {
      setSpeaking(false)
    }
  }, [])

  const speak = useCallback(
    (text) => {
      if (USE_ELEVENLABS) {
        speakWithElevenLabs(text)
        return
      }
      if (!window.speechSynthesis) return
      speakWithBrowser(text)
    },
    [speakWithBrowser, speakWithElevenLabs]
  )

  // Bouton "🔊 Activer la voix" (affiché quand blocked===true) : redébloque et rejoue la
  // dernière réponse plutôt que de laisser l'utilisateur sans aucun retour audio pour la suite.
  const retryUnlock = useCallback(() => {
    unlockedRef.current = false
    unlockAudio()
    setBlocked(false)
    if (lastTextRef.current) speakWithBrowser(lastTextRef.current)
  }, [unlockAudio, speakWithBrowser])

  return { speak, speaking, blocked, unlockAudio, retryUnlock }
}
