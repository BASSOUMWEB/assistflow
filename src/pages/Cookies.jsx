import GlassCard from '../components/ui/GlassCard'
import { useSEO } from '../hooks/useSEO'
import { LEGAL_INFO } from '../config/site'

export default function Cookies() {
  useSEO({
    title: 'Politique de cookies',
    description: 'Comment ASSISTFLOW AI utilise les cookies sur son site et dans le tableau de bord LUNA.',
    path: '/cookies',
  })

  return (
    <div className="page-container legal-page">
      <section className="page-hero">
        <h1 className="text-3d">Politique de cookies</h1>
      </section>

      <GlassCard className="page-block">
        <h2>Qu'est-ce qu'un cookie ?</h2>
        <p>
          Un cookie est un petit fichier stocké sur votre appareil qui permet de conserver certaines
          informations d'une visite à l'autre.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Les cookies que nous utilisons</h2>
        <p>
          ASSISTFLOW AI n'utilise aucun cookie publicitaire ni traceur tiers. Seuls des cookies
          strictement nécessaires au fonctionnement du service sont déposés, notamment le cookie de
          session sécurisé géré par Supabase qui vous maintient connecté à votre compte et à votre
          assistante LUNA.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Gestion des cookies</h2>
        <p>
          Vous pouvez configurer votre navigateur pour refuser les cookies. Sans le cookie de session, la
          connexion à votre compte et au tableau de bord ne pourra toutefois pas fonctionner.
        </p>
      </GlassCard>

      <GlassCard className="page-block">
        <h2>Contact</h2>
        <p>Pour toute question sur les cookies, écrivez-nous à {LEGAL_INFO.email}.</p>
      </GlassCard>

      <p className="legal-copyright">
        © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.editor} — Tous droits réservés.
      </p>
    </div>
  )
}
