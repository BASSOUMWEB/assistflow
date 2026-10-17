

// Héros : photo de LUNA (jamais retirée), égaliseur, salutation, titre, boutons.
export default function Hero({ t, lang, greeting, speaking, session }) {
  return (
            <section style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "100px 20px 60px", textAlign: "center", color: "#fff", animation: "fadeIn 1.5s ease forwards" }}>
              <img
                src="/luna.png"
                alt="LUNA"
                className={`luna-hero-avatar${speaking ? " is-speaking" : ""}`}
                style={{ width: 220, height: 220, borderRadius: "50%", objectFit: "cover", objectPosition: "top", border: "3px solid rgba(123,47,190,0.9)", boxShadow: "0 0 60px rgba(123,47,190,0.9), 0 0 120px rgba(123,47,190,0.4)", marginBottom: 20 }}
              />
              <div className={`luna-eq${speaking ? " is-speaking" : ""}`} aria-hidden="true">
                <span /><span /><span /><span />
              </div>
              <p style={{ color: "#B39DDB", fontSize: 13, letterSpacing: 4, marginBottom: 6 }}>{greeting} ✦</p>
              <h1 style={{ fontSize: 64, fontWeight: "bold", fontStyle: "italic", background: "linear-gradient(135deg,#fff 0%,#9B59B6 50%,#fff 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: 14, margin: "0 0 5px", filter: "drop-shadow(0 0 30px rgba(155,89,182,0.8))" }}>LUNA</h1>
              <p style={{ color: "#7B2FBE", fontSize: 11, letterSpacing: 6, marginBottom: 20 }}>{t("home_hero_tagline")}</p>
              <p style={{ fontSize: 17, fontWeight: "bold", fontStyle: "italic", color: "rgba(255,255,255,0.9)", letterSpacing: 2, lineHeight: 1.9, textShadow: "0 0 20px rgba(123,47,190,0.8)", marginBottom: 30, maxWidth: 600 }}>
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
              <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 11, letterSpacing: 3, marginTop: 60 }}>{t("home_hero_scroll")}</p>
            </section>
  );
}
