import { cardStyle, sectionTitle, sectionSub } from "./homeStyles.js";

// Section « À propos » (mission, vision, valeurs).
export default function AboutSection({ t }) {
  return (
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
  );
}
