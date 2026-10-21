import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import GlassCard from '../components/ui/GlassCard'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'
import LunaAvatar from '../components/ui/LunaAvatar'

// Page de retour après l'autorisation Instagram : Instagram redirige ici avec ?code=... dans
// l'URL. On échange ce code contre un token via l'Edge Function (jamais côté client — le
// client_secret ne doit jamais quitter le serveur), puis on renvoie vers Commentaires.
export default function InstagramCallback() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const session = useAuthStore((s) => s.session)
  const [status, setStatus] = useState('loading') // 'loading' | 'success' | 'error'
  const [errorMessage, setErrorMessage] = useState(null)

  useEffect(() => {
    if (!session) return
    const code = searchParams.get('code')
    const instagramError = searchParams.get('error')

    if (instagramError) {
      setStatus('error')
      setErrorMessage(searchParams.get('error_description') || instagramError)
      return
    }
    if (!code) {
      setStatus('error')
      setErrorMessage('Code Instagram manquant dans la redirection.')
      return
    }

    supabase.functions
      .invoke('instagram-oauth-callback', {
        body: { code, redirectUri: `${window.location.origin}/auth/instagram/callback` },
      })
      .then(({ data, error }) => {
        if (error || data?.error) {
          console.error('[InstagramCallback] échec de connexion :', error ?? data?.error)
          setStatus('error')
          setErrorMessage(data?.error ?? "La connexion Instagram a échoué.")
          return
        }
        setStatus('success')
        setTimeout(() => navigate('/dashboard/commentaires', { replace: true }), 1500)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session])

  return (
    <div className="auth-page">
      <LunaAvatar alt="LUNA" className="auth-mini-luna" />
      <GlassCard className="auth-card">
        <h2 className="text-3d">Connexion Instagram</h2>
        {status === 'loading' && <p className="dashboard-note">Connexion en cours…</p>}
        {status === 'success' && (
          <p className="security-alert warning">🌙 Compte Instagram connecté ! Redirection…</p>
        )}
        {status === 'error' && (
          <>
            <p className="auth-error">{errorMessage}</p>
            <button type="button" className="connect-button" onClick={() => navigate('/dashboard/commentaires')}>
              Retour à Commentaires
            </button>
          </>
        )}
      </GlassCard>
    </div>
  )
}
