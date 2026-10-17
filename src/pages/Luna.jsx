import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'
import { useLunaVoice } from '../hooks/useLunaVoice'
import { useWakeWord } from '../hooks/useWakeWord'
import { useLanguage } from '../i18n/LanguageContext'
import { useSEO } from '../hooks/useSEO'
import { dashboardGreeting } from '../utils/greeting'
import { useBassilToastStore } from '../store/bassilToastStore'
import LunaAttachMenu from '../components/ui/LunaAttachMenu'
import LunaCallScreen from '../components/ui/LunaCallScreen'

function autoTitle(text) {
  const trimmed = text.trim().replace(/\s+/g, ' ')
  return trimmed.length > 40 ? `${trimmed.slice(0, 40)}…` : trimmed
}

// LUNA commence toujours sa réponse par une étiquette [joie]/[calme]/[soutien]/[pro]... (voir le
// prompt système de luna-chat) — jamais destinée à être vue ou entendue, seulement à catégoriser
// le ton de la réponse. Le flux NDJSON envoie ce texte tel quel, tag inclus : sans ce nettoyage
// client, "[joie] Attends..." s'affichait et se faisait lire à voix haute mot pour mot.
// Retourne le texte nettoyé ; si le crochet fermant n'est pas encore arrivé (réponse encore en
// cours de streaming), retourne '' pour ne pas flasher "[jo" une fraction de seconde à l'écran.
function stripEmotionTag(text) {
  const match = text.match(/^\[[a-zàâäéèêëïîôöùûüç]+\]\s*/i)
  if (match) return text.slice(match[0].length)
  if (/^\[[a-zàâäéèêëïîôöùûüç]*$/i.test(text) && text.length < 20) return ''
  return text
}

const STARTER_SUGGESTIONS = {
  fr: ['Résume ma journée', 'Ajoute une tâche', 'Quel est mon programme ?', 'Raconte-moi une blague'],
  en: ['Summarize my day', 'Add a task', "What's on my schedule?", 'Tell me a joke'],
}

// Idées de questions utiles à un entrepreneur, proposées par le bouton "Inspiration" de l'écran d'appel.
const INSPIRATION_IDEAS = {
  fr: [
    'Comment trouver mes 10 premiers clients ?',
    'Aide-moi à écrire un message de prospection',
    'Comment fixer le prix de mon produit ou service ?',
    'Quelles tâches puis-je automatiser dans mon activité ?',
    'Prépare mon planning de la semaine',
    'Donne-moi une idée de publication pour mes réseaux sociaux',
    'Comment répondre à un client mécontent ?',
    'Quels indicateurs suivre pour mon commerce ?',
  ],
  en: [
    'How do I find my first 10 customers?',
    'Help me write a prospecting message',
    'How should I price my product or service?',
    'Which tasks in my business can I automate?',
    'Plan my week for me',
    'Give me a social media post idea',
    'How do I answer an unhappy customer?',
    'Which metrics should I track for my business?',
  ],
}

// Les photos iPhone brutes pèsent souvent 3-10 Mo — une fois compressées (voir compressImage
// ci-dessous), elles tiennent largement sous MAX_COMPRESSED_IMAGE_BYTES ; la limite brute avant
// compression peut donc être bien plus généreuse que pour un PDF (jamais compressé).
const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024
const MAX_COMPRESSED_IMAGE_BYTES = 4 * 1024 * 1024
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024
const IMAGE_MAX_DIMENSION = 1600
const ALLOWED_ATTACHMENT_TYPES = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'application/pdf': 'document',
}

// Redimensionne (max 1600px de long côté) et recompresse en JPEG qualité 0.82 via un canvas —
// sans ça, une photo iPhone de 8 Mo devient ~10.7 Mo une fois encodée en base64 dans le corps de
// la requête JSON envoyée à luna-chat, ce qui dépasse la limite de taille de requête des Edge
// Functions Supabase et fait échouer l'envoi silencieusement côté réseau (catch générique,
// message "Désolée, je n'ai pas pu répondre").
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      let { width, height } = img
      if (width > IMAGE_MAX_DIMENSION || height > IMAGE_MAX_DIMENSION) {
        const scale = IMAGE_MAX_DIMENSION / Math.max(width, height)
        width = Math.round(width * scale)
        height = Math.round(height * scale)
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('canvas.toBlob a renvoyé null'))),
        'image/jpeg',
        0.82
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Image illisible par le navigateur'))
    }
    img.src = url
  })
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      // dataURL est "data:<mime>;base64,<...>" — on ne garde que la partie base64.
      const base64 = String(reader.result).split(',')[1] ?? ''
      resolve(base64)
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function playWakeBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.28)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.3)
  } catch {
    // Web Audio indisponible : on continue sans le bip, ce n'est que décoratif.
  }
}

export default function Luna() {
  useSEO({
    title: 'Parler à LUNA',
    description: 'Discutez en direct avec LUNA, à la voix ou au clavier.',
    path: '/luna',
  })

  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const session = useAuthStore((s) => s.session)
  const loading = useAuthStore((s) => s.loading)
  const profile = useAuthStore((s) => s.profile)
  const { speak, speaking, blocked: voiceBlocked, unlockAudio, retryUnlock } = useLunaVoice()
  const showBassilToast = useBassilToastStore((s) => s.showBassilToast)
  const { lang, t } = useLanguage()

  // Le contexte de conversation (quel chat, quel projet) vit dans l'URL — c'est le menu
  // latéral partagé (AppSidebar) qui navigue vers /luna?chat=... ou /luna?project=..., pas un
  // état local isolé à cette page. `/luna` seul (sans paramètre) = la page d'accueil LUNA.
  const chatId = searchParams.get('chat')

  const [messages, setMessages] = useState([{ role: 'assistant', content: t('luna_welcome') }])
  const [input, setInput] = useState('')
  const [inputFocused, setInputFocused] = useState(false)
  const [attachment, setAttachment] = useState(null) // { name, mediaType, kind, base64, previewUrl }
  const [attachmentError, setAttachmentError] = useState(null)
  const [sending, setSending] = useState(false)
  const [thinking, setThinking] = useState(false)
  // Précise le message d'attente générique quand LUNA effectue une action identifiable côté
  // fonction (recherche web pour l'instant — la lecture de fichier n'existe pas encore, aucun
  // bouton d'upload n'est construit sur cette page).
  const [activeTool, setActiveTool] = useState(null)
  const [micError, setMicError] = useState(null)
  const [liveTranscript, setLiveTranscript] = useState('')
  const [projects, setProjects] = useState([])
  // Dérivé directement de l'URL à chaque rendu (comme chatId juste au-dessus), jamais figé dans
  // un state séparé : un useState initialisé une seule fois au montage ne se remettait jamais à
  // jour quand la barre latérale naviguait vers un AUTRE projet pendant que /luna était déjà
  // monté (React ne remonte pas le composant pour un simple changement de query params) — clic
  // sans aucun effet visible, la vraie cause du bug remonté.
  const projectId = searchParams.get('project') ?? ''
  const [projectChats, setProjectChats] = useState([])
  // Toujours OFF au chargement, même si l'utilisateur l'avait activé avant — plus sûr pour la
  // stabilité (aucune reprise automatique surprise d'une session précédente).
  const [handsFreeMode, setHandsFreeMode] = useState(false)
  // Rappel discret "Plus que X messages aujourd'hui" — jamais de bulle de conversation, juste
  // cette ligne sous le champ, seule utilisée quand le plan FREE approche sa limite quotidienne.
  const [messagesCount, setMessagesCount] = useState(null)
  const [messagesLimit, setMessagesLimit] = useState(null)
  const messagesEndRef = useRef(null)
  const sendRef = useRef(() => {})
  const silenceTimerRef = useRef(null)
  const voiceRequestedAtRef = useRef(null)
  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)
  const skipHistoryReloadRef = useRef(false)
  // Écran d'appel plein écran par défaut ; "Réduire" révèle le chat écrit (tout le reste de la page
  // reste monté dessous, la logique voix/chat/mémoire ne change pas). Ouvrir une conversation ou un
  // projet depuis le menu latéral (?chat= / ?project=) affiche directement le chat.
  const [callMode, setCallMode] = useState(() => !searchParams.get('chat') && !searchParams.get('project'))
  const NO_MIC_MESSAGE = t('luna_no_mic')

  const ATTACHMENT_ERROR_MESSAGES = {
    type:
      lang === 'en'
        ? "This file type isn't supported yet — try a JPG, PNG, WEBP image or a PDF. 💜"
        : "Ce type de fichier n'est pas encore pris en charge — essaie une image JPG, PNG, WEBP ou un PDF. 💜",
    size:
      lang === 'en'
        ? "This file is too large (max 5 MB). Could you send a lighter one? 💜"
        : "Ce fichier est trop lourd (5 Mo maximum). Tu peux m'en envoyer un plus léger ? 💜",
  }

  const handleFileSelect = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setAttachmentError(null)
    console.log('[LUNA attachment] fichier sélectionné :', {
      name: file.name,
      type: file.type,
      sizeKB: Math.round(file.size / 1024),
    })

    const kind = ALLOWED_ATTACHMENT_TYPES[file.type]
    if (!kind) {
      console.error('[LUNA attachment] type non supporté :', file.type)
      setAttachmentError(ATTACHMENT_ERROR_MESSAGES.type)
      return
    }
    const rawLimit = kind === 'image' ? MAX_RAW_IMAGE_BYTES : MAX_DOCUMENT_BYTES
    if (file.size > rawLimit) {
      console.error('[LUNA attachment] fichier trop lourd avant traitement :', file.size, '> limite', rawLimit)
      setAttachmentError(ATTACHMENT_ERROR_MESSAGES.size)
      return
    }

    try {
      let sourceBlob = file
      let mediaType = file.type

      if (kind === 'image') {
        console.log('[LUNA attachment] compression en cours...')
        sourceBlob = await compressImage(file)
        mediaType = 'image/jpeg'
        console.log('[LUNA attachment] compression terminée :', {
          avantKB: Math.round(file.size / 1024),
          apresKB: Math.round(sourceBlob.size / 1024),
        })
        if (sourceBlob.size > MAX_COMPRESSED_IMAGE_BYTES) {
          console.error('[LUNA attachment] toujours trop lourd après compression :', sourceBlob.size)
          setAttachmentError(ATTACHMENT_ERROR_MESSAGES.size)
          return
        }
      }

      const base64 = await readFileAsBase64(sourceBlob)
      console.log('[LUNA attachment] base64 prêt — longueur :', base64.length, 'caractères')
      setAttachment({
        name: file.name,
        mediaType,
        kind,
        base64,
        previewUrl: kind === 'image' ? `data:${mediaType};base64,${base64}` : null,
      })
    } catch (err) {
      console.error('[LUNA attachment] échec de préparation du fichier :', err)
      setAttachmentError(ATTACHMENT_ERROR_MESSAGES.type)
    }
  }

  const clearAttachment = () => {
    setAttachment(null)
    setAttachmentError(null)
  }

  const supportsScreenCapture = Boolean(navigator.mediaDevices?.getDisplayMedia)

  // Capture d'écran réelle via getDisplayMedia (l'utilisateur choisit un écran/fenêtre/onglet
  // dans la boîte de dialogue native du navigateur), une frame dessinée sur un canvas caché,
  // puis convertie en image jointe comme n'importe quel fichier sélectionné. Non testable
  // visuellement ici (pas de navigateur) — implémentation standard, best-effort.
  const handleScreenCapture = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true })
      const video = document.createElement('video')
      video.muted = true
      video.playsInline = true
      video.srcObject = stream
      await new Promise((resolve) => {
        video.onloadedmetadata = () => {
          video.play().catch(() => {})
          resolve()
        }
      })
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      canvas.getContext('2d').drawImage(video, 0, 0)
      stream.getTracks().forEach((track) => track.stop())
      canvas.toBlob((blob) => {
        if (!blob) return
        const reader = new FileReader()
        reader.onload = () => {
          const base64 = String(reader.result).split(',')[1] ?? ''
          setAttachment({
            name: 'capture-ecran.png',
            mediaType: 'image/png',
            kind: 'image',
            base64,
            previewUrl: `data:image/png;base64,${base64}`,
          })
        }
        reader.readAsDataURL(blob)
      }, 'image/png')
    } catch {
      // Annulé par l'utilisateur (boîte de dialogue fermée) ou refusé — pas une vraie erreur.
    }
  }

  // Pas de type d'attachement "lien" côté luna-chat (uniquement image/document en base64) : le
  // lien est simplement inséré dans le champ de texte, LUNA peut ensuite le lire/chercher via
  // web_search comme n'importe quelle URL mentionnée dans un message.
  const handleAddLink = () => {
    const url = window.prompt(lang === 'en' ? 'Paste the link:' : 'Colle le lien :')
    if (!url?.trim()) return
    setInput((prev) => (prev ? `${prev.trim()} ${url.trim()}` : url.trim()))
  }

  const clearSilenceTimer = () => {
    clearTimeout(silenceTimerRef.current)
    silenceTimerRef.current = null
  }

  // Le micro manuel (push-to-talk) est un aller simple : si aucun résultat n'arrive en 5s, on
  // arrête proprement plutôt que de laisser le micro ouvert indéfiniment.
  const armSilenceTimer = () => {
    clearSilenceTimer()
    silenceTimerRef.current = setTimeout(() => {
      stopManual()
      setLiveTranscript('')
      setMicError(NO_MIC_MESSAGE)
    }, 5000)
  }

  // Toute la mécanique SpeechRecognition (instance unique, machine à états, pause pendant que
  // LUNA parle/envoie/le clavier est utilisé, redémarrages sûrs) vit dans ce hook dédié — voir
  // src/hooks/useWakeWord.js. Ici on ne fait que réagir aux événements qu'il expose. Le micro
  // manuel (push-to-talk) partage la même et unique instance — jamais deux reconnaissances
  // actives en même temps.
  const { supported: micSupported, wakeState, manualListening, startManual, stopManual } = useWakeWord({
    lang,
    enabled: handsFreeMode,
    isSpeaking: speaking,
    isSending: sending,
    isTyping: inputFocused,
    onWake: () => {
      playWakeBeep()
      voiceRequestedAtRef.current = performance.now()
      speak(
        profile?.first_name
          ? lang === 'en'
            ? `Yes, ${profile.first_name}?`
            : `Oui ${profile.first_name} ?`
          : t('luna_wake_yes')
      )
    },
    onCapture: (text) => {
      setLiveTranscript('')
      sendRef.current(text)
    },
    onCaptureInterim: (text) => setLiveTranscript(text),
    onManualInterim: (text) => {
      armSilenceTimer()
      setLiveTranscript(text)
    },
    onManualFinal: (text) => {
      clearSilenceTimer()
      setLiveTranscript('')
      if (text) sendRef.current(text)
    },
    onManualEnd: () => {
      clearSilenceTimer()
      setLiveTranscript('')
    },
    onError: () => {
      setMicError(NO_MIC_MESSAGE)
      setHandsFreeMode(false)
    },
  })

  const toggleListening = () => {
    unlockAudio()
    if (!micSupported || sending || handsFreeMode) return
    if (manualListening) {
      stopManual()
      return
    }
    window.speechSynthesis.cancel()
    setMicError(null)
    setLiveTranscript('')
    if (!startManual()) setMicError(NO_MIC_MESSAGE)
  }

  useEffect(() => {
    if (loading) return
    if (!session) navigate('/connexion')
  }, [loading, session, navigate])

  // Sur iOS, l'ouverture du clavier réduit visualViewport.height sans que 100svh (layout
  // viewport) ne s'ajuste pareil — la page pouvait alors se retrouver mal cadrée, avec la barre
  // de saisie décalée ou masquée par le clavier. --visual-viewport-height (utilisée par
  // .luna-page en CSS, avec 100svh en repli) garde la page calée sur la zone réellement visible.
  useEffect(() => {
    if (!window.visualViewport) return
    const vv = window.visualViewport
    const applyHeight = () => {
      document.documentElement.style.setProperty('--visual-viewport-height', `${vv.height}px`)
    }
    applyHeight()
    vv.addEventListener('resize', applyHeight)
    vv.addEventListener('scroll', applyHeight)
    return () => {
      vv.removeEventListener('resize', applyHeight)
      vv.removeEventListener('scroll', applyHeight)
      document.documentElement.style.removeProperty('--visual-viewport-height')
    }
  }, [])

  // Historique de la conversation sélectionnée dans le panneau latéral. Sans chat_id, on
  // reste sur le message d'accueil ("Nouvelle conversation").
  useEffect(() => {
    // Le premier message d'une conversation crée le chat_id EN PLEIN ENVOI (voir send()), ce qui
    // change l'URL et redéclenche cet effet pendant que la réponse est encore en cours de
    // streaming — luna_conversations ne contient pas encore la ligne (elle n'est écrite qu'une
    // fois la réponse complète côté serveur). Sans ce garde-fou, ce rechargement remplaçait le
    // message tout juste envoyé (et la bulle LUNA en cours) par le simple message d'accueil :
    // c'était la cause exacte du "mon message disparaît de l'écran".
    if (skipHistoryReloadRef.current) {
      skipHistoryReloadRef.current = false
      return
    }
    let active = true
    if (!chatId) {
      setMessages([{ role: 'assistant', content: t('luna_welcome') }])
      return
    }
    supabase
      .from('luna_conversations')
      .select('message, response')
      .eq('chat_id', chatId)
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        if (!active) return
        if (!data?.length) {
          setMessages([{ role: 'assistant', content: t('luna_welcome') }])
          return
        }
        const history = data.flatMap((row) => [
          { role: 'user', content: row.message },
          { role: 'assistant', content: row.response },
        ])
        setMessages(history)
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId])

  const loadProjects = () => {
    supabase
      .from('luna_projects')
      .select('id, name, description')
      .order('created_at', { ascending: false })
      .then(({ data }) => setProjects(data ?? []))
  }

  useEffect(() => {
    loadProjects()
    // Le menu latéral partagé peut créer/supprimer un projet pendant qu'on est déjà sur
    // /luna — ce léger événement DOM évite de dupliquer cet état dans un store.
    window.addEventListener('luna-projects-updated', loadProjects)
    return () => window.removeEventListener('luna-projects-updated', loadProjects)
  }, [])

  // Ouverture d'un projet SANS conversation déjà choisie : LUNA propose activement son aide
  // tout de suite, plutôt que d'attendre un premier message — message local (pas d'appel API),
  // garanti correct et instantané. Ne se déclenche plus une fois qu'un chat existe (chatId posé).
  useEffect(() => {
    if (!projectId || chatId) return
    const project = projects.find((p) => p.id === projectId)
    if (!project) return
    setMessages([
      {
        role: 'assistant',
        content:
          lang === 'en'
            ? `We're working on ${project.name}! How can I help today? I can think it through with you, look things up, organize your ideas, write content...`
            : `On travaille sur ${project.name} ! Comment puis-je t'aider aujourd'hui ? Je peux réfléchir avec toi, chercher des infos, organiser tes idées, rédiger du contenu...`,
      },
    ])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, chatId, projects])

  // Vue "projet" : liste des conversations déjà liées à ce projet (luna_chats.project_id),
  // pour les retrouver au lieu de repartir de zéro à chaque ouverture.
  useEffect(() => {
    if (!projectId) {
      setProjectChats([])
      return
    }
    let active = true
    supabase
      .from('luna_chats')
      .select('id, title, created_at')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (active) setProjectChats(data ?? [])
      })
    return () => {
      active = false
    }
  }, [projectId])

  useEffect(() => {
    let active = true
    supabase.rpc('get_usage_today').then(({ data }) => {
      if (!active || !data?.[0]) return
      setMessagesCount(data[0].messages_count)
      setMessagesLimit(data[0].messages_limit)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const send = async (text) => {
    // Doit rester la toute première ligne, avant tout await : iOS n'autorise la synthèse vocale
    // que si elle est amorcée de façon strictement synchrone dans la pile d'un geste utilisateur
    // (clic sur Envoyer, suggestion, micro...) — un appel après le fetch arriverait toujours trop
    // tard et resterait silencieux.
    unlockAudio()
    const content = (text ?? input).trim()
    const currentAttachment = attachment
    // Preuve demandée : l'état exact au moment de chaque clic/soumission.
    console.log('[LUNA send] appelé — état:', {
      content,
      hasAttachment: Boolean(currentAttachment),
      sending,
      manualListening,
      chatId,
    })
    if ((!content && !currentAttachment) || sending) return

    const nextMessages = [
      ...messages,
      {
        role: 'user',
        content,
        attachment: currentAttachment
          ? { name: currentAttachment.name, kind: currentAttachment.kind, previewUrl: currentAttachment.previewUrl }
          : undefined,
      },
    ]
    setMessages(nextMessages)
    setInput('')
    clearAttachment()
    setSending(true)
    setThinking(true)
    setActiveTool(null)

    const t0 = performance.now()

    // Première ligne d'une conversation : on crée le chat maintenant pour que la réponse de
    // l'Edge Function puisse être rattachée au bon chat_id dès le premier échange. Isolé dans
    // son propre try/catch : si cet insert échoue (ex. hoquet réseau sur le refresh du token
    // Supabase, déjà observé en direct), il ne doit JAMAIS empêcher l'envoi du message ni
    // laisser "sending" bloqué à true pour toujours — c'était la cause du bouton à 4+ clics.
    let activeChatId = chatId
    if (!activeChatId && session?.user?.id) {
      try {
        const { data: newChat } = await supabase
          .from('luna_chats')
          .insert({ user_id: session.user.id, title: autoTitle(content), project_id: projectId || null })
          .select('id, title, created_at')
          .single()
        if (newChat) {
          activeChatId = newChat.id
          skipHistoryReloadRef.current = true
          setSearchParams(projectId ? { project: projectId, chat: newChat.id } : { chat: newChat.id }, { replace: true })
          // Prévient le menu latéral partagé qu'une nouvelle conversation vient d'apparaître,
          // pour qu'il rafraîchisse son historique sans état partagé ni store dédié.
          window.dispatchEvent(new Event('luna-chats-updated'))
        }
      } catch (chatCreateError) {
        console.error(
          '[LUNA send] création du chat échouée — on continue en conversation générale (chat_id null) :',
          chatCreateError
        )
        activeChatId = null
      }
    }

    // Bulle assistant vide, remplie progressivement par les morceaux du flux NDJSON.
    let assistantIndex = -1
    setMessages((prev) => {
      assistantIndex = prev.length
      return [...prev, { role: 'assistant', content: '' }]
    })

    let t1 = null
    let t2 = null
    let t3 = null
    let fullText = ''

    try {
      // nextMessages garde les pièces jointes (previewUrl en base64) pour l'affichage local —
      // mais les envoyer telles quelles à chaque requête suivante fait grossir le corps de la
      // requête à chaque message, indéfiniment, dès qu'une seule image a été envoyée dans la
      // conversation. Seul le contenu texte (role/content) part vers l'API : la pièce jointe du
      // message COURANT, elle, continue de partir via le champ `attachment` dédié ci-dessous.
      const apiMessages = nextMessages.map(({ role, content }) => ({ role, content }))

      const requestBody = {
        messages: apiMessages,
        language: lang,
        projectId: projectId || null,
        chatId: activeChatId || null,
        attachment: currentAttachment
          ? { kind: currentAttachment.kind, mediaType: currentAttachment.mediaType, base64: currentAttachment.base64 }
          : null,
      }
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/luna-chat`
      t1 = performance.now()
      console.log(`[LUNA timing] t1 clic → requête partie : ${(t1 - t0).toFixed(0)}ms`)

      const bodyString = JSON.stringify(requestBody)
      if (currentAttachment) {
        console.log('[LUNA attachment] envoi avec pièce jointe — taille totale du corps de la requête :', {
          totalKB: Math.round(bodyString.length / 1024),
          mediaType: currentAttachment.mediaType,
          base64LengthKB: Math.round(currentAttachment.base64.length / 1024),
        })
      }

      let response
      try {
        response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session?.access_token ?? ''}`,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: bodyString,
        })
      } catch (networkError) {
        // Échec AVANT même de recevoir une réponse (coupure réseau, ou requête rejetée par la
        // plateforme si le corps est trop volumineux) — distingué d'une erreur HTTP normale pour
        // pouvoir localiser précisément où la chaîne casse.
        console.error(
          '[LUNA attachment] échec réseau au moment du fetch (corps ~',
          Math.round(bodyString.length / 1024),
          'Ko) :',
          networkError
        )
        throw networkError
      }

      if (!response.ok || !response.body) {
        const bodyText = await response.text().catch(() => '')
        console.error('luna-chat a échoué — statut:', response.status, 'corps:', bodyText)
        throw new Error(bodyText || `HTTP ${response.status}`)
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let rawText = ''
      let finalLimitReached = false
      let streamError = null
      let gotStreamEvent = false

      // Traite un morceau de buffer NDJSON (une ligne JSON par événement `type: delta|done|error`).
      const consumeLine = (line) => {
        if (!line.trim()) return
        let event
        try {
          event = JSON.parse(line)
        } catch {
          return
        }
        // Une ligne JSON valide n'est un "vrai" événement NDJSON que si elle porte un `type`
        // reconnu — sinon (ex. l'ancienne réponse `{ reply, emotion, usageWarning }` tombée ici
        // toute seule car sans retour à la ligne) on laisse le filet de sécurité legacy s'en charger.
        if (event.type === 'tool_start') {
          if (event.tool === 'web_search') setActiveTool('web_search')
          return
        }
        if (event.type !== 'delta' && event.type !== 'done' && event.type !== 'error') return
        gotStreamEvent = true

        if (event.type === 'delta') {
          const now = performance.now()
          if (t2 === null) {
            t2 = now
            console.log(`[LUNA timing] t2 requête → première réponse : ${(t2 - t1).toFixed(0)}ms`)
          }
          fullText += event.text
          setThinking(false)
          setActiveTool(null)
          const textNow = stripEmotionTag(fullText)
          setMessages((prev) => {
            const copy = [...prev]
            copy[assistantIndex] = { role: 'assistant', content: textNow }
            return copy
          })
          if (t3 === null) {
            t3 = performance.now()
            console.log(`[LUNA timing] t3 réponse → affichage à l'écran : ${(t3 - t2).toFixed(0)}ms`)
          }
        } else if (event.type === 'done') {
          finalLimitReached = event.limitReached === true
          if (typeof event.messagesCount === 'number') setMessagesCount(event.messagesCount)
          if (event.messagesLimit !== undefined) setMessagesLimit(event.messagesLimit)
        } else if (event.type === 'error') {
          streamError = event.error
        }
      }

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = decoder.decode(value, { stream: true })
        rawText += chunk
        buffer += chunk
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) consumeLine(line)
      }
      // Le dernier morceau du flux peut arriver sans retour à la ligne final : sans ce traitement,
      // il restait coincé dans `buffer` et sa réponse disparaissait silencieusement (bug observé :
      // "analyse…" affiché puis plus rien, sans erreur).
      if (buffer.trim()) consumeLine(buffer)

      if (streamError) throw new Error(streamError)

      // Filet de sécurité : si aucun événement NDJSON reconnu n'est arrivé, la fonction Edge
      // déployée est peut-être encore l'ancienne version non-streamée qui répond par un unique
      // bloc JSON `{ reply, emotion, usageWarning }` — on l'interprète quand même plutôt que de
      // laisser la conversation muette.
      if (!gotStreamEvent && rawText.trim()) {
        try {
          const legacy = JSON.parse(rawText)
          if (typeof legacy.reply === 'string') {
            fullText = legacy.reply
            setThinking(false)
            setMessages((prev) => {
              const copy = [...prev]
              copy[assistantIndex] = { role: 'assistant', content: stripEmotionTag(fullText) }
              return copy
            })
          }
        } catch (legacyParseError) {
          console.error('[LUNA send] réponse illisible (ni NDJSON ni JSON legacy) :', legacyParseError)
        }
      }

      // Plus jamais de silence total : une réponse vide devient une erreur visible (message +
      // voix de repli) plutôt qu'une bulle qui reste vide sans explication.
      if (!fullText.trim()) throw new Error('Réponse vide de luna-chat (ni delta NDJSON, ni JSON legacy exploitable)')

      if (finalLimitReached) {
        // Limite quotidienne FREE atteinte (vérifiée côté Edge Function) : le bouton mène vers
        // /tarifs plutôt que de laisser un simple texte sans action possible.
        setMessages((prev) => {
          const copy = [...prev]
          copy[assistantIndex] = {
            role: 'assistant',
            content: stripEmotionTag(fullText),
            cta: { to: '/tarifs', label: lang === 'en' ? 'See the Pro plan' : 'Voir le plan Pro' },
          }
          return copy
        })
      }

      voiceRequestedAtRef.current = performance.now()
      speak(stripEmotionTag(fullText))
    } catch (err) {
      console.error('[LUNA send] échec :', err)
      showBassilToast('Un problème technique est en cours de résolution.', 'alert')
      const fallback = t('luna_error_fallback')
      setMessages((prev) => {
        const copy = [...prev]
        if (assistantIndex >= 0 && copy[assistantIndex]?.role === 'assistant') {
          copy[assistantIndex] = { role: 'assistant', content: fallback }
        } else {
          copy.push({ role: 'assistant', content: fallback })
        }
        return copy
      })
      voiceRequestedAtRef.current = performance.now()
      speak(fallback)
    } finally {
      setThinking(false)
      setActiveTool(null)
      setSending(false)
    }
  }

  useEffect(() => {
    sendRef.current = send
  })

  useEffect(() => {
    if (chatId || projectId) setCallMode(false)
  }, [chatId, projectId])

  if (!session) return null

  const micState =
    wakeState === 'active' || manualListening
      ? 'listening'
      : thinking
        ? 'thinking'
        : speaking
          ? 'speaking'
          : 'idle'

  // Page d'accueil LUNA (fusionnée avec le dashboard) : aucune conversation choisie et rien
  // encore envoyé dans celle par défaut → salutation + suggestions de démarrage. Dès qu'un
  // message part ou qu'un historique est rouvert, on retombe sur la vue conversation normale.
  const isHome = !chatId && !projectId && messages.length <= 1

  const lastAssistantMessage = [...messages].reverse().find((m) => m.role === 'assistant')?.content ?? ''
  const callSubtitle = manualListening && liveTranscript ? liveTranscript : lastAssistantMessage
  const callStatus = thinking
    ? t('luna_thinking')
    : speaking
      ? t('luna_speaking')
      : manualListening
        ? t('luna_listening')
        : t('luna_idle')

  return (
    <div className="luna-page">
      <div className="luna-page-stars" />

      {callMode && (
        <LunaCallScreen
          lang={lang}
          speaking={speaking}
          thinking={thinking}
          listening={manualListening}
          statusText={callStatus}
          subtitle={callSubtitle}
          micSupported={micSupported}
          micDisabled={!micSupported || sending || handsFreeMode}
          micError={micError}
          voiceBlocked={voiceBlocked}
          onRetryUnlock={retryUnlock}
          onMic={toggleListening}
          onMinimize={() => setCallMode(false)}
          ideas={INSPIRATION_IDEAS[lang] ?? INSPIRATION_IDEAS.fr}
          onPickIdea={(idea) => send(idea)}
        />
      )}
      {!callMode && (
        <button type="button" className="luna-call-return" onClick={() => setCallMode(true)}>
          📞 {lang === 'en' ? 'Call LUNA' : 'Appeler LUNA'}
        </button>
      )}

      <div className="luna-page-content">
        {isHome && (
          <div className="luna-home-greeting">
            <h1 className="text-3d">{dashboardGreeting(profile?.first_name)}</h1>
            <div className="luna-home-suggestions">
              {(STARTER_SUGGESTIONS[lang] ?? STARTER_SUGGESTIONS.fr).map((suggestion) => (
                <button type="button" key={suggestion} onClick={() => send(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}
        {projects.length > 0 && (
          <select
            className="luna-project-select"
            value={projectId}
            onChange={(event) => {
              setSearchParams(
                event.target.value ? { project: event.target.value } : {},
                { replace: true }
              )
            }}
          >
            <option value="">{lang === 'en' ? 'General conversation' : 'Conversation générale'}</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        )}
        {projectId && !chatId && projectChats.length > 0 && (
          <div className="luna-project-chats">
            <p className="luna-project-chats-title">
              {lang === 'en' ? 'Conversations in this project' : 'Conversations de ce projet'}
            </p>
            {projectChats.map((chat) => (
              <button
                key={chat.id}
                type="button"
                className="luna-project-chats-item"
                onClick={() => setSearchParams({ project: projectId, chat: chat.id }, { replace: true })}
              >
                {chat.title}
              </button>
            ))}
          </div>
        )}
        {!isHome && (
          <div className="luna-page-messages">
            {messages.map((message, i) => (
              <div key={i} className={`luna-message ${message.role}`}>
                {message.attachment && (
                  <div className="luna-message-attachment">
                    {message.attachment.kind === 'image' && message.attachment.previewUrl ? (
                      <img src={message.attachment.previewUrl} alt={message.attachment.name} />
                    ) : (
                      <span>📄 {message.attachment.name}</span>
                    )}
                  </div>
                )}
                {message.content}
                {message.cta && (
                  <Link to={message.cta.to} className="luna-message-cta magnetic-button btn-primary">
                    {message.cta.label}
                  </Link>
                )}
              </div>
            ))}
            {thinking && (
              <div className="luna-message assistant luna-thinking-bubble">
                <span className="luna-thinking-dots">
                  <span />
                  <span />
                  <span />
                </span>{' '}
                {activeTool === 'web_search'
                  ? lang === 'en'
                    ? '🌐 Searching the web...'
                    : '🌐 Recherche sur internet...'
                  : t('luna_thinking')}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}

        <div className="luna-mic-center">
          <div className={`luna-mic-wrap luna-mic-${micState}`}>
            <span className="luna-mic-ring" aria-hidden="true" />
            {manualListening && (
              <>
                <span className="luna-mic-ripple" aria-hidden="true" />
                <span className="luna-mic-ripple luna-mic-ripple-delay" aria-hidden="true" />
              </>
            )}
            <button
              type="button"
              className={`luna-mic-big luna-mic-${micState}`}
              onClick={toggleListening}
              disabled={!micSupported || sending || handsFreeMode}
              title={
                handsFreeMode
                  ? t('luna_hands_free_label')
                  : micSupported
                    ? manualListening
                      ? lang === 'en'
                        ? 'Stop'
                        : 'Arrêter'
                      : lang === 'en'
                        ? 'Talk to LUNA'
                        : 'Parler à LUNA'
                    : lang === 'en'
                      ? 'Speech recognition not supported'
                      : 'Reconnaissance vocale non supportée'
              }
            >
              <img src="/luna.png" alt="LUNA" className="luna-mic-avatar" />
            </button>
          </div>
          <div className={`luna-eq${speaking ? " is-speaking" : ""}`} aria-hidden="true">
            <span /><span /><span /><span />
          </div>
          <p className="luna-mic-status">
            {thinking
              ? t('luna_thinking')
              : speaking
                ? t('luna_speaking')
                : handsFreeMode
                  ? wakeState === 'active'
                    ? t('luna_hands_free_active')
                    : t('luna_hands_free_wake')
                  : manualListening
                    ? t('luna_listening')
                    : t('luna_idle')}
          </p>
          {manualListening && liveTranscript && <p className="luna-live-transcript">{liveTranscript}</p>}
          {micError && <p className="field-error">{micError}</p>}
          {voiceBlocked && (
            <button type="button" className="luna-voice-unlock-button" onClick={retryUnlock}>
              🔊 {lang === 'en' ? 'Enable voice' : 'Activer la voix'}
            </button>
          )}
          {!micSupported && (
            <p className="dashboard-note">
              {lang === 'en'
                ? 'Speech recognition is not supported by this browser — use the keyboard below.'
                : 'Reconnaissance vocale non supportée par ce navigateur — utilisez le clavier ci-dessous.'}
            </p>
          )}
        </div>

        {(attachment || attachmentError) && (
          <div className="luna-attachment-preview">
            {attachment && (
              <>
                {attachment.kind === 'image' ? (
                  <img src={attachment.previewUrl} alt={attachment.name} />
                ) : (
                  <span className="luna-attachment-doc">📄</span>
                )}
                <span className="luna-attachment-name">{attachment.name}</span>
                <button type="button" onClick={clearAttachment} aria-label={lang === 'en' ? 'Remove file' : 'Retirer le fichier'}>
                  ✕
                </button>
              </>
            )}
            {attachmentError && <span className="field-error">{attachmentError}</span>}
          </div>
        )}

        <form
          className="luna-page-input"
          onSubmit={(event) => {
            event.preventDefault()
            send()
          }}
        >
          <input type="file" ref={fileInputRef} onChange={handleFileSelect} hidden />
          <input
            type="file"
            ref={cameraInputRef}
            accept="image/*"
            capture="environment"
            onChange={handleFileSelect}
            hidden
          />
          <LunaAttachMenu
            lang={lang}
            disabled={sending}
            onTakePhoto={() => cameraInputRef.current?.click()}
            onAddPhotos={() => {
              if (fileInputRef.current) fileInputRef.current.accept = 'image/jpeg,image/png,image/webp'
              fileInputRef.current?.click()
            }}
            onAddFiles={() => {
              if (fileInputRef.current) fileInputRef.current.accept = 'application/pdf'
              fileInputRef.current?.click()
            }}
            onScreenCapture={supportsScreenCapture ? handleScreenCapture : null}
            onAddLink={handleAddLink}
          />
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            placeholder={t('luna_placeholder')}
          />
          <button type="submit" disabled={sending} aria-label="Envoyer">
            ➤
          </button>
          {/* Bouton mode mains libres masqué pour l'instant (instable sur mobile — "En écoute
              pour Hey LUNA..." restait visible/actif de façon peu fiable) — reviendra une fois
              fiabilisé. handsFreeMode reste câblé partout ailleurs (useWakeWord, toggleListening,
              statut du micro) mais ne peut plus jamais passer à true tant que ce bouton est
              retiré : seul le micro manuel (appuyer pour parler) est utilisable.
          <button
            type="button"
            className={`luna-hands-free-button${handsFreeMode ? ' on' : ''}`}
            onClick={() => setHandsFreeMode((v) => !v)}
            disabled={!micSupported}
            aria-pressed={handsFreeMode}
            aria-label={t('luna_hands_free_label')}
            title={t('luna_hands_free_label')}
          >
            🎙️
          </button>
          */}
        </form>
        {(profile?.plan ?? 'free') === 'free' &&
          messagesLimit != null &&
          messagesCount != null &&
          messagesLimit - messagesCount > 0 &&
          messagesLimit - messagesCount <= 2 && (
            <p className="luna-limit-reminder">
              {lang === 'en'
                ? `${messagesLimit - messagesCount} message${messagesLimit - messagesCount > 1 ? 's' : ''} left today 💜`
                : messagesLimit - messagesCount === 1
                  ? "Plus qu'1 message aujourd'hui 💜"
                  : `Plus que ${messagesLimit - messagesCount} messages aujourd'hui 💜`}
            </p>
          )}
      </div>
    </div>
  )
}
