export const SITE_URL = 'https://assistflow-ai.com'
export const SITE_NAME = 'ASSISTFLOW AI'
export const DEFAULT_TITLE = 'ASSISTFLOW AI — LUNA, votre assistante intelligente'
export const DEFAULT_DESCRIPTION =
  "LUNA est l'assistante IA d'ASSISTFLOW AI : assistant virtuel personnel ou business qui gère vos emails, rendez-vous, commentaires et opportunités avec une intelligence artificielle vocale en français."
export const DEFAULT_IMAGE = `${SITE_URL}/luna.png`
export const DEFAULT_KEYWORDS = [
  'assistante IA',
  'LUNA',
  'ASSISTFLOW',
  'intelligence artificielle',
  'assistant virtuel',
]

export const ROUTES = [
  { path: '/', changefreq: 'weekly', priority: 1.0 },
  { path: '/qui-sommes-nous', changefreq: 'monthly', priority: 0.7 },
  { path: '/nos-services', changefreq: 'monthly', priority: 0.9 },
  { path: '/tarifs', changefreq: 'monthly', priority: 0.9 },
  { path: '/prestations', changefreq: 'monthly', priority: 0.8 },
  { path: '/vision', changefreq: 'monthly', priority: 0.6 },
  { path: '/blog', changefreq: 'weekly', priority: 0.8 },
  { path: '/avis', changefreq: 'weekly', priority: 0.6 },
  { path: '/contact', changefreq: 'yearly', priority: 0.5 },
  { path: '/connexion', changefreq: 'yearly', priority: 0.3 },
  { path: '/inscription', changefreq: 'yearly', priority: 0.3 },
  { path: '/mentions-legales', changefreq: 'yearly', priority: 0.2 },
  { path: '/confidentialite', changefreq: 'yearly', priority: 0.2 },
  { path: '/conditions', changefreq: 'yearly', priority: 0.2 },
  { path: '/conditions-vente', changefreq: 'yearly', priority: 0.2 },
  { path: '/remboursement', changefreq: 'yearly', priority: 0.2 },
  { path: '/cookies', changefreq: 'yearly', priority: 0.2 },
]

export const LEGAL_INFO = {
  editor: 'ASSISTFLOW AI',
  owner: 'Hawa Bassoum',
  country: 'Sénégal',
  email: 'aiassistflow@gmail.com',
  host: 'Vercel Inc. — San Francisco, USA',
  copyrightYear: 2026,
}

// METTRE LE NUMÉRO ICI — format international SANS "+" ni espaces ni tirets (ex: '221771234567'
// pour un numéro sénégalais). Tant que c'est null, le bouton WhatsApp renvoie vers /contact
// (email) au lieu d'ouvrir WhatsApp, plutôt que de pointer vers un faux numéro.
export const WHATSAPP_NUMBER = null
export const WHATSAPP_DEFAULT_MESSAGE = "Bonjour, j'ai besoin d'aide avec LUNA"

// Lien fixe du bot Telegram de LUNA (pas de numéro à configurer, déjà l'adresse publique du bot).
export const TELEGRAM_BOT_URL = 'https://t.me/LunaAssistflow_bot'
export const ADMIN_EMAILS = ['aiassistflow@gmail.com', 'bassoumhawa144@gmail.com']
