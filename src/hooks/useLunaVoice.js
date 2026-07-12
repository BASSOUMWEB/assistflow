import { useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { supabase } from '../lib/supabase'

// Option B (premium, désactivée par défaut) : voix ElevenLabs via l'Edge Function "luna-voice".
// Pour l'activer une fois la clé ELEVENLABS_API_KEY configurée côté Supabase, passer à true.
const USE_ELEVENLABS = false

const PREMIUM_VOICE_HINTS = /natural|neural|denise|google/i
const FEMALE_NAME_HINTS = /female|luna|amélie|audrey/i

function pickVoice(langPrefix, preferredName) {
  const voices = window.speechSynthesis.getVoices()
  if (preferredName) {
    const preferred = voices.find((v) => v.name === preferredName)
    if (preferred) return preferred
  }
  const langVoices = voices.filter((v) => v.lang?.startsWith(langPrefix))
  return (
    langVoices.find((v) => PREMIUM_VOICE_HINTS.test(v.name)) ||
    langVoices.find((v) => FEMALE_NAME_HINTS.test(v.name)) ||
    langVoices[0] ||
    null
  )
}

/** Fait parler LUNA via la Web Speech API (ou ElevenLabs si activé) et expose l'état "en train de parler". */
export function useLunaVoice() {
  const { lang } = useLanguage()
  const [speaking, setSpeaking] = useState(false)
  const voiceRef = useRef(null)
  const langPrefix = lang === 'en' ? 'en' : 'fr'

  useEffect(() => {
    if (!window.speechSynthesis) return
    const setVoice = () => {
      voiceRef.current = pickVoice(langPrefix, localStorage.getItem('assistflow_voice_name'))
    }
    setVoice()
    window.speechSynthesis.addEventListener('voiceschanged', setVoice)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', setVoice)
  }, [langPrefix])

  const speakWithBrowser = useCallback(
    (text) => {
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
        utterance.onstart = () => setSpeaking(true)
        utterance.onend = () => setSpeaking(false)
        utterance.onerror = () => setSpeaking(false)
        window.speechSynthesis.speak(utterance)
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

  return { speak, speaking }
}
