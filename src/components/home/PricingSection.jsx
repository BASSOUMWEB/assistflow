import { cardStyle, sectionTitle, sectionSub } from "./homeStyles.js";

// Trois offres (Starter / Pro / Business). Les montants viennent de translations.js, jamais écrits ici.
export default function PricingSection({ t }) {
  return (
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
                      border: plan.featured ? "1px solid var(--accent)" : cardStyle.border,
                      boxShadow: plan.featured ? "0 0 40px rgba(var(--accent-rgb),0.22)" : "none",
                    }}
                  >
                    {plan.featured && (
                      <span
                        style={{
                          position: "absolute",
                          top: -14,
                          left: "50%",
                          transform: "translateX(-50%)",
                          background: "linear-gradient(135deg,var(--accent),var(--accent-soft))",
                          color: "var(--accent-contrast)",
                          fontSize: 10,
                          fontWeight: "bold",
                          letterSpacing: 3,
                          padding: "6px 18px",
                          borderRadius: 20,
                          boxShadow: "0 0 20px rgba(var(--accent-2-rgb),0.45)",
                        }}
                      >
                        {t("home_plan_pro_badge")}
                      </span>
                    )}
                    <h3 style={{ color: "var(--text)", fontSize: 16, letterSpacing: 3, marginTop: plan.featured ? 10 : 0, marginBottom: 12 }}>
                      {plan.name}
                    </h3>
                    <p style={{ fontSize: 30, fontWeight: "bold", color: "var(--text)", marginBottom: 4 }}>
                      {plan.price}
                      <span style={{ fontSize: 13, fontWeight: "normal", color: "var(--text-muted)" }}>{plan.period}</span>
                    </p>
                    <p style={{ color: "var(--text-muted)", fontSize: 12, marginBottom: 22 }}>{plan.tagline}</p>
                    <ul style={{ listStyle: "none", padding: 0, margin: "0 0 28px", color: "var(--text)", fontSize: 13, lineHeight: 2.1, textAlign: "left", flex: 1 }}>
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
              <p style={{ textAlign: "center", color: "var(--text-muted)", fontSize: 11, letterSpacing: 1, marginTop: 35 }}>
                {t("home_pricing_note")}
              </p>
            </section>
  );
}
