import { Component } from 'react'

// Filet de sécurité global : sans ça, la moindre erreur de rendu (n'importe où dans l'arbre)
// démonte TOUTE l'application React — c'était la cause structurelle de "l'écran noir" (React
// ne laisse rien affiché quand une erreur non rattrapée survient pendant le rendu). Avec ce
// composant, l'erreur est capturée, loguée en entier dans la console (pour pouvoir en
// diagnostiquer la cause précise), et un message de récupération s'affiche à la place — jamais
// une page vide.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] erreur de rendu attrapée :', error, info?.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100svh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '1rem',
            padding: '2rem',
            textAlign: 'center',
            color: '#f2f2fa',
            background: '#05061a',
          }}
        >
          <p style={{ fontSize: '1.1rem' }}>🌙 Un problème est survenu. LUNA revient dans un instant.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              padding: '0.7rem 1.6rem',
              borderRadius: '999px',
              border: '1px solid rgba(123,47,190,0.6)',
              background: 'rgba(123,47,190,0.25)',
              color: '#f2f2fa',
              cursor: 'pointer',
            }}
          >
            Recharger la page
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
