import GlassCard from '../components/ui/GlassCard'
import { useSEO } from '../hooks/useSEO'
import { LEGAL_INFO } from '../config/site'

export default function ConditionsUtilisation() {
  useSEO({
    title: "Conditions d'utilisation",
    description: "Conditions générales d'utilisation d'ASSISTFLOW AI et de l'assistante LUNA.",
    path: '/conditions-utilisation',
  })

  return (
    <div className="page-container legal-page">
      <section className="page-hero">
        <h1 className="text-3d">Conditions d'utilisation</h1>
      </section>

      <GlassCard className="page-block">
        <h2>Objet</h2>
        <p>
          Les présentes conditions régissent l'utilisation du site et des services ASSISTFLOW AI, incluant
          l'assistante LUNA en mode Amie personnelle ou Assistant business.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Accès au service</h2>
        <p>
          L'accès à LUNA nécessite la création d'un compte. Vous êtes responsable de la confidentialité de
          vos identifiants et de toute activité effectuée depuis votre compte.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Utilisation acceptable</h2>
        <p>
          Vous vous engagez à utiliser LUNA dans le respect des lois en vigueur et à ne pas détourner le
          service à des fins frauduleuses, illégales ou nuisibles.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Abonnements et tarifs</h2>
        <p>
          Les plans Starter, Pro et Business sont facturés selon les tarifs affichés sur la page Nos
          services. ASSISTFLOW AI se réserve le droit de faire évoluer ces tarifs avec préavis.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Contact</h2>
        <p>Pour toute question relative à ces conditions, contactez-nous à {LEGAL_INFO.email}.</p>
      </GlassCard>

      <p className="legal-copyright">
        © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.editor} — Tous droits réservés.
      </p>
    </div>
  )
}
