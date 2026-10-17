

// Pied de page : BASSIL, promesse, copyright.
export default function HomeFooter({ t }) {
  return (
            <footer style={{ borderTop: "1px solid var(--border)", padding: "35px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 18, background: "rgba(var(--bg-rgb),0.9)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <img
                  src="/bassil.png"
                  alt="BASSIL"
                  style={{ width: 44, height: 44, borderRadius: "50%", objectFit: "cover", border: "2px solid var(--accent)", boxShadow: "0 0 15px rgba(var(--accent-2-rgb),0.40)" }}
                  onError={(e) => {
                    const span = document.createElement("span");
                    span.textContent = "🛡️";
                    span.style.cssText = "width:44px;height:44px;border-radius:50%;background:var(--surface);border:2px solid var(--accent);display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 0 15px rgba(var(--accent-2-rgb),0.40);";
                    e.currentTarget.replaceWith(span);
                  }}
                />
                <div>
                  <div style={{ color: "var(--accent)", fontSize: 10, letterSpacing: 3 }}>{t("home_footer_bassil_name")}</div>
                  <div style={{ color: "var(--text-muted)", fontSize: 11 }}>{t("home_footer_bassil_status")}</div>
                </div>
              </div>
              <p style={{ color: "var(--text-muted)", fontSize: 12, fontStyle: "italic" }}>{t("home_footer_promise")}</p>
              <p style={{ color: "var(--text-muted)", fontSize: 11, letterSpacing: 2 }}>© {new Date().getFullYear()} ASSISTFLOW AI — {t("home_footer_rights")}</p>
            </footer>
  );
}
