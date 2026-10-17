

// Barre de navigation fixe : logo, ancres, bascule FR/EN.
export default function HomeHeader({ t, lang, setLang }) {
  return (
          <header style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 100, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 28, padding: "11px 30px", background: "rgba(0,0,8,0.55)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(123,47,190,0.25)" }}>
            <img
              src="/logo.png"
              alt="ASSISTFLOW AI"
              className="nav-logo"
              style={{ height: 58, objectFit: "contain" }}
              onError={(e) => { e.currentTarget.style.display = "none"; }}
            />
            <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
              <a href="#qui-sommes-nous" className="nav-link">{t("home_nav_who")}</a>
              <a href="#a-propos" className="nav-link">{t("home_nav_about")}</a>
              <a href="#tarifs" className="nav-link">{t("home_nav_pricing")}</a>
              <a href="#contact" className="btn-contact">{t("home_nav_contact")}</a>
              <div className="lang-switch">
                <button type="button" className={lang === "fr" ? "active" : ""} onClick={() => setLang("fr")}>FR</button>
                <span>|</span>
                <button type="button" className={lang === "en" ? "active" : ""} onClick={() => setLang("en")}>EN</button>
              </div>
            </div>
          </header>
  );
}
