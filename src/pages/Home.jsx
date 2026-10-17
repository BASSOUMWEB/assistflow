import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useLanguage } from "../i18n/LanguageContext.jsx";
import { useAuthStore } from "../store/authStore";
import { LEGAL_INFO } from "../config/site";
import { pickLunaVoice } from "../utils/voiceGender";

// ─── Salutation selon l'heure ───
function getGreetingKey() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "greeting_morning";
  if (h >= 12 && h < 18) return "greeting_afternoon";
  return "greeting_evening";
}

// Page d'accueil (route "/"). Extraite telle quelle de App.jsx (étape C2 de la refonte) : même code,
// mêmes styles, mêmes effets. Seule différence : la prop de test `initialShowContent` (défaut false =
// comportement d'origine) permet de rendre le contenu côté serveur dans tests/home-render.test.mjs.
export default function Home({ initialShowContent = false }) {
  const { lang, setLang, t } = useLanguage();
  const session = useAuthStore((s) => s.session);
  const mountRef = useRef(null);
  const [showContent, setShowContent] = useState(initialShowContent);
  const [notif, setNotif] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const greeting = t(getGreetingKey());

  // Miroirs toujours à jour de lang/t, pour que le setTimeout de la salutation vocale
  // (déclenché ~2,3s après le montage, dans un effet qui ne tourne qu'une fois) n'utilise
  // jamais une closure obsolète — notamment lors d'un Fast Refresh en développement.
  const langRef = useRef(lang);
  const tRef = useRef(t);
  langRef.current = lang;
  tRef.current = t;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000008);

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 80;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    mount.appendChild(renderer.domElement);

    // ÉTOILES
    const starsGeo = new THREE.BufferGeometry();
    const pos = new Float32Array(6000);
    for (let i = 0; i < 6000; i++) pos[i] = (Math.random() - 0.5) * 400;
    starsGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(starsGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.3 })));

    // LUNE — couleur réaliste (blanc argenté légèrement chaud), le violet reste dans l'ambiance
    // autour (atmosphère + anneau ci-dessous), pas sur l'astre lui-même.
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(12, 64, 64),
      new THREE.MeshPhongMaterial({ color: 0xE8E4D8, emissive: 0x2a2620, shininess: 25 })
    );
    scene.add(moon);

    // ATMOSPHÈRE
    const atmos = new THREE.Mesh(
      new THREE.SphereGeometry(13.5, 64, 64),
      new THREE.MeshPhongMaterial({ color: 0x9B59B6, transparent: true, opacity: 0.12, side: THREE.FrontSide })
    );
    scene.add(atmos);

    // ANNEAU
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(17, 0.25, 16, 100),
      new THREE.MeshBasicMaterial({ color: 0x9B59B6, transparent: true, opacity: 0.35 })
    );
    ring.rotation.x = Math.PI / 3;
    scene.add(ring);

    // PARTICULES
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(1500);
    for (let i = 0; i < 500; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 14 + Math.random() * 12;
      pPos[i * 3] = Math.cos(a) * r;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 25;
      pPos[i * 3 + 2] = Math.sin(a) * r;
    }
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xB39DDB, size: 0.12, transparent: true, opacity: 0.7 }));
    scene.add(particles);

    // LUMIÈRES
    scene.add(new THREE.AmbientLight(0x7B2FBE, 0.5));
    const light1 = new THREE.PointLight(0x9B59B6, 2, 100);
    light1.position.set(30, 30, 30);
    scene.add(light1);
    const light2 = new THREE.PointLight(0xffffff, 1, 100);
    light2.position.set(-20, -20, 20);
    scene.add(light2);

    let cameraZ = 80;
    let entered = false;
    let t = 0;
    let rafId;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      t += 0.01;
      moon.rotation.y += 0.003;
      atmos.rotation.y -= 0.001;
      ring.rotation.z += 0.002;
      particles.rotation.y += 0.001;
      moon.position.y = Math.sin(t) * 0.5;

      if (cameraZ > 0) {
        const speed = cameraZ > 20 ? 0.5 : cameraZ > 5 ? 0.2 : 0.08;
        cameraZ -= speed;
        camera.position.z = cameraZ;
        if (cameraZ <= 0 && !entered) {
          entered = true;
          setShowContent(true);
          setTimeout(() => {
            setNotif(true);
            setTimeout(() => setNotif(false), 1500);
            setTimeout(() => {
              const speechText = tRef.current("home_greeting_speech").replace("{greeting}", tRef.current(getGreetingKey()));
              const u = new SpeechSynthesisUtterance(speechText);
              const langPrefix = langRef.current === "en" ? "en" : "fr";
              u.lang = langRef.current === "en" ? "en-US" : "fr-FR"; u.rate = 0.85; u.pitch = 1.1;
              // LUNA ne doit JAMAIS parler avec une voix masculine, y compris sur cette toute
              // première salutation — voir src/utils/voiceGender.js.
              const voice = pickLunaVoice(langPrefix, localStorage.getItem("assistflow_voice_name"));
              if (voice) u.voice = voice;
              u.onstart = () => setSpeaking(true);
              u.onend = () => setSpeaking(false);
              u.onerror = () => setSpeaking(false);
              window.speechSynthesis.speak(u);
            }, 1800);
          }, 500);
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    const resize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(rafId);
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, []);

  const cardStyle = { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(123,47,190,0.3)", borderRadius: 24, padding: 30, backdropFilter: "blur(20px)" };
  const sectionTitle = { fontSize: 28, fontWeight: "bold", fontStyle: "italic", letterSpacing: 6, color: "#fff", textAlign: "center", marginBottom: 8 };
  const sectionSub = { color: "#7B2FBE", fontSize: 11, letterSpacing: 4, textAlign: "center", marginBottom: 35 };

  return (
    <div style={{ width: "100%", minHeight: "100vh", position: "relative", background: "#000010", fontFamily: "Georgia" }}>
      {/* Fond 3D fixe */}
      <div ref={mountRef} style={{ position: "fixed", inset: 0, zIndex: 0 }} />

      {notif && (
        <div style={{ position: "fixed", top: 20, left: "50%", transform: "translateX(-50%)", background: "rgba(123,47,190,0.9)", border: "1px solid #9B59B6", borderRadius: 30, padding: "8px 24px", color: "#fff", fontSize: 12, letterSpacing: 3, zIndex: 9999 }}>
          ✦ LUNA parle... ✦
        </div>
      )}

      {showContent && (
        <>
          {/* ─── BARRE DE NAVIGATION (logo à gauche + liens à droite) ─── */}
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

          {/* ─── HÉRO ─── */}
          <main style={{ position: "relative", zIndex: 10 }}>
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

            {/* ─── FONCTIONNALITÉS ─── */}
            <section style={{ padding: "80px 20px", maxWidth: 1000, margin: "0 auto" }}>
              <h2 style={sectionTitle}>{t("home_features_title")}</h2>
              <p style={sectionSub}>{t("home_features_sub")}</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20 }}>
                {[
                  ["💜", t("home_feature_1_title"), t("home_feature_1_text")],
                  ["📧", t("home_feature_2_title"), t("home_feature_2_text")],
                  ["📅", t("home_feature_3_title"), t("home_feature_3_text")],
                  ["📣", t("home_feature_4_title"), t("home_feature_4_text")],
                  ["💼", t("home_feature_5_title"), t("home_feature_5_text")],
                  ["🛡️", t("home_feature_6_title"), t("home_feature_6_text")]
                ].map(([icon, title, text]) => (
                  <div key={title} className="feature-card" style={{ ...cardStyle, textAlign: "center" }}>
                    <div style={{ fontSize: 34, marginBottom: 12 }}>{icon}</div>
                    <h3 style={{ color: "#fff", fontSize: 15, letterSpacing: 2, marginBottom: 10 }}>{title}</h3>
                    <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 13, lineHeight: 1.7 }}>{text}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* ─── TARIFS ─── */}
            <section id="tarifs" style={{ padding: "80px 20px", maxWidth: 1100, margin: "0 auto", scrollMarginTop: 80 }}>
              <h2 style={sectionTitle}>{t("home_pricing_title")}</h2>
              <p style={sectionSub}>{t("home_pricing_sub")}</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 24 }}>
                {[
                  {
                    name: t("home_plan_starter_name"),
                    price: t("home_plan_starter_price"),
                    period: t("home_plan_starter_period"),
                    tagline: t("home_plan_starter_tagline"),
                    features: [
                      t("home_plan_starter_feature_1"),
                      t("home_plan_starter_feature_2"),
                      t("home_plan_starter_feature_3"),
                      t("home_plan_starter_feature_4"),
                    ],
                    cta: t("home_plan_starter_cta"),
                    btnClass: "btn-secondary",
                    featured: false,
                  },
                  {
                    name: t("home_plan_pro_name"),
                    price: t("home_plan_pro_price"),
                    period: t("home_plan_pro_period"),
                    tagline: t("home_plan_pro_tagline"),
                    features: [
                      t("home_plan_pro_feature_1"),
                      t("home_plan_pro_feature_2"),
                      t("home_plan_pro_feature_3"),
                      t("home_plan_pro_feature_4"),
                      t("home_plan_pro_feature_5"),
                    ],
                    cta: t("home_plan_pro_cta"),
                    btnClass: "btn-primary",
                    featured: true,
                  },
                  {
                    name: t("home_plan_business_name"),
                    price: t("home_plan_business_price"),
                    period: t("home_plan_business_period"),
                    tagline: t("home_plan_business_tagline"),
                    features: [
                      t("home_plan_business_feature_1"),
                      t("home_plan_business_feature_2"),
                      t("home_plan_business_feature_3"),
                      t("home_plan_business_feature_4"),
                      t("home_plan_business_feature_5"),
                    ],
                    cta: t("home_plan_business_cta"),
                    btnClass: "btn-secondary",
                    featured: false,
                  },
                ].map((plan) => (
                  <div
                    key={plan.name}
                    className={`feature-card${plan.featured ? " pricing-card-featured" : ""}`}
                    style={{
                      ...cardStyle,
                      textAlign: "center",
                      position: "relative",
                      display: "flex",
                      flexDirection: "column",
                      border: plan.featured ? "1px solid rgba(155,89,182,0.9)" : cardStyle.border,
                      boxShadow: plan.featured ? "0 0 40px rgba(123,47,190,0.35)" : "none",
                    }}
                  >
                    {plan.featured && (
                      <span
                        style={{
                          position: "absolute",
                          top: -14,
                          left: "50%",
                          transform: "translateX(-50%)",
                          background: "linear-gradient(135deg,#7B2FBE,#9B59B6)",
                          color: "#fff",
                          fontSize: 10,
                          fontWeight: "bold",
                          letterSpacing: 3,
                          padding: "6px 18px",
                          borderRadius: 20,
                          boxShadow: "0 0 20px rgba(123,47,190,0.7)",
                        }}
                      >
                        {t("home_plan_pro_badge")}
                      </span>
                    )}
                    <h3 style={{ color: "#fff", fontSize: 16, letterSpacing: 3, marginTop: plan.featured ? 10 : 0, marginBottom: 12 }}>
                      {plan.name}
                    </h3>
                    <p style={{ fontSize: 30, fontWeight: "bold", color: "#fff", marginBottom: 4 }}>
                      {plan.price}
                      <span style={{ fontSize: 13, fontWeight: "normal", color: "rgba(255,255,255,0.5)" }}>{plan.period}</span>
                    </p>
                    <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, marginBottom: 22 }}>{plan.tagline}</p>
                    <ul style={{ listStyle: "none", padding: 0, margin: "0 0 28px", color: "rgba(255,255,255,0.7)", fontSize: 13, lineHeight: 2.1, textAlign: "left", flex: 1 }}>
                      {plan.features.map((feature) => (
                        <li key={feature}>✦ {feature}</li>
                      ))}
                    </ul>
                    <a
                      href="/inscription"
                      className={plan.btnClass}
                      style={{ display: "inline-block", textDecoration: "none", width: "100%", boxSizing: "border-box" }}
                    >
                      {plan.cta}
                    </a>
                  </div>
                ))}
              </div>
              <p style={{ textAlign: "center", color: "rgba(255,255,255,0.35)", fontSize: 11, letterSpacing: 1, marginTop: 35 }}>
                {t("home_pricing_note")}
              </p>
            </section>

            {/* ─── QUI SOMMES-NOUS ─── */}
            <section id="qui-sommes-nous" style={{ padding: "80px 20px", maxWidth: 800, margin: "0 auto", scrollMarginTop: 80 }}>
              <h2 style={sectionTitle}>{t("home_who_title")}</h2>
              <p style={sectionSub}>{t("home_who_sub")}</p>
              <div style={cardStyle}>
                <p style={{ color: "rgba(255,255,255,0.75)", fontSize: 15, lineHeight: 2, textAlign: "center" }}>
                  {t("home_who_p1")}
                  <br /><br />
                  {t("home_who_p2")}
                  <br /><br />
                  {t("home_who_p3")}
                  <br /><br />
                  {t("home_who_p4")}
                  <br /><br />
                  {t("home_who_p5")}
                  <br /><br />
                  {t("home_who_p6")}
                </p>
              </div>
            </section>

            {/* ─── À PROPOS ─── */}
            <section id="a-propos" style={{ padding: "80px 20px", maxWidth: 800, margin: "0 auto", scrollMarginTop: 80 }}>
              <h2 style={sectionTitle}>{t("home_about_title")}</h2>
              <p style={sectionSub}>{t("home_about_sub")}</p>
              <div style={cardStyle}>
                <p style={{ color: "rgba(255,255,255,0.75)", fontSize: 15, lineHeight: 2, textAlign: "center" }}>
                  {t("home_about_p1")}
                  <br /><br />
                  {t("home_about_p2")}
                  <br /><br />
                  {t("home_about_p3")}
                </p>

                <h3 style={{ color: "#9B59B6", fontSize: 13, fontWeight: "bold", letterSpacing: 4, textAlign: "center", marginTop: 35, marginBottom: 12 }}>
                  {t("home_about_mission_title")}
                </h3>
                <p style={{ color: "rgba(255,255,255,0.75)", fontSize: 15, lineHeight: 2, textAlign: "center" }}>
                  {t("home_about_mission_text")}
                </p>

                <h3 style={{ color: "#9B59B6", fontSize: 13, fontWeight: "bold", letterSpacing: 4, textAlign: "center", marginTop: 35, marginBottom: 12 }}>
                  {t("home_about_vision_title")}
                </h3>
                <p style={{ color: "rgba(255,255,255,0.75)", fontSize: 15, lineHeight: 2, textAlign: "center" }}>
                  {t("home_about_vision_p1")}
                  <br /><br />
                  {t("home_about_vision_p2")}
                </p>

                <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, letterSpacing: 2, textAlign: "center", marginTop: 30 }}>
                  {t("home_about_values")}
                </p>
              </div>
            </section>

            {/* ─── CONTACT ─── */}
            <section id="contact" style={{ padding: "80px 20px 60px", maxWidth: 600, margin: "0 auto", textAlign: "center", scrollMarginTop: 80 }}>
              <h2 style={sectionTitle}>{t("home_contact_title")}</h2>
              <p style={sectionSub}>{t("home_contact_sub")}</p>
              <div style={cardStyle}>
                <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 14, lineHeight: 1.9, marginBottom: 25 }}>
                  {t("home_contact_text")}
                </p>
                <a href={`mailto:${LEGAL_INFO.email}`} className="btn-primary" style={{ display: "inline-block", textDecoration: "none" }}>
                  {t("home_contact_cta")}
                </a>
              </div>
            </section>

            {/* ─── PIED DE PAGE ─── */}
            <footer style={{ borderTop: "1px solid rgba(123,47,190,0.25)", padding: "35px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 18, background: "rgba(0,0,8,0.6)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <img
                  src="/bassil.png"
                  alt="BASSIL"
                  style={{ width: 44, height: 44, borderRadius: "50%", objectFit: "cover", border: "2px solid #7B2FBE", boxShadow: "0 0 15px rgba(123,47,190,0.6)" }}
                  onError={(e) => {
                    const span = document.createElement("span");
                    span.textContent = "🛡️";
                    span.style.cssText = "width:44px;height:44px;border-radius:50%;background:rgba(123,47,190,0.3);border:2px solid #7B2FBE;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 0 15px rgba(123,47,190,0.6);";
                    e.currentTarget.replaceWith(span);
                  }}
                />
                <div>
                  <div style={{ color: "#7B2FBE", fontSize: 10, letterSpacing: 3 }}>{t("home_footer_bassil_name")}</div>
                  <div style={{ color: "rgba(255,255,255,0.4)", fontSize: 11 }}>{t("home_footer_bassil_status")}</div>
                </div>
              </div>
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 12, fontStyle: "italic" }}>{t("home_footer_promise")}</p>
              <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 11, letterSpacing: 2 }}>© {new Date().getFullYear()} ASSISTFLOW AI — {t("home_footer_rights")}</p>
            </footer>
          </main>
        </>
      )}

      <GlobalStyles />
    </div>
  );
}

// ─── Styles globaux (animations + effets hover) ───
function GlobalStyles() {
  return (
    <style>{`
      html { scroll-behavior: smooth; }
      @keyframes fadeIn { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
      @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }

      .btn-primary {
        background: linear-gradient(135deg,#7B2FBE,#9B59B6);
        color: #fff; border: none; padding: 16px 50px; border-radius: 30px;
        font-size: 13px; cursor: pointer; letter-spacing: 3px; font-family: Georgia;
        box-shadow: 0 0 30px rgba(123,47,190,0.6);
        transition: transform 0.3s ease, box-shadow 0.3s ease;
      }
      .btn-primary:hover {
        transform: translateY(-4px) scale(1.05);
        box-shadow: 0 0 50px rgba(155,89,182,1), 0 0 90px rgba(123,47,190,0.5);
      }

      .btn-luna-cta {
        box-shadow: 0 0 45px rgba(155,89,182,0.9), 0 0 90px rgba(123,47,190,0.5);
        animation: luna-cta-glow 2.4s ease-in-out infinite;
      }
      .btn-luna-cta:hover {
        box-shadow: 0 0 65px rgba(155,89,182,1), 0 0 130px rgba(123,47,190,0.7);
      }
      @keyframes luna-cta-glow {
        0%, 100% { box-shadow: 0 0 45px rgba(155,89,182,0.9), 0 0 90px rgba(123,47,190,0.5); }
        50% { box-shadow: 0 0 65px rgba(155,89,182,1), 0 0 120px rgba(123,47,190,0.7); }
      }

      .btn-secondary {
        background: transparent; color: #fff;
        border: 1px solid rgba(123,47,190,0.8); padding: 16px 50px; border-radius: 30px;
        font-size: 13px; cursor: pointer; letter-spacing: 3px; font-family: Georgia;
        transition: transform 0.3s ease, box-shadow 0.3s ease, background 0.3s ease;
      }
      .btn-secondary:hover {
        transform: translateY(-4px) scale(1.05);
        background: rgba(123,47,190,0.25);
        box-shadow: 0 0 40px rgba(123,47,190,0.7);
      }

      .nav-link {
        color: rgba(255,255,255,0.75); text-decoration: none;
        font-size: 12px; letter-spacing: 3px; font-family: Georgia;
        font-weight: bold; font-style: italic;
        transition: color 0.3s ease, text-shadow 0.3s ease;
      }
      .nav-link:hover { color: #fff; text-shadow: 0 0 15px rgba(155,89,182,1); }

      .lang-switch {
        display: flex; align-items: center; gap: 6px;
        font-family: Georgia; font-size: 11px; letter-spacing: 1px;
      }
      .lang-switch span { color: rgba(255,255,255,0.25); }
      .lang-switch button {
        background: none; border: none; cursor: pointer; padding: 2px 4px;
        color: rgba(255,255,255,0.5); font-family: Georgia; font-size: 11px;
        letter-spacing: 1px; font-weight: bold; transition: color 0.3s ease, text-shadow 0.3s ease;
      }
      .lang-switch button.active {
        color: #9B59B6; text-shadow: 0 0 12px rgba(155,89,182,0.9);
      }
      .lang-switch button:hover { color: #fff; }

      .btn-contact {
        color: #fff; text-decoration: none; font-size: 12px; letter-spacing: 3px;
        font-family: Georgia; font-weight: bold; font-style: italic;
        border: 1px solid rgba(123,47,190,0.8);
        padding: 9px 22px; border-radius: 20px;
        transition: background 0.3s ease, box-shadow 0.3s ease, transform 0.3s ease;
      }
      .btn-contact:hover {
        background: rgba(123,47,190,0.35);
        box-shadow: 0 0 25px rgba(123,47,190,0.8);
        transform: translateY(-2px);
      }

      .feature-card { transition: transform 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease; }
      .feature-card:hover {
        transform: translateY(-6px);
        box-shadow: 0 0 35px rgba(123,47,190,0.45);
        border-color: rgba(155,89,182,0.7) !important;
      }

      .pricing-card-featured { transform: scale(1.05); }
      .pricing-card-featured:hover {
        transform: scale(1.05) translateY(-6px);
        box-shadow: 0 0 45px rgba(123,47,190,0.55);
      }

      @media (max-width: 900px) {
        .pricing-card-featured { transform: scale(1); }
        .pricing-card-featured:hover { transform: translateY(-6px); }
      }

      @media (max-width: 640px) {
        h1 { font-size: 44px !important; letter-spacing: 8px !important; }
        header { gap: 14px !important; padding: 10px 14px !important; }
        .nav-logo { height: 44px !important; }
        .nav-link { font-size: 10px !important; letter-spacing: 2px !important; }
        .btn-contact { padding: 7px 14px !important; font-size: 10px !important; }
      }

      @media (prefers-reduced-motion: reduce) {
        * { animation: none !important; transition: none !important; }
        html { scroll-behavior: auto; }
      }
    `}</style>
  );
}
