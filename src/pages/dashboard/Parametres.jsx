import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import GlassCard from '../../components/ui/GlassCard'
import MagneticButton from '../../components/ui/MagneticButton'
import UsageWidget from '../../components/ui/UsageWidget'
import BassilReport from '../../components/ui/BassilReport'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { useLanguage } from '../../i18n/LanguageContext'
import { validateEmail, validatePassword } from '../../utils/validation'
import { excludeMaleVoices } from '../../utils/voiceGender'
import useTheme from '../../hooks/useTheme'
import { PRICING_PLANS } from '../../data/services'

const PLAN_LABELS = { free: 'Gratuit', starter: 'Starter', pro: 'Pro', business: 'Business' }
const ACCENT_SWATCHES = [
  { id: 'purple', label: 'Noir & blanc', color: '#808080' },
  { id: 'blue', label: 'Gris', color: '#999999' },
  { id: 'pink', label: 'Argent', color: '#b3b3b3' },
  { id: 'emerald', label: 'Graphite', color: '#666666' },
  { id: 'gold', label: 'Perle', color: '#cccccc' },
]
const AGE_OPTIONS = [
  { value: '', label: 'Non renseigné' },
  { value: 'under13', label: 'Moins de 13 ans' },
  { value: '13-17', label: '13-17 ans' },
  { value: '18plus', label: '18 ans et plus' },
]

const DATA_TABLES = [
  'profiles',
  'notes',
  'luna_tasks',
  'appointments',
  'luna_opportunities',
  'luna_memory',
  'luna_conversations',
  'luna_preferences',
  'luna_contacts',
  'luna_reminders',
  'bassil_memories',
  'bassil_conversations',
]

export default function Parametres() {
  const navigate = useNavigate()
  const session = useAuthStore((s) => s.session)
  const profile = useAuthStore((s) => s.profile)
  const signOut = useAuthStore((s) => s.signOut)
  const fetchProfile = useAuthStore((s) => s.fetchProfile)
  const { lang, setLang } = useLanguage()
  const { theme, setTheme } = useTheme()

  const [firstName, setFirstName] = useState(profile?.first_name ?? '')
  const [email, setEmail] = useState(session?.user?.email ?? '')
  const [mode, setMode] = useState(profile?.mode ?? 'amie')
  const [newPassword, setNewPassword] = useState('')
  const [profileStatus, setProfileStatus] = useState(null)
  const [profileError, setProfileError] = useState(null)
  const [avatarUploading, setAvatarUploading] = useState(false)

  const [bookingSlug, setBookingSlug] = useState(profile?.booking_slug ?? '')
  const [businessName, setBusinessName] = useState(profile?.business_name ?? '')
  const [bookingEnabled, setBookingEnabled] = useState(profile?.booking_enabled ?? false)
  const [bookingSaving, setBookingSaving] = useState(false)
  const [bookingStatus, setBookingStatus] = useState(null)
  const [bookingError, setBookingError] = useState(null)

  const [voices, setVoices] = useState([])
  const [selectedVoice, setSelectedVoice] = useState(localStorage.getItem('assistflow_voice_name') ?? '')
  const [exporting, setExporting] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  const [memoryEnabled, setMemoryEnabled] = useState(true)
  const [clearAllConfirm, setClearAllConfirm] = useState(false)

  const [bassilMemories, setBassilMemories] = useState([])
  const [bassilClearAllConfirm, setBassilClearAllConfirm] = useState(false)

  const [accentColor, setAccentColor] = useState(localStorage.getItem('assistflow_accent') ?? 'purple')
  const [notifEmails, setNotifEmails] = useState(true)
  const [notifBassilAlerts, setNotifBassilAlerts] = useState(true)
  const [ageRange, setAgeRange] = useState('')
  const [showBenefits, setShowBenefits] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [restoreMessage, setRestoreMessage] = useState(null)

  useEffect(() => {
    if (!session?.user?.id) return
    supabase
      .from('user_settings')
      .select('memory_enabled, accent_color, notif_emails, notif_bassil_alerts, age_range')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        setMemoryEnabled(data?.memory_enabled ?? true)
        setAccentColor(data?.accent_color ?? 'purple')
        setNotifEmails(data?.notif_emails ?? true)
        setNotifBassilAlerts(data?.notif_bassil_alerts ?? true)
        setAgeRange(data?.age_range ?? '')
      })
  }, [session?.user?.id])

  // Ouvert depuis le menu avatar (ex. /dashboard/parametres#mon-utilisation) : on scrolle
  // jusqu'à la bonne section plutôt que de laisser l'utilisateur en haut de la page.
  useEffect(() => {
    if (!window.location.hash) return
    const el = document.getElementById(window.location.hash.slice(1))
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const handleMemoryToggle = async () => {
    const next = !memoryEnabled
    setMemoryEnabled(next)
    await supabase
      .from('user_settings')
      .upsert({ user_id: session.user.id, memory_enabled: next }, { onConflict: 'user_id' })
  }

  const handleClearAllMemories = async () => {
    setClearAllConfirm(false)
    await supabase.from('luna_memory').delete().eq('user_id', session.user.id)
  }

  const handleAccentChange = async (color) => {
    setAccentColor(color)
    document.documentElement.dataset.accent = color
    localStorage.setItem('assistflow_accent', color)
    await supabase.from('user_settings').upsert({ user_id: session.user.id, accent_color: color }, { onConflict: 'user_id' })
  }

  const handleNotifToggle = async (field, current, setter) => {
    const next = !current
    setter(next)
    await supabase.from('user_settings').upsert({ user_id: session.user.id, [field]: next }, { onConflict: 'user_id' })
  }

  const handleAgeChange = async (value) => {
    setAgeRange(value)
    await supabase
      .from('user_settings')
      .upsert({ user_id: session.user.id, age_range: value || null }, { onConflict: 'user_id' })
  }

  const handleRestorePurchases = async () => {
    setRestoring(true)
    setRestoreMessage(null)
    await fetchProfile()
    const currentPlan = useAuthStore.getState().profile?.plan ?? 'free'
    setRestoreMessage(`Statut vérifié : vous êtes sur le plan ${PLAN_LABELS[currentPlan] ?? currentPlan}.`)
    setRestoring(false)
  }

  const loadBassilMemories = () => {
    supabase
      .from('bassil_memories')
      .select('id, category, memory, created_at')
      .order('created_at', { ascending: false })
      .then(({ data }) => setBassilMemories(data ?? []))
  }

  useEffect(() => {
    loadBassilMemories()
  }, [])

  const handleDeleteBassilMemory = async (id) => {
    setBassilMemories((prev) => prev.filter((m) => m.id !== id))
    await supabase.from('bassil_memories').delete().eq('id', id)
  }

  const handleClearAllBassilMemories = async () => {
    setBassilClearAllConfirm(false)
    setBassilMemories([])
    await supabase.from('bassil_memories').delete().eq('user_id', session.user.id)
  }

  useEffect(() => {
    if (!window.speechSynthesis) return
    // LUNA ne doit jamais parler avec une voix masculine — on exclut les voix masculines connues
    // de la liste proposée elle-même, pour qu'il soit impossible d'en choisir une par erreur ici.
    const loadVoices = () =>
      setVoices(
        excludeMaleVoices(
          window.speechSynthesis.getVoices().filter((v) => v.lang?.startsWith('fr') || v.lang?.startsWith('en'))
        )
      )
    loadVoices()
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices)
    const retryTimers = [300, 1000, 2500, 5000].map((delay) => setTimeout(loadVoices, delay))
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices)
      retryTimers.forEach(clearTimeout)
    }
  }, [])

  const handleVoiceChange = (name) => {
    setSelectedVoice(name)
    localStorage.setItem('assistflow_voice_name', name)
  }

  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0]
    if (!file || !session?.user?.id) return
    setAvatarUploading(true)
    const path = `${session.user.id}/avatar.${file.name.split('.').pop()}`
    const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
    if (!error) {
      const { data } = supabase.storage.from('avatars').getPublicUrl(path)
      await supabase.from('profiles').update({ avatar_url: data.publicUrl }).eq('id', session.user.id)
      await fetchProfile()
    }
    setAvatarUploading(false)
  }

  const handleProfileSubmit = async (event) => {
    event.preventDefault()
    setProfileError(null)
    setProfileStatus(null)

    if (!firstName.trim()) {
      setProfileError('Prénom requis.')
      return
    }
    const emailError = validateEmail(email)
    if (emailError) {
      setProfileError(emailError)
      return
    }
    if (newPassword && validatePassword(newPassword)) {
      setProfileError(validatePassword(newPassword))
      return
    }

    // upsert plutôt qu'update : filet de sécurité pour d'éventuels comptes déjà touchés par le
    // bug corrigé dans authStore.signUp (ligne profiles jamais créée) — un update sur une ligne
    // inexistante ne fait rien silencieusement, alors qu'un upsert la crée si besoin.
    await supabase
      .from('profiles')
      .upsert({ id: session.user.id, first_name: firstName, mode }, { onConflict: 'id' })
    await fetchProfile()

    if (email !== session.user.email) {
      await supabase.auth.updateUser({ email })
      setProfileStatus("Profil mis à jour. Vérifiez votre nouvel email pour confirmer le changement d'adresse.")
    } else {
      setProfileStatus('Profil mis à jour.')
    }

    if (newPassword) {
      await supabase.auth.updateUser({ password: newPassword })
      setNewPassword('')
      setProfileStatus((prev) => `${prev ?? 'Profil mis à jour.'} Mot de passe modifié.`)
    }
  }

  const slugify = (value) =>
    value
      .toLowerCase()
      .trim()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')

  const handleSaveBooking = async (event) => {
    event.preventDefault()
    setBookingError(null)
    setBookingStatus(null)
    const slug = slugify(bookingSlug || businessName)
    if (!slug) {
      setBookingError('Renseigne un nom de commerce ou une adresse.')
      return
    }
    setBookingSaving(true)
    const { error } = await supabase
      .from('profiles')
      .update({ booking_slug: slug, business_name: businessName || null, booking_enabled: bookingEnabled })
      .eq('id', session.user.id)
    setBookingSaving(false)
    if (error) {
      setBookingError(
        error.code === '23505' ? 'Cette adresse est déjà prise, choisis-en une autre.' : "Échec de l'enregistrement."
      )
      return
    }
    setBookingSlug(slug)
    setBookingStatus('Enregistré !')
    await fetchProfile()
  }

  const handleExport = async () => {
    setExporting(true)
    const userId = session.user.id
    const results = {}
    for (const table of DATA_TABLES) {
      const { data } = await supabase.from(table).select('*').eq(table === 'profiles' ? 'id' : 'user_id', userId)
      results[table] = data ?? []
    }
    const blob = new Blob([JSON.stringify(results, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'assistflow-mes-donnees.json'
    a.click()
    URL.revokeObjectURL(url)
    setExporting(false)
  }

  const handleDelete = async () => {
    setDeleting(true)
    setDeleteError(null)
    const { error } = await supabase.functions.invoke('delete-account', { body: {} })
    if (error) {
      setDeleteError('La suppression a échoué. Réessayez ou contactez le support.')
      setDeleting(false)
      return
    }
    await signOut()
    navigate('/')
  }

  return (
    <GlassCard className="dashboard-panel">
      <h2>Paramètres</h2>

      <section className="settings-section">
        <h3>Mon profil</h3>
        <div className="profile-avatar-row">
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="Photo de profil" className="profile-avatar" />
          ) : (
            <span className="profile-avatar profile-avatar-initial" role="img" aria-label="Photo de profil">
              {(firstName || profile?.first_name || '?').slice(0, 1).toUpperCase()}
            </span>
          )}
          <label className="profile-avatar-upload">
            {avatarUploading ? 'Envoi…' : 'Changer la photo'}
            <input type="file" accept="image/*" onChange={handleAvatarChange} hidden />
          </label>
        </div>
        <form className="contact-form" onSubmit={handleProfileSubmit}>
          <label>
            Prénom
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
          </label>
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>
            Nouveau mot de passe (optionnel)
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Laisser vide pour ne pas changer"
            />
          </label>
          <div className="mode-choice">
            <button type="button" className={mode === 'amie' ? 'active' : ''} onClick={() => setMode('amie')}>
              Amie personnelle
            </button>
            <button
              type="button"
              className={mode === 'business' ? 'active' : ''}
              onClick={() => setMode('business')}
            >
              Assistant business
            </button>
          </div>
          {profileError && <p className="field-error">{profileError}</p>}
          {profileStatus && <p className="security-alert warning">{profileStatus}</p>}
          <MagneticButton type="submit" className="btn-primary">
            ENREGISTRER
          </MagneticButton>
        </form>
      </section>

      <section className="settings-section">
        <h3>Abonnement</h3>
        <div className="plan-current-row">
          <span className={`plan-badge plan-${profile?.plan ?? 'free'}`}>
            {PLAN_LABELS[profile?.plan ?? 'free'] ?? 'Gratuit'}
          </span>
        </div>
        <div className="settings-actions-row">
          <Link to="/tarifs" className="connect-button">
            Gérer mon abonnement
          </Link>
          {(profile?.plan === 'pro' || profile?.plan === 'business') && (
            <button type="button" className="connect-button" onClick={() => setShowBenefits((v) => !v)}>
              {showBenefits ? 'Masquer les avantages' : 'Voir les avantages inclus'}
            </button>
          )}
        </div>
        {showBenefits &&
          (() => {
            const plans = PRICING_PLANS[lang] ?? PRICING_PLANS.fr
            const currentPlanData = plans.find((p) => p.id === profile?.plan)
            return currentPlanData ? (
              <ul className="pricing-features settings-plan-features">
                {currentPlanData.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            ) : null
          })()}
      </section>

      <section className="settings-section">
        <h3>Restaurer mes achats</h3>
        <p className="dashboard-note">
          Si vous venez d'activer un paiement et que votre plan ne s'affiche pas encore correctement, revérifiez
          votre statut réel.
        </p>
        <button type="button" className="connect-button" onClick={handleRestorePurchases} disabled={restoring}>
          {restoring ? 'Vérification…' : 'Restaurer mes achats'}
        </button>
        {restoreMessage && <p className="security-alert warning">{restoreMessage}</p>}
      </section>

      <section className="settings-section" id="mon-utilisation">
        <h3>Mon utilisation</h3>
        <UsageWidget />
      </section>

      <section className="settings-section" id="rapports-bassil">
        <h3>Rapports de BASSIL</h3>
        <BassilReport />
      </section>

      <section className="settings-section">
        <h3>Réservations en ligne (pro)</h3>
        <p className="dashboard-note">
          Active une page publique où tes clients réservent directement avec LUNA, sans créer de compte — la
          réservation arrive dans "Rendez-vous", à toi de la confirmer.
        </p>
        <form className="contact-form" onSubmit={handleSaveBooking}>
          <label>
            Nom du commerce
            <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Ex : Le Baobab" />
          </label>
          <label>
            Adresse de la page
            <input value={bookingSlug} onChange={(e) => setBookingSlug(e.target.value)} placeholder="ex : le-baobab" />
          </label>
          <label className="memory-toggle-row">
            <span className={`toggle-switch ${bookingEnabled ? 'on' : ''}`} onClick={() => setBookingEnabled((v) => !v)}>
              <span className="toggle-knob" />
            </span>
            <span>{bookingEnabled ? 'Page de réservation active' : 'Page de réservation désactivée'}</span>
          </label>
          {bookingError && <p className="field-error">{bookingError}</p>}
          {bookingStatus && <p className="security-alert warning">{bookingStatus}</p>}
          <MagneticButton type="submit" className="btn-primary" disabled={bookingSaving}>
            {bookingSaving ? 'Enregistrement…' : 'ENREGISTRER'}
          </MagneticButton>
        </form>
        {profile?.booking_enabled && profile?.booking_slug && (
          <p className="dashboard-note">
            Lien à partager :{' '}
            <a href={`/r/${profile.booking_slug}`} target="_blank" rel="noreferrer">
              {typeof window !== 'undefined' ? window.location.origin : ''}/r/{profile.booking_slug}
            </a>
          </p>
        )}
      </section>

      <section className="settings-section">
        <h3>Langue</h3>
        <select value={lang} onChange={(e) => setLang(e.target.value)}>
          <option value="fr">Français</option>
          <option value="en">English</option>
        </select>
      </section>

      <section className="settings-section">
        <h3>Voix de LUNA</h3>
        <select value={selectedVoice} onChange={(e) => handleVoiceChange(e.target.value)}>
          <option value="">Automatique</option>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name} ({v.lang})
            </option>
          ))}
        </select>
      </section>

      <section className="settings-section">
        <h3>Thème</h3>
        <div className="theme-choice" role="group" aria-label="Thème">
          <button
            type="button"
            className={theme === 'light' ? 'active' : ''}
            aria-pressed={theme === 'light'}
            onClick={() => setTheme('light')}
          >
            ☀️ Blanc
          </button>
          <button
            type="button"
            className={theme === 'dark' ? 'active' : ''}
            aria-pressed={theme === 'dark'}
            onClick={() => setTheme('dark')}
          >
            🌙 Sombre
          </button>
        </div>
        <p className="dashboard-note">Le mode blanc est le mode par défaut. Ton choix est conservé sur cet appareil.</p>
      </section>

      {/* Masquée : la palette est désormais unique (bleu électrique + cyan). Logique conservée pour
          ne rien supprimer ; l'ancien choix de couleur n'a plus d'effet visuel. */}
      <section className="settings-section" hidden>
        <h3>Couleur d'accentuation</h3>
        <div className="accent-swatches">
          {ACCENT_SWATCHES.map((swatch) => (
            <button
              key={swatch.id}
              type="button"
              className={`accent-swatch${accentColor === swatch.id ? ' active' : ''}`}
              style={{ background: swatch.color }}
              onClick={() => handleAccentChange(swatch.id)}
              aria-label={swatch.label}
              title={swatch.label}
            />
          ))}
        </div>
      </section>

      <section className="settings-section">
        <h3>Notifications</h3>
        <label className="memory-toggle-row">
          <span
            className={`toggle-switch ${notifEmails ? 'on' : ''}`}
            onClick={() => handleNotifToggle('notif_emails', notifEmails, setNotifEmails)}
          >
            <span className="toggle-knob" />
          </span>
          <span>Recevoir des emails d'ASSISTFLOW (nouveautés, offres)</span>
        </label>
        <label className="memory-toggle-row">
          <span
            className={`toggle-switch ${notifBassilAlerts ? 'on' : ''}`}
            onClick={() => handleNotifToggle('notif_bassil_alerts', notifBassilAlerts, setNotifBassilAlerts)}
          >
            <span className="toggle-knob" />
          </span>
          <span>Alertes de sécurité BASSIL</span>
        </label>
        <p className="dashboard-note">Fortement recommandé de ne pas désactiver les alertes de sécurité BASSIL.</p>
      </section>

      <section className="settings-section">
        <h3>Mon âge</h3>
        <p className="dashboard-note">
          Permet à LUNA d'adapter son langage et de rester prudente sur les sujets sensibles. Jamais partagé
          publiquement.
        </p>
        <select value={ageRange} onChange={(e) => handleAgeChange(e.target.value)}>
          {AGE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </section>

      <section className="settings-section">
        <h3>Mémoire de LUNA</h3>
        <label className="memory-toggle-row">
          <span className={`toggle-switch ${memoryEnabled ? 'on' : ''}`} onClick={handleMemoryToggle}>
            <span className="toggle-knob" />
          </span>
          <span>{memoryEnabled ? 'Mémoire activée' : 'Mémoire désactivée'}</span>
        </label>
        <p className="dashboard-note">
          {memoryEnabled
            ? 'LUNA enregistre et utilise ses souvenirs sur vous pendant vos conversations.'
            : "LUNA ne lit ni n'écrit aucun souvenir pendant vos conversations."}
        </p>

        {/* Volontairement AUCUN détail des souvenirs stockés ici (ni catégorie ni contenu) —
            uniquement le toggle ci-dessus et l'effacement total ci-dessous. */}
        {!clearAllConfirm && (
          <button type="button" className="danger-button" onClick={() => setClearAllConfirm(true)}>
            Effacer toute la mémoire de LUNA
          </button>
        )}
        {clearAllConfirm && (
          <div className="danger-confirm">
            <p>Effacer tous vos souvenirs ? Cette action est irréversible.</p>
            <div className="danger-confirm-actions">
              <MagneticButton className="btn-primary" onClick={handleClearAllMemories}>
                OUI, TOUT EFFACER
              </MagneticButton>
              <button type="button" onClick={() => setClearAllConfirm(false)}>
                Annuler
              </button>
            </div>
          </div>
        )}

        <h4 className="settings-subtitle">Ce que BASSIL sait de vous</h4>
        <p className="dashboard-note">
          Mémoire séparée de celle de LUNA — uniquement les problèmes signalés, questions sur le site et
          préférences d'aide, jamais votre vie personnelle.
        </p>
        {bassilMemories.length === 0 ? (
          <p className="dashboard-note">Aucun souvenir enregistré pour le moment.</p>
        ) : (
          <div className="memory-list">
            {bassilMemories.map((memory) => (
              <div key={memory.id} className="memory-card">
                <span className="memory-category">{memory.category}</span>
                <span className="memory-content">{memory.memory}</span>
                <button
                  type="button"
                  className="memory-delete"
                  onClick={() => handleDeleteBassilMemory(memory.id)}
                  aria-label="Supprimer ce souvenir"
                  title="Supprimer ce souvenir"
                >
                  🗑️
                </button>
              </div>
            ))}
          </div>
        )}
        {bassilMemories.length > 0 && !bassilClearAllConfirm && (
          <button type="button" className="danger-button" onClick={() => setBassilClearAllConfirm(true)}>
            Tout effacer
          </button>
        )}
        {bassilClearAllConfirm && (
          <div className="danger-confirm">
            <p>Effacer tous les souvenirs de BASSIL ? Cette action est irréversible.</p>
            <div className="danger-confirm-actions">
              <MagneticButton className="btn-primary" onClick={handleClearAllBassilMemories}>
                OUI, TOUT EFFACER
              </MagneticButton>
              <button type="button" onClick={() => setBassilClearAllConfirm(false)}>
                Annuler
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="settings-section">
        <h3>Mes données (RGPD)</h3>
        <p className="dashboard-note">Téléchargez une copie complète de toutes vos données ASSISTFLOW AI.</p>
        <button
          type="button"
          className="connect-button"
          style={{ cursor: 'pointer' }}
          onClick={handleExport}
          disabled={exporting}
        >
          {exporting ? 'Préparation…' : 'Exporter mes données'}
        </button>
      </section>

      <section className="settings-section">
        <h3>Supprimer mon compte</h3>
        <p className="dashboard-note">
          Cette action est irréversible : votre compte et toutes vos données seront définitivement supprimés.
        </p>
        {!deleteConfirm ? (
          <button type="button" className="danger-button" onClick={() => setDeleteConfirm(true)}>
            Supprimer mon compte
          </button>
        ) : (
          <div className="danger-confirm">
            <p>Êtes-vous certain ? Cette action ne peut pas être annulée.</p>
            {deleteError && <p className="auth-error">{deleteError}</p>}
            <div className="danger-confirm-actions">
              <MagneticButton className="btn-primary" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Suppression…' : 'OUI, SUPPRIMER'}
              </MagneticButton>
              <button type="button" onClick={() => setDeleteConfirm(false)} disabled={deleting}>
                Annuler
              </button>
            </div>
          </div>
        )}
      </section>
    </GlassCard>
  )
}
