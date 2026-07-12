import { Link } from 'react-router-dom'
import { useSEO } from '../hooks/useSEO'

export default function NotFound() {
  useSEO({
    title: 'Page introuvable',
    description: "Cette page n'existe pas sur ASSISTFLOW AI.",
    path: '/404',
  })

  return (
    <div className="not-found-page">
      <div className="not-found-stars" />
      <div className="not-found-content">
        <p className="not-found-code">404</p>
        <h1 className="text-3d">Vous êtes perdu dans l'espace</h1>
        <p className="not-found-subtitle">Cette page a dérivé loin de l'orbite d'ASSISTFLOW AI.</p>
        <Link to="/" className="magnetic-button btn-primary">
          <span>RETOUR À L'ACCUEIL</span>
        </Link>
      </div>
    </div>
  )
}
