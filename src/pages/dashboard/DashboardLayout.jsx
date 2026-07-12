import { Outlet } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import LegalFooter from '../../components/layout/LegalFooter'
import OfflineNotice from '../../components/ui/OfflineNotice'
import { dashboardGreeting } from '../../utils/greeting'

// Coquille des pages "Outils" du dashboard (Emails, Commentaires, Rendez-vous, Tâches, Notes,
// Opportunités, Paramètres) : salutation écrite + bannière d'essai + le contenu de la page via
// Outlet. Le menu latéral et le menu avatar vivent désormais dans AppLayout (commun à toutes
// les pages internes, y compris /luna).
export default function DashboardLayout() {
  const profile = useAuthStore((s) => s.profile)
  const session = useAuthStore((s) => s.session)

  if (!session) return null

  const trialDaysLeft = profile?.trial_ends_at
    ? Math.ceil((new Date(profile.trial_ends_at).getTime() - Date.now()) / 86_400_000)
    : null

  return (
    <main className="dashboard-main">
      <header className="dashboard-header">
        <h1 className="text-3d">{dashboardGreeting(profile?.first_name)}</h1>
      </header>
      {trialDaysLeft !== null && trialDaysLeft >= 0 && (
        <div className="trial-banner">
          {trialDaysLeft === 0
            ? "Votre essai gratuit se termine aujourd'hui."
            : `Essai gratuit : ${trialDaysLeft} jour${trialDaysLeft > 1 ? 's' : ''} restant${trialDaysLeft > 1 ? 's' : ''}.`}{' '}
          <a href="/tarifs">Voir les plans</a>
        </div>
      )}
      <OfflineNotice />
      <Outlet />
      <LegalFooter />
    </main>
  )
}
