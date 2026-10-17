

// Pied de page : BASSIL, promesse, copyright.
export default function HomeFooter({ t }) {
  return (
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
  );
}
