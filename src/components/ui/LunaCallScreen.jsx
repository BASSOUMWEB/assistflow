import { useEffect, useRef, useState } from 'react'
import LunaAvatar from './LunaAvatar'

const LISTEN_SRC = '/luna-ecoute.mp4'
const SPEAK_SRC = '/luna-parle.mp4'

// En dev, Vite répond 200 avec index.html pour un fichier public absent : on vérifie donc le type
// MIME réel, pas seulement le code HTTP, pour savoir si la vidéo existe vraiment.
function useVideoAvailable(src) {
  const [available, setAvailable] = useState(null)
  useEffect(() => {
    let cancelled = false
    fetch(src, { method: 'HEAD' })
      .then((res) => {
        if (!cancelled) setAvailable(res.ok && (res.headers.get('content-type') ?? '').startsWith('video'))
      })
      .catch(() => {
        if (!cancelled) setAvailable(false)
      })
    return () => {
      cancelled = true
    }
  }, [src])
  return available
}

function LoopVideo({ src, active }) {
  const ref = useRef(null)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    if (active) {
      video.currentTime = 0
      video.play().catch(() => {})
    } else {
      video.pause()
    }
  }, [active])
  return (
    <video
      ref={ref}
      className={`luna-call-video${active ? ' is-active' : ''}`}
      src={src}
      loop
      muted
      playsInline
      preload="auto"
      autoPlay={active}
      aria-hidden="true"
    />
  )
}

/**
 * Écran d'appel plein écran de LUNA. Purement visuel : toute la logique (micro, envoi, voix,
 * historique) reste dans Luna.jsx, qui passe l'état et les callbacks en props. "Réduire" rend la
 * main au chat écrit existant.
 */
export default function LunaCallScreen({
  lang,
  speaking,
  thinking,
  listening,
  statusText,
  subtitle,
  micSupported,
  micDisabled,
  micError,
  voiceBlocked,
  onRetryUnlock,
  onMic,
  onMinimize,
  ideas,
  onPickIdea,
}) {
  const listenOk = useVideoAvailable(LISTEN_SRC)
  const speakOk = useVideoAvailable(SPEAK_SRC)
  const [ideasOpen, setIdeasOpen] = useState(false)
  const anyVideo = Boolean(listenOk || speakOk)
  // Une seule vidéo disponible : elle sert pour les deux états plutôt que de laisser un trou.
  const showSpeak = speakOk && (speaking || !listenOk)
  const showListen = listenOk && !showSpeak
  const en = lang === 'en'

  return (
    <div className="luna-call" role="dialog" aria-label={en ? 'Call with LUNA' : 'Appel avec LUNA'}>
      <div className="luna-call-top">
        <button type="button" className="luna-call-pill" onClick={onMinimize}>
          ⌄ {en ? 'Minimize' : 'Réduire'}
        </button>
        <button
          type="button"
          className="luna-call-pill"
          onClick={() => setIdeasOpen((v) => !v)}
          aria-expanded={ideasOpen}
        >
          ✦ {en ? 'Inspiration' : 'Inspiration'}
        </button>
      </div>

      {ideasOpen && (
        <div className="luna-call-ideas">
          {ideas.map((idea) => (
            <button
              type="button"
              key={idea}
              onClick={() => {
                setIdeasOpen(false)
                onPickIdea(idea)
              }}
            >
              {idea}
            </button>
          ))}
        </div>
      )}

      <div className={`luna-call-stage${speaking ? ' is-speaking' : ''}${listening ? ' is-listening' : ''}`}>
        {anyVideo ? (
          <>
            {listenOk && <LoopVideo src={LISTEN_SRC} active={showListen} />}
            {speakOk && <LoopVideo src={SPEAK_SRC} active={showSpeak} />}
          </>
        ) : (
          <LunaAvatar alt="LUNA" className="luna-call-placeholder" />
        )}
      </div>

      <p className="luna-call-status">{statusText}</p>

      <div className="luna-call-subtitles" aria-live="polite">
        {thinking ? <span className="luna-call-dots">…</span> : subtitle}
      </div>

      {micError && <p className="field-error luna-call-error">{micError}</p>}
      {voiceBlocked && (
        <button type="button" className="luna-voice-unlock-button" onClick={onRetryUnlock}>
          🔊 {en ? 'Enable voice' : 'Activer la voix'}
        </button>
      )}
      {!micSupported && (
        <p className="luna-call-note">
          {en
            ? 'Speech recognition is not supported by this browser — minimize to type instead.'
            : 'Reconnaissance vocale non supportée par ce navigateur — réduisez pour écrire au clavier.'}
        </p>
      )}

      <button
        type="button"
        className={`luna-call-mic${listening ? ' is-listening' : ''}`}
        onClick={onMic}
        disabled={micDisabled}
        aria-label={listening ? (en ? 'Stop' : 'Arrêter') : en ? 'Talk to LUNA' : 'Parler à LUNA'}
        aria-pressed={listening}
      >
        <svg viewBox="0 0 24 24" width="34" height="34" fill="currentColor" aria-hidden="true">
          <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z" />
        </svg>
      </button>
      {import.meta.env.DEV && !anyVideo && listenOk !== null && speakOk !== null && (
        <p className="luna-call-note">
          {en
            ? 'LUNA videos not added yet (luna-ecoute.mp4 / luna-parle.mp4 in /public).'
            : 'Vidéos de LUNA pas encore ajoutées (luna-ecoute.mp4 / luna-parle.mp4 dans /public).'}
        </p>
      )}
    </div>
  )
}
