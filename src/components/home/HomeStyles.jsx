// Styles globaux de l'accueil (animations + effets de survol), copiés tels quels de l'ancienne App.jsx.
export default function HomeStyles() {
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
