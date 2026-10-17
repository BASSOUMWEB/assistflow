import { useState } from "react";
import { useLanguage } from "../i18n/LanguageContext.jsx";
import { useAuthStore } from "../store/authStore";
import MoonScene from "../components/home/MoonScene.jsx";
import useGreetingSpeech from "../components/home/useGreetingSpeech.js";
import { getGreetingKey } from "../components/home/greeting.js";
import HomeHeader from "../components/home/HomeHeader.jsx";
import Hero from "../components/home/Hero.jsx";
import FeatureGrid from "../components/home/FeatureGrid.jsx";
import PricingSection from "../components/home/PricingSection.jsx";
import WhoSection from "../components/home/WhoSection.jsx";
import AboutSection from "../components/home/AboutSection.jsx";
import ContactSection from "../components/home/ContactSection.jsx";
import HomeFooter from "../components/home/HomeFooter.jsx";
import HomeStyles from "../components/home/HomeStyles.jsx";

// Page d'accueil (route "/"). Composition de composants extraits tels quels de l'ancienne App.jsx
// (étape C2 de la refonte) : tests/home-render.test.mjs prouve que le HTML rendu est identique.
// La prop `initialShowContent` (défaut false = comportement d'origine) ne sert qu'aux tests, pour
// rendre le contenu côté serveur sans attendre le voyage de la caméra.
export default function Home({ initialShowContent = false }) {
  const { lang, setLang, t } = useLanguage();
  const session = useAuthStore((s) => s.session);
  const [showContent, setShowContent] = useState(initialShowContent);
  const { notif, speaking, start: startGreeting } = useGreetingSpeech(lang, t);
  const greeting = t(getGreetingKey());

  // Fin du voyage de la caméra : affiche le contenu puis lance la salutation (ordre d'origine).
  const handleArrived = () => {
    setShowContent(true);
    startGreeting();
  };

  return (
    <div style={{ width: "100%", minHeight: "100vh", position: "relative", background: "var(--bg)", fontFamily: "var(--font-sans)" }}>
      {/* Fond 3D fixe */}
      <MoonScene onArrived={handleArrived} />

      {notif && (
        <div style={{ position: "fixed", top: 20, left: "50%", transform: "translateX(-50%)", background: "var(--accent)", border: "1px solid var(--accent-2)", borderRadius: 30, padding: "8px 24px", color: "var(--accent-contrast)", fontSize: 12, letterSpacing: 3, zIndex: 9999 }}>
          ✦ LUNA parle... ✦
        </div>
      )}

      {showContent && (
        <>
          {/* ─── BARRE DE NAVIGATION (logo à gauche + liens à droite) ─── */}
          <HomeHeader t={t} lang={lang} setLang={setLang} />

          <main style={{ position: "relative", zIndex: 10 }}>
            <Hero t={t} lang={lang} greeting={greeting} speaking={speaking} session={session} />
            <FeatureGrid t={t} />
            <PricingSection t={t} />
            <WhoSection t={t} />
            <AboutSection t={t} />
            <ContactSection t={t} />
            <HomeFooter t={t} />
          </main>
        </>
      )}

      <HomeStyles />
    </div>
  );
}
