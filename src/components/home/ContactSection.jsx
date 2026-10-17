import { cardStyle, sectionTitle, sectionSub } from "./homeStyles.js";
import { LEGAL_INFO } from "../../config/site";

// Section contact (mailto).
export default function ContactSection({ t }) {
  return (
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
  );
}
