import LunaAvatar from "../ui/LunaAvatar";


// Héros : photo de LUNA (jamais retirée), égaliseur, salutation, titre, boutons.
export default function Hero({ t, lang, greeting, speaking, session }) {
  return (
            <section style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "100px 20px 60px", textAlign: "center", color: "var(--text)", animation: "fadeIn 1.5s ease forwards" }}>
              <LunaAvatar
                alt="LUNA"
                className={`luna-hero-avatar${speaking ? " is-speaking" : ""}`}
                style={{ width: 220, height: 220, borderRadius: "50%", objectFit: "cover", objectPosition: "top", border: "3px solid var(--accent-2)", boxShadow: "0 0 60px rgba(var(--accent-2-rgb),0.45), 0 0 120px rgba(var(--accent-rgb),0.18)", marginBottom: 20 }}
              />
              <div className={`luna-eq${speaking ? " is-speaking" : ""}`} aria-hidden="true">
                <span /><span /><span /><span />
              </div>
              <p style={{ color: "var(--accent-soft)", fontSize: 13, letterSpacing: 4, marginBottom: 6 }}>{greeting} ✦</p>
              <h1 style={{ fontSize: 64, fontWeight: "bold", fontStyle: "normal", background: "linear-gradient(135deg,var(--text) 0%,var(--accent) 55%,var(--accent-2) 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: 14, margin: "0 0 5px", filter: "drop-shadow(0 0 22px rgba(var(--accent-2-rgb),0.30))" }}>LUNA</h1>
              <p style={{ color: "var(--accent)", fontSize: 11, letterSpacing: 6, marginBottom: 20 }}>{t("home_hero_tagline")}</p>
              <p style={{ fontSize: 17, fontWeight: "bold", fontStyle: "normal", color: "var(--text)", letterSpacing: 2, lineHeight: 1.9, textShadow: "none", marginBottom: 30, maxWidth: 600 }}>
                {t("home_hero_slogan_line1")}<br />
                {t("home_hero_slogan_line2")}
              </p>
              <div style={{ display: "flex", gap: 20, justifyContent: "center", flexWrap: "wrap" }}>
                <a href={session ? "/luna" : "/connexion"} className="btn-primary btn-luna-cta" style={{ textDecoration: "none", display: "inline-block" }}>
                  ✦ {lang === "en" ? "TALK TO LUNA" : "PARLER À LUNA"} ✦
                </a>
                <a href="/connexion" className="btn-primary" style={{ textDecoration: "none", display: "inline-block" }}>{t("home_hero_login")}</a>
                <a href="/inscription" className="btn-secondary" style={{ textDecoration: "none", display: "inline-block" }}>{t("home_hero_signup")}</a>
              </div>
              <p style={{ color: "var(--text-muted)", fontSize: 11, letterSpacing: 3, marginTop: 60 }}>{t("home_hero_scroll")}</p>
            </section>
  );
}
