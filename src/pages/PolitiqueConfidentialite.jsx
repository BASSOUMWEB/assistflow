import GlassCard from '../components/ui/GlassCard'
import { Link } from 'react-router-dom'
import { useSEO } from '../hooks/useSEO'
import { LEGAL_INFO } from '../config/site'

export default function PolitiqueConfidentialite() {
  useSEO({
    title: 'Politique de confidentialité',
    description:
      "Politique de confidentialité d'ASSISTFLOW AI : quelles données sont collectées par LUNA, avec quels sous-traitants (dont l'API TikTok), et comment elles sont protégées.",
    path: '/confidentialite',
  })

  return (
    <div className="page-container legal-page">
      <section className="page-hero">
        <h1 className="text-3d">Politique de confidentialité</h1>
        <p className="page-hero-subtitle">Dernière mise à jour : 2026</p>
      </section>

      <GlassCard className="page-block">
        <h2>Responsable du traitement</h2>
        <p>
          {LEGAL_INFO.editor}, éditée par {LEGAL_INFO.owner}, a son siège au {LEGAL_INFO.country}. Le service
          est accessible dans le monde entier, avec une attention particulière portée à l'Afrique francophone.
          {LEGAL_INFO.editor} est responsable du traitement des données décrites ci-dessous. Pour toute
          question, contactez-nous à <a href={`mailto:${LEGAL_INFO.email}`}>{LEGAL_INFO.email}</a>.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Données collectées</h2>
        <ul className="legal-list">
          <li>
            <strong>Données de compte :</strong> prénom et adresse email, fournis à l'inscription.
          </li>
          <li>
            <strong>Conversations avec LUNA :</strong> les messages échangés (texte, pièces jointes envoyées,
            transcriptions vocales) sont enregistrés pour afficher votre historique et permettre à LUNA de se
            souvenir du contexte, avec votre accord (mémoire désactivable à tout moment dans les Paramètres).
          </li>
          <li>
            <strong>Voix :</strong> la reconnaissance et la synthèse vocale utilisent les fonctionnalités du
            navigateur de votre appareil ; l'audio n'est jamais stocké par ASSISTFLOW AI, seul le texte
            transcrit l'est, comme un message classique.
          </li>
          <li>
            <strong>Comptes tiers connectés (ex. TikTok) :</strong> si vous choisissez de connecter un compte
            tiers, nous recevons uniquement les informations que vous autorisez explicitement lors de cette
            connexion (voir la section dédiée ci-dessous).
          </li>
          <li>
            <strong>Données techniques :</strong> cookies strictement nécessaires au fonctionnement du site
            (voir notre <Link to="/cookies">politique de cookies</Link>).
          </li>
        </ul>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Finalité du traitement</h2>
        <p>
          Vos données sont utilisées exclusivement pour faire fonctionner votre assistante LUNA
          (authentification, personnalisation, gestion de vos tâches, rendez-vous et opportunités) et pour
          sécuriser votre compte (surveillance par notre agent BASSIL). Elles ne sont ni vendues, ni partagées
          à des fins publicitaires.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Sous-traitants et services tiers</h2>
        <p>Pour fonctionner, ASSISTFLOW AI fait appel aux prestataires suivants, chacun traitant uniquement ce qui est nécessaire à son rôle :</p>
        <ul className="legal-list">
          <li>
            <strong>Supabase</strong> — hébergement de la base de données (comptes, conversations, tâches) et de
            l'authentification.
          </li>
          <li>
            <strong>Anthropic (API Claude)</strong> — génère les réponses de LUNA à partir de vos messages ;
            Anthropic traite ces messages pour produire une réponse mais ne les utilise pas pour ré-entraîner
            ses modèles dans le cadre de notre usage de l'API.
          </li>
          <li>
            <strong>Vercel</strong> — hébergement du site ({LEGAL_INFO.host}).
          </li>
          <li>
            <strong>API TikTok</strong> — uniquement si vous connectez volontairement votre compte TikTok
            depuis la page Commentaires (voir ci-dessous).
          </li>
        </ul>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Connexion à un compte TikTok</h2>
        <p>
          Si vous choisissez de connecter votre compte TikTok, ASSISTFLOW AI utilise l'API officielle TikTok
          (OAuth) pour accéder uniquement aux informations que vous autorisez explicitement au moment de la
          connexion — notamment votre identifiant public, votre nom d'utilisateur, et la liste de vos vidéos —
          afin de vous permettre de consulter et gérer les commentaires de vos vidéos autorisées directement
          depuis l'interface LUNA. Ces données ne sont jamais partagées avec des tiers ni utilisées à des fins
          publicitaires. Vous pouvez révoquer cet accès à tout moment depuis les paramètres de votre compte
          TikTok, ou en supprimant votre compte ASSISTFLOW AI (voir ci-dessous), ce qui efface également les
          données TikTok associées.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Durée de conservation</h2>
        <p>
          Vos données sont conservées tant que votre compte est actif. Vous pouvez à tout moment exporter ou
          supprimer définitivement votre compte et l'ensemble des données associées depuis la page Paramètres
          — la suppression est immédiate et irréversible.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Âge minimum et mineurs</h2>
        <p>
          ASSISTFLOW AI est réservé aux personnes âgées d'au moins 13 ans. Un champ optionnel permet
          d'indiquer une tranche d'âge afin que LUNA adapte son langage et reste prudente avec les
          utilisateurs mineurs (13-17 ans). Nous encourageons les parents à superviser l'utilisation du
          service par leurs enfants.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Vos droits</h2>
        <p>
          Conformément au RGPD (pour les utilisateurs concernés) et à la loi sénégalaise sur la protection des
          données à caractère personnel, vous disposez d'un droit d'accès, de rectification, de suppression et
          de portabilité de vos données. Vous pouvez exercer ces droits à tout moment depuis les Paramètres de
          votre compte, ou en nous contactant à <a href={`mailto:${LEGAL_INFO.email}`}>{LEGAL_INFO.email}</a>.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Sécurité</h2>
        <p>
          Vos données sont protégées par chiffrement en transit et au repos, avec un contrôle d'accès strict
          (chaque utilisateur ne peut accéder qu'à ses propres données), et surveillées par notre agent de
          sécurité BASSIL, en service 24/7.
        </p>
      </GlassCard>

      <p className="legal-copyright">
        © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.editor} — Tous droits réservés.
      </p>
    </div>
  )
}
