import { useEffect, useState } from 'react'
import GlassCard from '../../components/ui/GlassCard'
import MagneticButton from '../../components/ui/MagneticButton'
import BackToLuna from '../../components/ui/BackToLuna'
import { supabase } from '../../lib/supabase'

const TIKTOK_CLIENT_KEY = import.meta.env.VITE_TIKTOK_CLIENT_KEY
const INSTAGRAM_CLIENT_ID = import.meta.env.VITE_INSTAGRAM_CLIENT_ID

// Le brouillon de réponse LUNA existe déjà en base (tiktok-suggest-reply, colonne reply_draft)
// mais reste MASQUÉ tant que la review TikTok "Login Kit + video.list" n'est pas passée : la
// vidéo de démo envoyée à TikTok ne doit montrer QUE les scopes demandés, rien d'autre (sinon la
// review est retardée). Repasser à true une fois l'app approuvée pour réactiver l'UI d'un coup.
const TIKTOK_COMMENTS_UI_ENABLED = false

function TikTokPanel() {
  const [connected, setConnected] = useState(null) // null = chargement, sinon booléen
  const [videos, setVideos] = useState([])
  const [loadingVideos, setLoadingVideos] = useState(false)
  const [message, setMessage] = useState(null)

  const loadConnectionStatus = () => {
    supabase.rpc('has_tiktok_connection').then(({ data }) => setConnected(Boolean(data)))
  }

  useEffect(() => {
    loadConnectionStatus()
  }, [])

  const handleConnect = () => {
    if (!TIKTOK_CLIENT_KEY) {
      setMessage(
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

  // Démonstration du scope video.list : liste les vidéos publiques du compte connecté — c'est
  // tout ce que la review TikTok (Login Kit + video.list) a besoin de voir fonctionner.
  const handleListVideos = async () => {
    setLoadingVideos(true)
    setMessage(null)
    const { data, error } = await supabase.functions.invoke('tiktok-list-videos', { body: {} })
    setLoadingVideos(false)
    if (error || data?.error) {
      setMessage(data?.error ?? 'Échec de la récupération des vidéos.')
      return
    }
    setVideos(data.videos ?? [])
    if (!data.videos?.length) setMessage('Aucune vidéo publique trouvée sur ce compte.')
  }

  return (
    <section className="settings-section">
      <h3>TikTok</h3>
      <p className="dashboard-note">Connectez votre compte TikTok (via l'API officielle Login Kit).</p>

      {connected === null && <p>Chargement…</p>}

      {connected === false && (
        <MagneticButton className="btn-primary" onClick={handleConnect}>
          Connecter mon compte TikTok
        </MagneticButton>
      )}

      {connected === true && (
        <>
          <p className="security-alert warning">🌙 Compte TikTok connecté.</p>
          <button type="button" className="connect-button" onClick={handleListVideos} disabled={loadingVideos}>
            {loadingVideos ? 'Chargement…' : 'Voir mes vidéos'}
          </button>
        </>
      )}

      {message && <p className="dashboard-note">{message}</p>}

      {videos.length > 0 && (
        <ul className="item-list">
          {videos.map((video) => (
            <li key={video.id}>
              <span>
                <strong>{video.title || 'Sans titre'}</strong>
              </span>
              <span>{video.create_time ? new Date(video.create_time * 1000).toLocaleDateString('fr-FR') : ''}</span>
            </li>
          ))}
        </ul>
      )}

      {TIKTOK_COMMENTS_UI_ENABLED && <TikTokCommentsPanel />}
    </section>
  )
}

// Réponse aux commentaires TikTok — gardé prêt mais désactivé (TIKTOK_COMMENTS_UI_ENABLED) tant
// que la review "Login Kit + video.list" n'est pas passée. Nécessitera de toute façon un accès
// TikTok Business/Content non encore obtenu pour lire les commentaires eux-mêmes (voir
// tiktok-sync-comments) — donc à réévaluer plus tard, pas juste à réactiver mécaniquement.
function TikTokCommentsPanel() {
  const [comments, setComments] = useState([])
  const [syncing, setSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState(null)
  const [draftingId, setDraftingId] = useState(null)
  const [copiedId, setCopiedId] = useState(null)

  const loadComments = () => {
    supabase
      .from('tiktok_comments')
      .select('id, video_id, author_username, text, posted_at, reply_draft')
      .order('posted_at', { ascending: false })
      .then(({ data }) => setComments(data ?? []))
  }

  useEffect(() => {
    loadComments()
  }, [])

  const handleSync = async () => {
    setSyncing(true)
    setSyncMessage(null)
    const { data, error } = await supabase.functions.invoke('tiktok-sync-comments', { body: {} })
    setSyncing(false)
    if (error || data?.error) {
      setSyncMessage(data?.error ?? 'Échec de la synchronisation.')
      return
    }
    setSyncMessage(`Synchronisation terminée : ${data.commentsSynced ?? 0} commentaire(s).`)
    loadComments()
  }

  // LUNA rédige une suggestion de réponse — l'API publique TikTok ne permet pas de publier
  // automatiquement, donc l'utilisateur copie/colle sur TikTok en un clic.
  const handleSuggestReply = async (commentId) => {
    setDraftingId(commentId)
    const { data, error } = await supabase.functions.invoke('tiktok-suggest-reply', { body: { commentId } })
    setDraftingId(null)
    if (error || data?.error) {
      setSyncMessage(data?.error ?? 'La suggestion a échoué.')
      return
    }
    setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, reply_draft: data.draft } : c)))
  }

  const handleCopyDraft = async (commentId, text) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(commentId)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      setSyncMessage('Copie impossible — sélectionnez et copiez le texte manuellement.')
    }
  }

  return (
    <>
      <button type="button" className="connect-button" onClick={handleSync} disabled={syncing}>
        {syncing ? 'Synchronisation…' : 'Synchroniser mes commentaires'}
      </button>

      {syncMessage && <p className="dashboard-note">{syncMessage}</p>}

      {comments.length === 0 ? (
        <p className="dashboard-note">Aucun commentaire synchronisé pour le moment.</p>
      ) : (
        <ul className="item-list comment-list">
          {comments.map((comment) => (
            <li key={comment.id} className="comment-item">
              <div className="comment-row">
                <span>
                  <strong>@{comment.author_username ?? 'inconnu'}</strong> — {comment.text}
                </span>
                <span>{comment.posted_at ? new Date(comment.posted_at).toLocaleDateString('fr-FR') : ''}</span>
              </div>

              {comment.reply_draft ? (
                <div className="comment-reply-draft">
                  <p>💜 {comment.reply_draft}</p>
                  <div className="comment-reply-actions">
                    <button type="button" onClick={() => handleCopyDraft(comment.id, comment.reply_draft)}>
                      {copiedId === comment.id ? 'Copié ✓' : 'Copier'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSuggestReply(comment.id)}
                      disabled={draftingId === comment.id}
                    >
                      Régénérer
                    </button>
                  </div>
                  <p className="dashboard-note">
                    Colle cette réponse directement sous le commentaire sur TikTok — la publication automatique
                    n'est pas encore possible (API TikTok non ouverte à cet usage).
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  className="comment-suggest-button"
                  onClick={() => handleSuggestReply(comment.id)}
                  disabled={draftingId === comment.id}
                >
                  {draftingId === comment.id ? 'LUNA rédige…' : '💜 Suggérer une réponse'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function InstagramPanel() {
  const [connected, setConnected] = useState(null)
  const [comments, setComments] = useState([])
  const [syncing, setSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState(null)
  const [draftingId, setDraftingId] = useState(null)
  const [publishingId, setPublishingId] = useState(null)

  const loadConnectionStatus = () => {
    supabase.rpc('has_instagram_connection').then(({ data }) => setConnected(Boolean(data)))
  }

  const loadComments = () => {
    supabase
      .from('instagram_comments')
      .select('id, media_id, author_username, text, posted_at, reply_text, replied')
      .order('posted_at', { ascending: false })
      .then(({ data }) => setComments(data ?? []))
  }

  useEffect(() => {
    loadConnectionStatus()
    loadComments()
  }, [])

  const handleConnect = () => {
    if (!INSTAGRAM_CLIENT_ID) {
      setSyncMessage(
        "Instagram n'est pas encore configuré (VITE_INSTAGRAM_CLIENT_ID manquant) — voir le rapport de mise en place."
      )
      return
    }
    const redirectUri = `${window.location.origin}/auth/instagram/callback`
    const params = new URLSearchParams({
      client_id: INSTAGRAM_CLIENT_ID,
      scope: 'instagram_business_basic,instagram_business_manage_comments',
      response_type: 'code',
      redirect_uri: redirectUri,
    })
    window.location.href = `https://www.instagram.com/oauth/authorize?${params.toString()}`
  }

  const handleSync = async () => {
    setSyncing(true)
    setSyncMessage(null)
    const { data, error } = await supabase.functions.invoke('instagram-sync-comments', { body: {} })
    setSyncing(false)
    if (error || data?.error) {
      setSyncMessage(data?.error ?? 'Échec de la synchronisation.')
      return
    }
    setSyncMessage(`Synchronisation terminée : ${data.commentsSynced ?? 0} commentaire(s).`)
    loadComments()
  }

  const handleSuggestReply = async (commentId) => {
    setDraftingId(commentId)
    const { data, error } = await supabase.functions.invoke('instagram-suggest-reply', { body: { commentId } })
    setDraftingId(null)
    if (error || data?.error) {
      setSyncMessage(data?.error ?? 'La suggestion a échoué.')
      return
    }
    setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, reply_text: data.draft } : c)))
  }

  // Instagram, contrairement à TikTok, autorise la publication directe d'une réponse
  // (scope instagram_business_manage_comments) — pas besoin de copier/coller.
  const handlePublishReply = async (commentId, replyText) => {
    setPublishingId(commentId)
    const { data, error } = await supabase.functions.invoke('instagram-reply-comment', {
      body: { commentId, replyText },
    })
    setPublishingId(null)
    if (error || data?.error) {
      setSyncMessage(data?.error ?? 'La publication a échoué.')
      return
    }
    setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, replied: true } : c)))
  }

  return (
    <section className="settings-section">
      <h3>Instagram</h3>
      <p className="dashboard-note">
        Connectez votre compte Instagram professionnel pour retrouver ici les commentaires de vos publications et
        laisser LUNA y répondre directement.
      </p>

      {connected === null && <p>Chargement…</p>}

      {connected === false && (
        <MagneticButton className="btn-primary" onClick={handleConnect}>
          Connecter mon compte Instagram
        </MagneticButton>
      )}

      {connected === true && (
        <>
          <p className="security-alert warning">🌙 Compte Instagram connecté.</p>
          <button type="button" className="connect-button" onClick={handleSync} disabled={syncing}>
            {syncing ? 'Synchronisation…' : 'Synchroniser mes commentaires'}
          </button>
        </>
      )}

      {syncMessage && <p className="dashboard-note">{syncMessage}</p>}

      {comments.length === 0 ? (
        <p className="dashboard-note">Aucun commentaire synchronisé pour le moment.</p>
      ) : (
        <ul className="item-list comment-list">
          {comments.map((comment) => (
            <li key={comment.id} className="comment-item">
              <div className="comment-row">
                <span>
                  <strong>@{comment.author_username ?? 'inconnu'}</strong> — {comment.text}
                </span>
                <span>{comment.posted_at ? new Date(comment.posted_at).toLocaleDateString('fr-FR') : ''}</span>
              </div>

              {comment.replied ? (
                <p className="dashboard-note">✅ Réponse publiée : {comment.reply_text}</p>
              ) : comment.reply_text ? (
                <div className="comment-reply-draft">
                  <p>💜 {comment.reply_text}</p>
                  <div className="comment-reply-actions">
                    <button
                      type="button"
                      onClick={() => handlePublishReply(comment.id, comment.reply_text)}
                      disabled={publishingId === comment.id}
                    >
                      {publishingId === comment.id ? 'Publication…' : 'Publier'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSuggestReply(comment.id)}
                      disabled={draftingId === comment.id}
                    >
                      Régénérer
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="comment-suggest-button"
                  onClick={() => handleSuggestReply(comment.id)}
                  disabled={draftingId === comment.id}
                >
                  {draftingId === comment.id ? 'LUNA rédige…' : '💜 Suggérer une réponse'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function Comments() {
  return (
    <GlassCard className="dashboard-panel">
      <div className="dashboard-panel-header">
        <div className="dashboard-panel-title">
          <BackToLuna />
          <h2>Commentaires</h2>
        </div>
      </div>
      <TikTokPanel />
      <InstagramPanel />
    </GlassCard>
  )
}
