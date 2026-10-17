import { cardStyle, sectionTitle, sectionSub } from "./homeStyles.js";

// Section « Qui sommes-nous ».
export default function WhoSection({ t }) {
  return (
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
  );
}
