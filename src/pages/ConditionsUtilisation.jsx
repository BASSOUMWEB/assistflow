import GlassCard from '../components/ui/GlassCard'
import { Link } from 'react-router-dom'
import { useSEO } from '../hooks/useSEO'
import { LEGAL_INFO } from '../config/site'

export default function ConditionsUtilisation() {
  useSEO({
    title: "Conditions d'utilisation",
    description:
      "Conditions générales d'utilisation d'ASSISTFLOW AI et de l'assistante LUNA, y compris pour les comptes tiers connectés (TikTok).",
    path: '/conditions',
  })

  return (
    <div className="page-container legal-page">
      <section className="page-hero">
        <h1 className="text-3d">Conditions d'utilisation</h1>
        <p className="page-hero-subtitle">Dernière mise à jour : 2026</p>
      </section>

      <GlassCard className="page-block">
        <h2>Objet</h2>
        <p>
          Les présentes conditions régissent l'utilisation du site et des services ASSISTFLOW AI, incluant
          l'assistante LUNA en mode Amie personnelle ou Assistant business. En créant un compte, vous acceptez
          ces conditions ainsi que notre <Link to="/confidentialite">politique de confidentialité</Link>. Le
          service est accessible dans le monde entier, avec une attention particulière portée à l'Afrique
          francophone.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Accès au service</h2>
        <p>
          L'accès à LUNA nécessite la création d'un compte (prénom, email, mot de passe) et est réservé aux
          personnes âgées d'au moins 13 ans. Vous êtes responsable de la confidentialité de vos identifiants et
          de toute activité effectuée depuis votre compte. Notre agent de sécurité BASSIL surveille les
          tentatives de connexion suspectes et peut bloquer temporairement un compte en cas d'activité
          anormale.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Comptes tiers connectés (TikTok et autres)</h2>
        <p>
          ASSISTFLOW AI permet, à votre initiative et avec votre consentement explicite, de connecter des
          comptes de réseaux sociaux tiers (par exemple TikTok) via leurs API officielles, afin d'afficher et
          de gérer certains contenus (comme les commentaires de vos vidéos autorisées) directement depuis
          l'interface LUNA. En connectant un tel compte, vous garantissez que vous êtes autorisé·e à en
          accorder l'accès. ASSISTFLOW AI n'accède qu'aux données que la plateforme tierce et vous-même
          autorisez, et respecte les conditions d'utilisation de ces plateformes. Vous pouvez déconnecter un
          compte tiers à tout moment.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Utilisation acceptable</h2>
        <p>
          Vous vous engagez à utiliser LUNA dans le respect des lois en vigueur et à ne pas détourner le
          service à des fins frauduleuses, illégales ou nuisibles — notamment à ne pas utiliser l'accès à des
          comptes tiers connectés pour harceler, usurper l'identité d'autrui, ou publier du contenu contraire
          aux règles des plateformes concernées.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Propriété intellectuelle</h2>
        <p>
          Le site, la marque ASSISTFLOW AI, l'identité de LUNA et les contenus qui y sont publiés sont la
          propriété de {LEGAL_INFO.editor}. Les contenus que vous créez avec LUNA (notes, tâches) vous
          appartiennent.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Abonnements et tarifs</h2>
        <p>
          Les plans Starter, Pro et Business sont facturés selon les tarifs affichés sur la page{' '}
          <Link to="/tarifs">Tarifs</Link>, en FCFA (avec un équivalent approximatif en euros à titre
          indicatif le cas échéant). Le paiement s'effectue actuellement via Wave (Sénégal et pays couverts) ;
          d'autres moyens de paiement internationaux seront ajoutés prochainement. ASSISTFLOW AI se réserve le
          droit de faire évoluer ces tarifs avec préavis.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Résiliation</h2>
        <p>
          Vous pouvez supprimer votre compte à tout moment depuis les Paramètres ; cette action est
          irréversible et entraîne la suppression de toutes vos données, y compris celles liées à un compte
          tiers connecté. ASSISTFLOW AI se réserve le droit de suspendre un compte en cas de violation de ces
          conditions.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Limitation de responsabilité</h2>
        <p>
          LUNA est une assistante IA : comme toute intelligence artificielle, elle peut occasionnellement se
          tromper, donner une réponse incomplète ou inexacte. LUNA ne remplace pas l'avis d'un professionnel
          (médical, juridique, financier ou autre) — pour toute décision importante, consultez un professionnel
          qualifié. ASSISTFLOW AI ne saurait être tenue responsable des décisions prises sur la seule base des
          réponses de LUNA, ni de l'indisponibilité temporaire d'un service tiers (Anthropic, TikTok, Wave,
          etc.) intégré à la plateforme. Utilisez le service de façon responsable.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Droit applicable</h2>
        <p>Les présentes conditions sont régies par le droit sénégalais.</p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Contact</h2>
        <p>
          Pour toute question relative à ces conditions, contactez-nous à{' '}
          <a href={`mailto:${LEGAL_INFO.email}`}>{LEGAL_INFO.email}</a>.
        </p>
      </GlassCard>

      <p className="legal-copyright">
        © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.editor} — Tous droits réservés.
      </p>
    </div>
  )
}
