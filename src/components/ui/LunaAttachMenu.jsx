import { useEffect, useRef, useState } from 'react'

/**
 * Bouton rond "+" (devient "×" en tournant à 45° quand ouvert) + menu flottant, façon Claude/
 * ChatGPT. Composant autonome : ne connaît rien des fichiers/inputs réels, ne fait qu'exposer
 * des actions (props) — la logique de sélection/validation de fichier reste dans Luna.jsx,
 * seule source de vérité pour l'attachement en cours.
 */
export default function LunaAttachMenu({
  lang = 'fr',
  disabled = false,
  onTakePhoto,
  onAddPhotos,
  onAddFiles,
  onScreenCapture,
  onAddLink,
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const handleClickOutside = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false)
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const runAction = (action) => {
    setOpen(false)
    action?.()
  }

  const ITEMS = [
    { key: 'photo', icon: '📷', label: lang === 'en' ? 'Take a photo' : 'Prendre une photo', action: onTakePhoto },
    { key: 'photos', icon: '🖼️', label: lang === 'en' ? 'Add photos' : 'Ajouter des photos', action: onAddPhotos },
    { key: 'files', icon: '📄', label: lang === 'en' ? 'Add files' : 'Ajouter des fichiers', action: onAddFiles },
    onScreenCapture
      ? {
          key: 'screenshot',
          icon: '🖥️',
          label: lang === 'en' ? 'Take a screenshot' : "Faire une capture d'écran",
          action: onScreenCapture,
        }
      : null,
    { key: 'link', icon: '🌐', label: lang === 'en' ? 'Add a web link' : 'Ajouter un lien Internet', action: onAddLink },
  ].filter(Boolean)

  return (
    <div className="luna-add-wrap" ref={wrapRef}>
      {open && (
        <div className="luna-add-menu" role="menu">
          {ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              className="luna-add-menu-item"
              onClick={() => runAction(item.action)}
            >
              <span className="luna-add-menu-icon">{item.icon}</span>
              <span className="luna-add-menu-label">{item.label}</span>
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className={`luna-add-button${open ? ' open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        disabled={disabled}
        aria-label={lang === 'en' ? 'Add' : 'Ajouter'}
        aria-expanded={open}
        aria-haspopup="menu"
        title={lang === 'en' ? 'Add a photo, file, screenshot or link' : 'Ajouter une photo, un fichier, une capture ou un lien'}
      >
        +
      </button>
    </div>
  )
}
