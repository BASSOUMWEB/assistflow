import { cardStyle, sectionTitle, sectionSub } from "./homeStyles.js";

// Grille des 6 fonctionnalités.
export default function FeatureGrid({ t }) {
  return (
            <section style={{ padding: "80px 20px", maxWidth: 1000, margin: "0 auto" }}>
              <h2 style={sectionTitle}>{t("home_features_title")}</h2>
              <p style={sectionSub}>{t("home_features_sub")}</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20 }}>
                {[
                  ["💙", t("home_feature_1_title"), t("home_feature_1_text")],
                  ["📧", t("home_feature_2_title"), t("home_feature_2_text")],
                  ["📅", t("home_feature_3_title"), t("home_feature_3_text")],
                  ["📣", t("home_feature_4_title"), t("home_feature_4_text")],
                  ["💼", t("home_feature_5_title"), t("home_feature_5_text")],
                  ["🛡️", t("home_feature_6_title"), t("home_feature_6_text")]
                ].map(([icon, title, text]) => (
                  <div key={title} className="feature-card" style={{ ...cardStyle, textAlign: "center" }}>
                    <div style={{ fontSize: 34, marginBottom: 12 }}>{icon}</div>
                    <h3 style={{ color: "var(--text)", fontSize: 15, letterSpacing: 2, marginBottom: 10 }}>{title}</h3>
                    <p style={{ color: "var(--text-muted)", fontSize: 13, lineHeight: 1.7 }}>{text}</p>
                  </div>
                ))}
              </div>
            </section>
  );
}
