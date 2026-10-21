import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './index.css'
import './App.css'
import './styles/shell.css'
import App from './App.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import ForgotPassword from './pages/ForgotPassword.jsx'
import ResetPassword from './pages/ResetPassword.jsx'
import Luna from './pages/Luna.jsx'
import About from './pages/About.jsx'
import Services from './pages/Services.jsx'
import Tarifs from './pages/Tarifs.jsx'
import Blog from './pages/Blog.jsx'
import BlogPost from './pages/BlogPost.jsx'
import Prestations from './pages/Prestations.jsx'
import MentionsLegales from './pages/MentionsLegales.jsx'
import PolitiqueConfidentialite from './pages/PolitiqueConfidentialite.jsx'
import ConditionsUtilisation from './pages/ConditionsUtilisation.jsx'
import Cookies from './pages/Cookies.jsx'
import ConditionsVente from './pages/ConditionsVente.jsx'
import Remboursement from './pages/Remboursement.jsx'
import Contact from './pages/Contact.jsx'
import Avis from './pages/Avis.jsx'
import Vision from './pages/Vision.jsx'
import Admin from './pages/Admin.jsx'
import TikTokCallback from './pages/TikTokCallback.jsx'
import InstagramCallback from './pages/InstagramCallback.jsx'
import PublicBooking from './pages/PublicBooking.jsx'
import NotFound from './pages/NotFound.jsx'
import DiagnosticVoix from './pages/DiagnosticVoix.jsx'
import PublicLayout from './components/layout/PublicLayout.jsx'
import RouteLoadingScreen from './components/layout/RouteLoadingScreen.jsx'
import { LanguageProvider } from './i18n/LanguageContext.jsx'
import AppLayout from './components/layout/AppLayout.jsx'
import DashboardLayout from './pages/dashboard/DashboardLayout.jsx'
import Emails from './pages/dashboard/Emails.jsx'
import Comments from './pages/dashboard/Comments.jsx'
import Appointments from './pages/dashboard/Appointments.jsx'
import Tasks from './pages/dashboard/Tasks.jsx'
import Notes from './pages/dashboard/Notes.jsx'
import Opportunities from './pages/dashboard/Opportunities.jsx'
import Parametres from './pages/dashboard/Parametres.jsx'
import Overview from './pages/dashboard/Overview.jsx'
import Projects from './pages/dashboard/Projects.jsx'
import Securite from './pages/dashboard/Securite.jsx'
import Bientot from './pages/dashboard/Bientot.jsx'
import BassilGuide from './components/ui/BassilGuide.jsx'
import BassilToast from './components/ui/BassilToast.jsx'
import ErrorBoundary from './components/layout/ErrorBoundary.jsx'
import { useAuthStore } from './store/authStore'

function Root() {
  const init = useAuthStore((s) => s.init)

  useEffect(() => {
    init()
  }, [init])

  return (
    <LanguageProvider>
      <RouteLoadingScreen />
      <BassilGuide />
      <BassilToast />
      <ErrorBoundary>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/connexion" element={<Login />} />
        <Route path="/inscription" element={<Signup />} />
        <Route path="/mot-de-passe-oublie" element={<ForgotPassword />} />
        <Route path="/reinitialiser-mot-de-passe" element={<ResetPassword />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/auth/tiktok/callback" element={<TikTokCallback />} />
        <Route path="/auth/instagram/callback" element={<InstagramCallback />} />
        <Route path="/r/:slug" element={<PublicBooking />} />
        <Route path="/diagnostic-voix" element={<DiagnosticVoix />} />
        <Route element={<PublicLayout />}>
          <Route path="/qui-sommes-nous" element={<About />} />
          <Route path="/nos-services" element={<Services />} />
          <Route path="/tarifs" element={<Tarifs />} />
          <Route path="/prestations" element={<Prestations />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route path="/avis" element={<Avis />} />
          <Route path="/vision" element={<Vision />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/mentions-legales" element={<MentionsLegales />} />
          {/* /confidentialite et /conditions sont les adresses courtes demandées (ex. pour la
              soumission TikTok Developers) — les anciennes adresses restent actives en alias
              pour ne casser aucun lien déjà partagé/indexé. */}
          <Route path="/confidentialite" element={<PolitiqueConfidentialite />} />
          <Route path="/politique-de-confidentialite" element={<PolitiqueConfidentialite />} />
          <Route path="/conditions" element={<ConditionsUtilisation />} />
          <Route path="/conditions-utilisation" element={<ConditionsUtilisation />} />
          <Route path="/conditions-vente" element={<ConditionsVente />} />
          <Route path="/remboursement" element={<Remboursement />} />
          <Route path="/cookies" element={<Cookies />} />
        </Route>
        <Route element={<AppLayout />}>
          <Route path="/luna" element={<Luna />} />
          <Route path="/dashboard" element={<DashboardLayout />}>
            {/* /dashboard = Accueil de l'application (tableau de bord) ; la discussion vit sur /luna. */}
            <Route index element={<Overview />} />
            <Route path="projets" element={<Projects />} />
            <Route path="securite" element={<Securite />} />
            <Route path="bientot/:slug" element={<Bientot />} />
            <Route path="emails" element={<Emails />} />
            <Route path="commentaires" element={<Comments />} />
            <Route path="rendez-vous" element={<Appointments />} />
            <Route path="taches" element={<Tasks />} />
            <Route path="notes" element={<Notes />} />
            <Route path="opportunites" element={<Opportunities />} />
            <Route path="parametres" element={<Parametres />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      </ErrorBoundary>
    </LanguageProvider>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Root />
    </BrowserRouter>
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
