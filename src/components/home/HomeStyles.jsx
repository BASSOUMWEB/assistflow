// Styles globaux de l'accueil (animations + effets de survol). Toutes les couleurs viennent des jetons
// de src/styles/tokens.css (mode blanc par défaut, mode sombre au choix) — plus aucune couleur en dur.
export default function HomeStyles() {
  return (
    <style>{`
      html { scroll-behavior: smooth; }
      @keyframes fadeIn { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
      @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }

      .btn-primary {
        background: linear-gradient(135deg, var(--accent), var(--accent-soft));
        color: var(--accent-contrast); border: none; padding: 16px 50px; border-radius: 30px;
        font-size: 13px; cursor: pointer; letter-spacing: 3px; font-family: var(--font-sans);
        font-weight: 600;
        box-shadow: 0 8px 24px rgba(var(--accent-rgb), 0.30), 0 0 0 1px rgba(var(--accent-2-rgb), 0.30);
        transition: transform 0.3s ease, box-shadow 0.3s ease;
      }
      .btn-primary:hover {
        transform: translateY(-3px) scale(1.03);
        box-shadow: 0 12px 32px rgba(var(--accent-rgb), 0.38), 0 0 28px rgba(var(--accent-2-rgb), 0.45);
      }

      .btn-luna-cta {
        box-shadow: 0 8px 28px rgba(var(--accent-rgb), 0.35), 0 0 36px rgba(var(--accent-2-rgb), 0.40);
        animation: luna-cta-glow 2.8s ease-in-out infinite;
      }
      .btn-luna-cta:hover {
        box-shadow: 0 12px 36px rgba(var(--accent-rgb), 0.42), 0 0 52px rgba(var(--accent-2-rgb), 0.55);
      }
      @keyframes luna-cta-glow {
        0%, 100% { box-shadow: 0 8px 28px rgba(var(--accent-rgb), 0.35), 0 0 30px rgba(var(--accent-2-rgb), 0.30); }
        50% { box-shadow: 0 10px 32px rgba(var(--accent-rgb), 0.40), 0 0 48px rgba(var(--accent-2-rgb), 0.50); }
      }

      .btn-secondary {
        background: transparent; color: var(--accent);
        border: 1.5px solid var(--accent); padding: 16px 50px; border-radius: 30px;
        font-size: 13px; cursor: pointer; letter-spacing: 3px; font-family: var(--font-sans);
        font-weight: 600;
        transition: transform 0.3s ease, box-shadow 0.3s ease, background 0.3s ease;
      }
      .btn-secondary:hover {
        transform: translateY(-3px) scale(1.03);
        background: rgba(var(--accent-rgb), 0.08);
        box-shadow: 0 0 28px rgba(var(--accent-2-rgb), 0.35);
      }

      .nav-link {
        color: var(--text-muted); text-decoration: none;
        font-size: 12px; letter-spacing: 3px; font-family: var(--font-sans);
        font-weight: 600;
        transition: color 0.3s ease;
      }
      .nav-link:hover { color: var(--accent); }

      .lang-switch {
        display: flex; align-items: center; gap: 6px;
        font-family: var(--font-sans); font-size: 11px; letter-spacing: 1px;
      }
      .lang-switch span { color: var(--border); }
      .lang-switch button {
        background: none; border: none; cursor: pointer; padding: 2px 4px;
        color: var(--text-muted); font-family: var(--font-sans); font-size: 11px;
        letter-spacing: 1px; font-weight: bold; transition: color 0.3s ease;
      }
      .lang-switch button.active { color: var(--accent); }
      .lang-switch button:hover { color: var(--text); }

      .btn-contact {
        color: var(--accent); text-decoration: none; font-size: 12px; letter-spacing: 3px;
        font-family: var(--font-sans); font-weight: 600;
        border: 1.5px solid var(--accent);
        padding: 9px 22px; border-radius: 20px;
        transition: background 0.3s ease, box-shadow 0.3s ease, transform 0.3s ease;
      }
      .btn-contact:hover {
        background: rgba(var(--accent-rgb), 0.08);
        box-shadow: 0 0 22px rgba(var(--accent-2-rgb), 0.40);
        transform: translateY(-2px);
      }

      .feature-card { transition: transform 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease; }
      .feature-card:hover {
        transform: translateY(-6px);
        box-shadow: 0 14px 34px rgba(var(--accent-rgb), 0.16), 0 0 0 1px rgba(var(--accent-2-rgb), 0.35);
        border-color: var(--accent-2) !important;
      }

      .pricing-card-featured { transform: scale(1.05); }
      .pricing-card-featured:hover {
        transform: scale(1.05) translateY(-6px);
        box-shadow: 0 16px 40px rgba(var(--accent-rgb), 0.24), 0 0 0 1px rgba(var(--accent-2-rgb), 0.45);
      }

      a:focus-visible, button:focus-visible {
        outline: 2px solid var(--accent-2);
        outline-offset: 3px;
      }

      @media (max-width: 900px) {
        .pricing-card-featured { transform: scale(1); }
        .pricing-card-featured:hover { transform: translateY(-6px); }
      }

      @media (max-width: 640px) {
        h1 { font-size: 44px !important; letter-spacing: 8px !important; }
        /* Mobile : le logo sur une ligne, puis les liens, le bouton contact et FR/EN sur deux lignes centrées. */
        header { flex-wrap: wrap !important; gap: 6px 14px !important; padding: 8px 14px !important; }
        header > div { flex: 1 1 100% !important; min-width: 0; flex-wrap: wrap !important; justify-content: center; gap: 8px 16px !important; padding-bottom: 2px; }
        main > section:first-of-type { padding-top: 150px !important; }
        .nav-logo { height: 36px !important; }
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
