import { Link } from 'react-router-dom'

// Lien de retour discret vers LUNA (le centre de l'expérience), utilisé en tête des pages
// "Outils" du menu latéral (Emails, Commentaires, Rendez-vous, Tâches, Notes, Opportunités) —
// le menu lui-même reste toujours visible pour changer de section sans repasser par ici.
export default function BackToLuna() {
  return (
    <Link to="/dashboard" className="dashboard-back-link">
      ← Retour
    </Link>
  )
}
