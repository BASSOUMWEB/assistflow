// Navigation principale de l'application (barre latérale) — UNE seule liste, lue par AppSidebar.
//
// status :
//   'live'  → la page existe et fonctionne (données réelles).
//   'chat'  → la capacité existe déjà dans la discussion avec LUNA ; la page explique comment l'utiliser.
//   'soon'  → pas encore construit : la page le dit honnêtement et propose la liste d'attente
//             (aucune fonctionnalité fictive, aucune donnée d'exemple).
export const NAV_GROUPS = [
  {
    id: 'main',
    label: { fr: 'Principal', en: 'Main' },
    items: [
      { id: 'home', to: '/dashboard', end: true, icon: 'home', status: 'live', label: { fr: 'Accueil', en: 'Home' } },
      { id: 'chat', to: '/luna', end: true, icon: 'chat', status: 'live', label: { fr: 'Discussion', en: 'Chat' } },
      { id: 'projects', to: '/dashboard/projets', icon: 'folder', status: 'live', label: { fr: 'Projets', en: 'Projects' } },
      { id: 'tasks', to: '/dashboard/taches', icon: 'tasks', status: 'live', label: { fr: 'Tâches', en: 'Tasks' } },
      { id: 'calendar', to: '/dashboard/rendez-vous', icon: 'calendar', status: 'live', label: { fr: 'Calendrier', en: 'Calendar' } },
      { id: 'emails', to: '/dashboard/emails', icon: 'mail', status: 'soon', label: { fr: 'E-mails', en: 'Emails' } },
      { id: 'social', to: '/dashboard/commentaires', icon: 'share', status: 'live', label: { fr: 'Réseaux sociaux', en: 'Social media' } },
    ],
  },
  {
    id: 'tools',
    label: { fr: 'Outils IA', en: 'AI tools' },
    items: [
      { id: 'documents', to: '/dashboard/bientot/documents', icon: 'file', status: 'soon', label: { fr: 'Documents', en: 'Documents' } },
      { id: 'web', to: '/dashboard/bientot/recherche-web', icon: 'search', status: 'chat', label: { fr: 'Recherche Web', en: 'Web search' } },
      { id: 'skills', to: '/dashboard/bientot/expertises', icon: 'spark', status: 'chat', label: { fr: 'Expertises IA', en: 'AI skills' } },
      { id: 'create', to: '/dashboard/bientot/creation', icon: 'wand', status: 'soon', label: { fr: 'Création', en: 'Create' } },
      { id: 'analyze', to: '/dashboard/bientot/analyse', icon: 'chart', status: 'soon', label: { fr: 'Analyse', en: 'Analysis' } },
      { id: 'shopping', to: '/dashboard/bientot/shopping', icon: 'cart', status: 'soon', label: { fr: 'Shopping', en: 'Shopping' } },
      { id: 'smarthome', to: '/dashboard/bientot/maison-connectee', icon: 'smarthome', status: 'soon', label: { fr: 'Maison connectée', en: 'Smart home' } },
    ],
  },
  {
    id: 'account',
    label: { fr: 'Sécurité et compte', en: 'Security and account' },
    items: [
      { id: 'bassil', to: '/dashboard/securite', icon: 'shield', status: 'live', label: { fr: 'Sécurité BASSIL', en: 'BASSIL security' } },
      { id: 'settings', to: '/dashboard/parametres', icon: 'settings', status: 'live', label: { fr: 'Paramètres', en: 'Settings' } },
    ],
  },
]

// Pages existantes qui ne font pas partie des 16 sections demandées mais qui fonctionnent : conservées.
export const EXTRA_ITEMS = [
  { id: 'notes', to: '/dashboard/notes', icon: 'note', status: 'live', label: { fr: 'Notes', en: 'Notes' } },
  { id: 'opportunities', to: '/dashboard/opportunites', icon: 'briefcase', status: 'live', label: { fr: 'Opportunités', en: 'Opportunities' } },
]

/** Contenu des pages « Bientôt » / « Dans la discussion » : une seule page générique, pilotée par ce tableau. */
export const SOON_PAGES = {
  documents: {
    icon: 'file',
    status: 'soon',
    title: { fr: 'Documents', en: 'Documents' },
    text: {
      fr: "Un espace pour retrouver, lire et résumer vos fichiers avec LUNA. Pour l'instant, tu peux déjà joindre une image ou un PDF dans la discussion et lui demander de le lire.",
      en: 'A space to find, read and summarise your files with LUNA. For now you can already attach an image or a PDF in the chat and ask her to read it.',
    },
  },
  'recherche-web': {
    icon: 'search',
    status: 'chat',
    title: { fr: 'Recherche Web', en: 'Web search' },
    text: {
      fr: 'LUNA sait déjà chercher sur internet : demande-le simplement dans la discussion (« cherche… », « quelles sont les actualités sur… »). Le nombre de recherches dépend de ton plan.',
      en: 'LUNA can already search the internet: just ask in the chat ("search for…", "what is the latest on…"). The number of searches depends on your plan.',
    },
  },
  expertises: {
    icon: 'spark',
    status: 'chat',
    title: { fr: 'Expertises IA', en: 'AI skills' },
    text: {
      fr: "Ce que LUNA sait déjà faire pour toi dans la discussion. D'autres expertises (rédaction guidée, analyse, calculs fiables) arriveront progressivement.",
      en: 'What LUNA can already do for you in the chat. More skills (guided writing, analysis, reliable calculations) will arrive progressively.',
    },
  },
  creation: {
    icon: 'wand',
    status: 'soon',
    title: { fr: 'Création', en: 'Create' },
    text: {
      fr: 'Un atelier pour créer des textes, des publications et des visuels avec LUNA. En préparation.',
      en: 'A studio to create texts, posts and visuals with LUNA. In preparation.',
    },
  },
  analyse: {
    icon: 'chart',
    status: 'soon',
    title: { fr: 'Analyse', en: 'Analysis' },
    text: {
      fr: 'Des tableaux et des synthèses pour comprendre ton activité (ventes, marges, tendances). En préparation.',
      en: 'Dashboards and summaries to understand your business (sales, margins, trends). In preparation.',
    },
  },
  shopping: {
    icon: 'cart',
    status: 'soon',
    title: { fr: 'Shopping', en: 'Shopping' },
    text: {
      fr: 'Comparer des produits et suivre des achats avec LUNA. En préparation.',
      en: 'Compare products and track purchases with LUNA. In preparation.',
    },
  },
  'maison-connectee': {
    icon: 'smarthome',
    status: 'soon',
    title: { fr: 'Maison connectée', en: 'Smart home' },
    text: {
      fr: "Piloter tes appareils connectés avec LUNA. Cette connexion n'existe pas encore ; elle est en préparation.",
      en: 'Control your connected devices with LUNA. This connection does not exist yet; it is in preparation.',
    },
  },
}

/** Compétences que LUNA a RÉELLEMENT dans la discussion (ses outils côté serveur). */
export const REAL_SKILLS = [
  { id: 'web', icon: 'search', label: { fr: 'Recherche sur internet', en: 'Web search' } },
  { id: 'memory', icon: 'spark', label: { fr: 'Mémoire personnelle', en: 'Personal memory' } },
  { id: 'tasks', icon: 'tasks', label: { fr: 'Tâches et rappels', en: 'Tasks and reminders' }, to: '/dashboard/taches' },
  { id: 'appointments', icon: 'calendar', label: { fr: 'Rendez-vous', en: 'Appointments' }, to: '/dashboard/rendez-vous' },
  { id: 'contacts', icon: 'share', label: { fr: 'Contacts', en: 'Contacts' } },
  { id: 'opportunities', icon: 'briefcase', label: { fr: "Détection d'opportunités", en: 'Opportunity detection' }, to: '/dashboard/opportunites' },
]
