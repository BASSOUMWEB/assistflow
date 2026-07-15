import { useCallback, useEffect, useRef, useState } from 'react'

const SpeechRecognitionAPI =
  typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)

// "luna" / "louna" / "lunar" (transcription anglaise fréquente de "Luna"), avec ou sans
// "hey"/"ok" devant. \b des deux côtés : ne matche jamais un mot plus long comme "lunaire".
const WAKE_WORD_RE = /\b(?:hey|ok)?\s*(?:louna|lunar|luna)\b/i

function extractAfterWake(transcript) {
  const match = transcript.match(WAKE_WORD_RE)
  if (!match) return null
  return transcript.slice(match.index + match[0].length).trim()
}

const RESTART_DELAY_MS = 200
// Délai de sécurité anti-écho avant de réactiver le micro après que LUNA ait fini de parler :
// l'événement onend d'une SpeechSynthesisUtterance ne garantit pas que le haut-parleur a fini de
// restituer le son (buffering, latence audio du système) — sans cette marge, le micro pouvait se
// rouvrir et capter la toute fin de sa propre voix comme si c'était l'utilisateur.
const ANTI_ECHO_DELAY_MS = 400

/**
 * Machine à états (dans des refs, jamais dans du state React) pour le mode mains libres de
 * LUNA : IDLE / LISTENING_WAKE / CAPTURING / PAUSED, plus MANUAL pour le micro poussé
 * (push-to-talk), qui partage la même et unique instance SpeechRecognition — jamais deux
 * reconnaissances actives en même temps. `wakeState` (React state) n'est mis à jour que sur les
 * transitions visibles par l'utilisateur, jamais sur les redémarrages automatiques silencieux :
 * ceux-ci ne doivent provoquer aucun re-render.
 */
export function useWakeWord({
  lang,
  enabled,
  isSpeaking,
  isSending,
  isTyping,
  onWake,
  onCapture,
  onCaptureInterim,
  onManualInterim,
  onManualFinal,
  onManualEnd,
  onError,
}) {
  const [supported, setSupported] = useState(Boolean(SpeechRecognitionAPI))
  const [wakeState, setWakeState] = useState('idle') // 'idle' | 'listening-wake' | 'active' | 'paused'
  const [manualListening, setManualListening] = useState(false)

  const recognitionRef = useRef(null)
  const modeRef = useRef('idle') // 'idle' | 'listening_wake' | 'capturing' | 'paused' | 'manual'
  const enabledRef = useRef(enabled)
  const isSpeakingRef = useRef(isSpeaking)
  const isSendingRef = useRef(isSending)
  const isTypingRef = useRef(isTyping)
  const captureBufferRef = useRef('')
  const restartTimerRef = useRef(null)
  // Où reprendre après une pause : 'listening_wake' (par défaut) ou 'capturing' si LUNA a été
  // mise en pause EN PLEIN milieu d'une capture (ex. le bip "Oui ?" qu'elle prononce déclenche
  // elle-même la pause "je parle") — sinon on perdrait le contexte et on raterait la commande.
  const pausedFromRef = useRef('listening_wake')

  const callbacksRef = useRef({})
  callbacksRef.current = {
    onWake,
    onCapture,
    onCaptureInterim,
    onManualInterim,
    onManualFinal,
    onManualEnd,
    onError,
  }

  const setMode = useCallback((mode, uiState) => {
    modeRef.current = mode
    setWakeState((prev) => (prev === uiState ? prev : uiState))
  }, [])

  const safeStart = useCallback(() => {
    const recognition = recognitionRef.current
    if (!recognition) return
    try {
      recognition.continuous = true
      recognition.interimResults = true
      recognition.start()
    } catch (err) {
      // "already started" (InvalidStateError) : une reconnaissance est déjà en cours, on
      // l'ignore silencieusement — ce n'est jamais une vraie erreur, juste une course bénigne
      // entre un onend et un redémarrage déjà en vol.
      if (err?.name !== 'InvalidStateError') {
        console.error('[useWakeWord] start() a échoué :', err)
        callbacksRef.current.onError?.(err)
      }
    }
  }, [])

  // Planifie un démarrage différé (laisse le temps au navigateur de vraiment libérer le micro
  // après un stop()/abort()) — n'a d'effet que si le mode n'a pas changé entre-temps. delayMs
  // configurable : la reprise après une pause "LUNA parlait" utilise un délai plus long
  // (ANTI_ECHO_DELAY_MS) pour ne jamais capter la toute fin de sa propre voix comme si c'était
  // l'utilisateur — un simple onend d'utterance ne garantit pas que l'audio est réellement fini.
  const scheduleStart = useCallback(
    (expectedMode, delayMs = RESTART_DELAY_MS) => {
      clearTimeout(restartTimerRef.current)
      restartTimerRef.current = setTimeout(() => {
        if (modeRef.current !== expectedMode || !enabledRef.current) return
        safeStart()
      }, delayMs)
    },
    [safeStart]
  )

  // Reprend l'écoute mains libres dans l'état qui convient selon les conditions actuelles
  // (occupé = LUNA parle / requête en cours / clavier utilisé → PAUSED, sinon → LISTENING_WAKE).
  const resumeIfNeeded = useCallback(() => {
    if (!enabledRef.current) {
      setMode('idle', 'idle')
      return
    }
    const busy = isSpeakingRef.current || isSendingRef.current || isTypingRef.current
    if (busy) {
      pausedFromRef.current = 'listening_wake'
      setMode('paused', 'paused')
      return
    }
    setMode('listening_wake', 'listening-wake')
    scheduleStart('listening_wake')
  }, [scheduleStart, setMode])

  // Instance UNIQUE de SpeechRecognition, vivante dans une ref, recréée seulement quand la
  // langue change. Jamais dans du state : ses redémarrages ne doivent déclencher aucun re-render.
  useEffect(() => {
    if (!SpeechRecognitionAPI) {
      setSupported(false)
      return
    }
    setSupported(true)

    const recognition = new SpeechRecognitionAPI()
    recognition.lang = lang === 'en' ? 'en-US' : 'fr-FR'
    recognition.maxAlternatives = 1
    recognition.continuous = true
    recognition.interimResults = true

    recognition.onresult = (event) => {
      const mode = modeRef.current
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        const isFinal = event.results[i].isFinal

        if (mode === 'manual') {
          if (isFinal) callbacksRef.current.onManualFinal?.(transcript.trim())
          else callbacksRef.current.onManualInterim?.(transcript)
          continue
        }

        if (mode === 'listening_wake') {
          if (!isFinal || !WAKE_WORD_RE.test(transcript)) continue
          console.log('[useWakeWord] mot-clé détecté :', JSON.stringify(transcript))
          const rest = extractAfterWake(transcript)
          if (rest) {
            // Règle 7 : la demande est déjà dans la même phrase ("Luna quelle heure est-il")
            // → on la traite directement, pas de "Oui ?".
            pausedFromRef.current = 'listening_wake'
            setMode('paused', 'paused')
            callbacksRef.current.onCapture?.(rest)
          } else {
            setMode('capturing', 'active')
            captureBufferRef.current = ''
            callbacksRef.current.onWake?.()
          }
          continue
        }

        if (mode === 'capturing') {
          captureBufferRef.current = transcript
          if (isFinal) {
            const finalText = transcript.trim()
            captureBufferRef.current = ''
            if (finalText) {
              pausedFromRef.current = 'listening_wake'
              setMode('paused', 'paused')
              callbacksRef.current.onCapture?.(finalText)
            } else {
              setMode('listening_wake', 'listening-wake')
            }
          } else {
            callbacksRef.current.onCaptureInterim?.(transcript)
          }
        }
      }
    }

    recognition.onend = () => {
      const mode = modeRef.current

      if (mode === 'manual') {
        setManualListening(false)
        modeRef.current = 'idle'
        callbacksRef.current.onManualEnd?.()
        resumeIfNeeded()
        return
      }

      if (mode === 'capturing') {
        // Le navigateur a coupé pendant la capture (silence trop long) : on envoie ce qu'on a
        // déjà, sinon on retourne simplement en écoute du mot-clé.
        const finalText = captureBufferRef.current.trim()
        captureBufferRef.current = ''
        if (finalText) {
          pausedFromRef.current = 'listening_wake'
          setMode('paused', 'paused')
          callbacksRef.current.onCapture?.(finalText)
          return
        }
        setMode('listening_wake', 'listening-wake')
      }

      // Règle 4 : redémarre UNIQUEMENT si l'état logique est LISTENING_WAKE et le toggle actif.
      if (modeRef.current === 'listening_wake' && enabledRef.current) {
        scheduleStart('listening_wake')
      }
    }

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        console.error('[useWakeWord] micro refusé :', event.error)
        clearTimeout(restartTimerRef.current)
        setManualListening(false)
        setMode('idle', 'idle')
        callbacksRef.current.onError?.(event.error)
      }
      // 'no-speech', 'aborted', 'network' : bénins en continu, onend gère la suite.
    }

    recognitionRef.current = recognition

    // Si le hook est (re)créé (ex. changement de langue) pendant que le mode mains libres est
    // déjà actif, on relance dans l'état qui convient plutôt que de rester bloqué en IDLE.
    resumeIfNeeded()

    return () => {
      clearTimeout(restartTimerRef.current)
      modeRef.current = 'idle'
      recognition.onresult = null
      recognition.onend = null
      recognition.onerror = null
      recognition.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])

  useEffect(() => {
    isSpeakingRef.current = isSpeaking
  }, [isSpeaking])

  useEffect(() => {
    isSendingRef.current = isSending
  }, [isSending])

  useEffect(() => {
    isTypingRef.current = isTyping
  }, [isTyping])

  // Toggle mains libres ON/OFF. OFF = abort() immédiat et total, zéro redémarrage fantôme
  // possible ensuite (modeRef passe à 'idle' AVANT l'abort, donc onend ne relance rien).
  useEffect(() => {
    enabledRef.current = enabled
    if (!supported) return

    if (!enabled) {
      clearTimeout(restartTimerRef.current)
      const wasManual = modeRef.current === 'manual'
      setMode('idle', 'idle')
      if (!wasManual) recognitionRef.current?.abort()
      return
    }

    // Le micro manuel est en cours (l'utilisateur a activé le mode mains libres en pleine
    // dictée) : on ne touche à rien, son onend appellera resumeIfNeeded() à sa fin.
    if (modeRef.current === 'manual') return
    resumeIfNeeded()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, supported])

  // Règle 3 : PAUSED obligatoire pendant que LUNA parle / une requête est en cours / le clavier
  // est utilisé. Reprise automatique dès que les trois conditions retombent.
  useEffect(() => {
    if (!supported) return
    const busy = isSpeaking || isSending || isTyping

    if (busy) {
      if (enabledRef.current && (modeRef.current === 'listening_wake' || modeRef.current === 'capturing')) {
        console.log('[useWakeWord] pause (occupé) — mode précédent :', modeRef.current)
        pausedFromRef.current = modeRef.current
        clearTimeout(restartTimerRef.current)
        setMode('paused', 'paused')
        recognitionRef.current?.stop()
      }
    } else if (enabledRef.current && modeRef.current === 'paused') {
      const target = pausedFromRef.current
      // isSpeaking vient tout juste de retomber à false : marge anti-écho de 400ms avant de
      // rouvrir le micro, même si la pause avait aussi d'autres causes (isSending/isTyping).
      console.log(`[useWakeWord] reprise après pause (délai anti-écho ${ANTI_ECHO_DELAY_MS}ms) →`, target)
      setMode(target, target === 'capturing' ? 'active' : 'listening-wake')
      scheduleStart(target, ANTI_ECHO_DELAY_MS)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSpeaking, isSending, isTyping])

  // Micro manuel (push-to-talk) : partage la même instance, jamais en parallèle du mode mains
  // libres (modeRef doit être 'idle' pour démarrer).
  const startManual = useCallback(() => {
    if (!supported || modeRef.current !== 'idle') return false
    const recognition = recognitionRef.current
    if (!recognition) return false
    try {
      // continuous:false (avant) faisait terminer la reconnaissance dès la première pause
      // naturelle dans la phrase (comportement connu des moteurs Web Speech en mode "single
      // utterance") — texte coupé avant la fin, bien avant les 5s du minuteur de silence déjà
      // prévu pour détecter la vraie fin de la phrase (armSilenceTimer). continuous:true laisse
      // le moteur continuer d'écouter à travers ces pauses ; c'est le minuteur (ou le clic pour
      // arrêter) qui décide de la fin, pas le moteur lui-même.
      recognition.continuous = true
      recognition.interimResults = true
      modeRef.current = 'manual'
      recognition.start()
      setManualListening(true)
      return true
    } catch (err) {
      modeRef.current = 'idle'
      setManualListening(false)
      if (err?.name !== 'InvalidStateError') callbacksRef.current.onError?.(err)
      return false
    }
  }, [supported])

  const stopManual = useCallback(() => {
    if (modeRef.current !== 'manual') return
    recognitionRef.current?.stop()
  }, [])

  return { supported, wakeState, manualListening, startManual, stopManual }
}
