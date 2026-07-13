import { useEffect } from 'react'
import { useBassilToastStore } from '../../store/bassilToastStore'

const AUTO_DISMISS_MS = 6000

// Notification de sécurité de BASSIL — jamais bloquante (pas de modale), glisse et disparaît
// seule, ou se ferme au clic. Monté une seule fois globalement (voir main.jsx) pour rester
// visible peu importe la page, déclenché depuis n'importe où via useBassilToastStore.
export default function BassilToast() {
  const toast = useBassilToastStore((s) => s.toast)
  const hideBassilToast = useBassilToastStore((s) => s.hideBassilToast)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(hideBassilToast, AUTO_DISMISS_MS)
    return () => clearTimeout(timer)
  }, [toast, hideBassilToast])

  if (!toast) return null

  return (
    <div
      className={`bassil-toast bassil-toast-${toast.severity}`}
      role="status"
      onClick={hideBassilToast}
    >
      <img
        src="/bassil.png"
        alt="BASSIL"
        className="bassil-toast-avatar"
        onError={(e) => {
          e.currentTarget.style.display = 'none'
        }}
      />
      <div className="bassil-toast-body">
        <span className="bassil-toast-title">
          {toast.severity === 'alert' ? '🛡️ BASSIL — Alerte' : '🛡️ BASSIL'}
        </span>
        <span className="bassil-toast-message">{toast.message}</span>
      </div>
    </div>
  )
}
