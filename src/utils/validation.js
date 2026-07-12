const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(email) {
  if (!email.trim()) return 'Email requis.'
  if (!EMAIL_REGEX.test(email.trim())) return 'Format email invalide.'
  return null
}

export function validatePassword(password) {
  if (!password) return 'Mot de passe requis.'
  if (password.length < 8) return 'Le mot de passe doit contenir au moins 8 caractères.'
  return null
}

const AUTH_ERROR_TRANSLATIONS = [
  { match: /user already registered|already been registered/i, message: 'Cet email est déjà utilisé.' },
  { match: /invalid login credentials/i, message: 'Email ou mot de passe incorrect.' },
  { match: /email not confirmed/i, message: "Cet email n'a pas encore été confirmé. Vérifiez votre boîte mail." },
  { match: /password should be at least/i, message: 'Le mot de passe doit contenir au moins 8 caractères.' },
  { match: /unable to validate email address|invalid email/i, message: 'Format email invalide.' },
  { match: /rate limit/i, message: 'Trop de tentatives, veuillez patienter avant de réessayer.' },
  { match: /network|fetch failed/i, message: 'Connexion impossible. Vérifiez votre connexion internet.' },
]

export function translateAuthError(message) {
  if (!message) return 'Une erreur est survenue, veuillez réessayer.'
  const found = AUTH_ERROR_TRANSLATIONS.find((entry) => entry.match.test(message))
  return found ? found.message : 'Une erreur est survenue, veuillez réessayer.'
}
