import { useEffect, useState } from 'react'
import { useLunaVoice } from '../../hooks/useLunaVoice'

export default function OfflineNotice() {
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && !navigator.onLine)
  const { speak } = useLunaVoice()

  useEffect(() => {
    const handleOffline = () => {
      setOffline(true)
      speak('Je reviens dans un instant.')
    }
    const handleOnline = () => setOffline(false)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    return () => {
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!offline) return null

  return (
    <div className="offline-banner">
      🌙 Connexion perdue — LUNA reste disponible avec vos dernières données, la synchronisation reprendra
      automatiquement dès le retour du réseau.
    </div>
  )
}
