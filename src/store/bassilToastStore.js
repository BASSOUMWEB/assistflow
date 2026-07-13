import { create } from 'zustand'

// Notifications visuelles de BASSIL (façon appli de sécurité) : connexion vérifiée, compte
// protégé après échecs répétés, inscription sécurisée, problème technique en cours. Store
// global (comme authStore) car déclenché depuis plusieurs pages différentes (Login, Signup,
// Luna) mais affiché par un seul composant monté une fois dans main.jsx.
export const useBassilToastStore = create((set) => ({
  toast: null, // { message, severity: 'info' | 'alert' }

  showBassilToast: (message, severity = 'info') => {
    set({ toast: { message, severity, id: Date.now() } })
  },

  hideBassilToast: () => {
    set({ toast: null })
  },
}))
