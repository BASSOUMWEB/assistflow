import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { supabase } from '../../lib/supabase'
import { useLunaVoice } from '../../hooks/useLunaVoice'
import { timeGreeting } from '../../utils/greeting'
import AppSidebar from './AppSidebar'
import AppTopbar from './AppTopbar'
import GlobalSearch from '../ui/GlobalSearch'
import OnboardingTutorial from '../ui/OnboardingTutorial'

// Coquille commune à TOUTES les pages internes (LUNA + dashboard) : menu latéral unique
// + menu avatar en haut à droite. Centralise ce qui était dupliqué entre l'ancien
// DashboardLayout et la page Luna (vérification de session, onboarding, raccourcis clavier).
export default function AppLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const session = useAuthStore((s) => s.session)
  const loading = useAuthStore((s) => s.loading)
  const profile = useAuthStore((s) => s.profile)
  const { speak } = useLunaVoice()
  const greetedRef = useRef(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [showOnboarding, setShowOnboarding] = useState(false)

  // Couleur d'accentuation (Paramètres) : appliquée dès le montage depuis localStorage (évite
  // un flash de mauvaise couleur avant le chargement du profil), puis reconciliée avec user_settings —
  // utile si le choix a été fait sur un autre appareil. Jamais posée sur les pages publiques,
  // seulement ici (coquille commune à toutes les pages internes).
  useEffect(() => {
    document.documentElement.dataset.accent = localStorage.getItem('assistflow_accent') ?? 'purple'
    return () => {
      delete document.documentElement.dataset.accent
    }
  }, [])

  useEffect(() => {
    if (!session?.user?.id) return
    supabase
      .from('user_settings')
      .select('accent_color')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        const accent = data?.accent_color ?? 'purple'
        document.documentElement.dataset.accent = accent
        localStorage.setItem('assistflow_accent', accent)
      })
  }, [session?.user?.id])

  useEffect(() => {
    if (loading) return
    if (!session) {
      navigate('/connexion')
      return
    }
    // Le JWT est revérifié auprès de Supabase (pas seulement lu en local) à chaque
    // changement de page, pour détecter un token expiré ou révoqué.
    let cancelled = false
    supabase.auth.getUser().then(({ data, error }) => {
      if (!cancelled && (error || !data.user)) navigate('/connexion?expired=1')
    })
    return () => {
      cancelled = true
    }
  }, [loading, session, navigate, location.pathname])

  useEffect(() => {
    if (profile && !profile.onboarding_completed) setShowOnboarding(true)
  }, [profile])

  // Accueil vocal proactif, une fois par session, dès que le profil est chargé — peu importe
  // sur quelle page interne on atterrit en premier (avant, ceci ne vivait que dans le
  // dashboard ; déplacé ici pour continuer à se déclencher maintenant que /luna est la page
  // d'entrée par défaut).
  useEffect(() => {
    if (!profile?.first_name || greetedRef.current || !session) return
    greetedRef.current = true
    const timer = setTimeout(async () => {
      const startOfDay = new Date()
      startOfDay.setHours(0, 0, 0, 0)
      const endOfDay = new Date()
      endOfDay.setHours(23, 59, 59, 999)

      const previousLastSeen = profile.last_seen_at
      const userId = session.user.id

      const [{ count: tasksCount }, { count: appointmentsCount }, { count: urgentCount }, { count: doneTodayCount }] =
        await Promise.all([
          supabase
            .from('luna_tasks')
            .select('id', { count: 'exact', head: true })
            .neq('status', 'terminee')
            .gte('due_date', startOfDay.toISOString())
            .lte('due_date', endOfDay.toISOString()),
          supabase
            .from('appointments')
            .select('id', { count: 'exact', head: true })
            .gte('starts_at', startOfDay.toISOString())
            .lte('starts_at', endOfDay.toISOString()),
          supabase
            .from('luna_tasks')
            .select('id', { count: 'exact', head: true })
            .neq('status', 'terminee')
            .eq('priority', 'haute')
            .gte('due_date', startOfDay.toISOString())
            .lte('due_date', endOfDay.toISOString()),
          supabase
            .from('luna_tasks')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'terminee')
            .gte('due_date', startOfDay.toISOString())
            .lte('due_date', endOfDay.toISOString()),
        ])

      supabase.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', userId).then()

      const daysSinceLastSeen = previousLastSeen
        ? Math.floor((Date.now() - new Date(previousLastSeen).getTime()) / 86_400_000)
        : 0
      const hour = new Date().getHours()

      let message
      if (daysSinceLastSeen >= 3) {
        message = `Tu me manques, ${profile.first_name} ! Cela faisait ${daysSinceLastSeen} jours. Je suis ravie de vous retrouver.`
      } else if (hour >= 18 && doneTodayCount > 0) {
        message = `${timeGreeting()} ${profile.first_name}. Petit bilan : vous avez accompli ${doneTodayCount} tâche${doneTodayCount > 1 ? 's' : ''} aujourd'hui, bravo !`
      } else {
        message = `${timeGreeting()} ${profile.first_name}, je suis ravie de vous retrouver.`
      }

      if (urgentCount > 0) {
        message += ` Attention, ${urgentCount} tâche${urgentCount > 1 ? 's' : ''} prioritaire${urgentCount > 1 ? 's' : ''} à ne pas manquer aujourd'hui.`
      } else if (tasksCount || appointmentsCount) {
        const parts = []
        if (tasksCount) parts.push(`${tasksCount} tâche${tasksCount > 1 ? 's' : ''}`)
        if (appointmentsCount) parts.push(`${appointmentsCount} rendez-vous`)
        message += ` Vous avez ${parts.join(' et ')} aujourd'hui.`
      }

      speak(`${message} Que puis-je faire pour vous aujourd’hui ?`)
    }, 500)
    return () => clearTimeout(timer)
  }, [profile, session, speak])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey)) return
      if (event.key === 'k') {
        event.preventDefault()
        setSearchOpen((v) => !v)
      } else if (event.key === 'l') {
        event.preventDefault()
        navigate('/luna')
      } else if (event.key === 't') {
        event.preventDefault()
        navigate('/dashboard/taches')
      } else if (event.key === 'e') {
        event.preventDefault()
        navigate('/dashboard/emails')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigate])

  if (!session) return null

  return (
    <div className="app-layout">
      <AppSidebar />
      <div className="app-main">
        <AppTopbar onOpenSearch={() => setSearchOpen(true)} />
        <Outlet />
      </div>
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      {showOnboarding && <OnboardingTutorial onComplete={() => setShowOnboarding(false)} />}
    </div>
  )
}
