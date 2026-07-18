import { useEffect, useState } from 'react'
import GlassCard from '../../components/ui/GlassCard'
import MagneticButton from '../../components/ui/MagneticButton'
import BackToLuna from '../../components/ui/BackToLuna'
import { supabase } from '../../lib/supabase'

const TIKTOK_CLIENT_KEY = import.meta.env.VITE_TIKTOK_CLIENT_KEY

export default function Comments() {
  const [connected, setConnected] = useState(null) // null = chargement, sinon booléen
  const [comments, setComments] = useState([])
  const [syncing, setSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState(null)

  const loadConnectionStatus = () => {
    supabase.rpc('has_tiktok_connection').then(({ data }) => setConnected(Boolean(data)))
  }

  const loadComments = () => {
    supabase
      .from('tiktok_comments')
      .select('id, video_id, author_username, text, posted_at')
      .order('posted_at', { ascending: false })
      .then(({ data }) => setComments(data ?? []))
  }

  useEffect(() => {
    loadConnectionStatus()
    loadComments()
  }, [])

  const handleConnect = () => {
    if (!TIKTOK_CLIENT_KEY) {
      setSyncMessage(
        "TikTok n'est pas encore configuré (VITE_TIKTOK_CLIENT_KEY manquant) — voir le rapport de mise en place."
      )
      return
    }
    const redirectUri = `${window.location.origin}/auth/tiktok/callback`
    const params = new URLSearchParams({
      client_key: TIKTOK_CLIENT_KEY,
      scope: 'user.info.basic,video.list',
      response_type: 'code',
      redirect_uri: redirectUri,
      state: crypto.randomUUID(),
    })
    window.location.href = `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`
  }

  const handleSync = async () => {
    setSyncing(true)
    setSyncMessage(null)
    const { data, error } = await supabase.functions.invoke('tiktok-sync-comments', { body: {} })
    setSyncing(false)
    if (error || data?.error) {
      setSyncMessage(data?.error ?? "Échec de la synchronisation.")
      return
    }
    setSyncMessage(`Synchronisation terminée : ${data.commentsSynced ?? 0} commentaire(s).`)
    loadComments()
  }

  return (
    <GlassCard className="dashboard-panel">
      <div className="dashboard-panel-header">
        <div className="dashboard-panel-title">
          <BackToLuna />
          <h2>Commentaires</h2>
        </div>
      </div>
      <p className="dashboard-note">
        Connectez votre compte TikTok (via l'API officielle) pour retrouver ici les commentaires des vidéos que
        vous autorisez, et laissez LUNA vous aider à y répondre.
      </p>

      {connected === null && <p>Chargement…</p>}

      {connected === false && (
        <MagneticButton className="btn-primary" onClick={handleConnect}>
          Connecter mon compte TikTok
        </MagneticButton>
      )}

      {connected === true && (
        <>
          <p className="security-alert warning">🌙 Compte TikTok connecté.</p>
          <button type="button" className="connect-button" onClick={handleSync} disabled={syncing}>
            {syncing ? 'Synchronisation…' : 'Synchroniser mes commentaires'}
          </button>
        </>
      )}

      {syncMessage && <p className="dashboard-note">{syncMessage}</p>}

      {comments.length === 0 ? (
        <p className="dashboard-note">Aucun commentaire synchronisé pour le moment.</p>
      ) : (
        <ul className="item-list">
          {comments.map((comment) => (
            <li key={comment.id}>
              <span>
                <strong>@{comment.author_username ?? 'inconnu'}</strong> — {comment.text}
              </span>
              <span>{comment.posted_at ? new Date(comment.posted_at).toLocaleDateString('fr-FR') : ''}</span>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  )
}
