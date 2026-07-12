export const SERVICE_MODES = [
  {
    id: 'amie',
    icon: '💜',
    title: 'Amie personnelle',
    description:
      "LUNA devient votre confidente au quotidien : elle organise votre vie, vous rappelle l'essentiel et vous accompagne avec bienveillance, à toute heure.",
  },
  {
    id: 'business',
    icon: '🏢',
    title: 'Assistant business',
    description:
      "LUNA gère vos emails, vos rendez-vous, vos réseaux sociaux et détecte vos opportunités pour que vous puissiez vous concentrer sur l'essentiel.",
  },
]

// Grille tarifaire OFFICIELLE — ne JAMAIS modifier ces prix, offres ou moyens de paiement sans
// ordre explicite de Hawa (voir CLAUDE.md). priceValueXOF sert uniquement au JSON-LD (schema.org).
export const PRICING_PLANS = {
  fr: [
    {
      id: 'starter',
      name: 'Starter',
      price: 'GRATUIT',
      period: '',
      priceValueXOF: 0,
      tagline: 'Pour découvrir LUNA',
      features: ['10 conversations par jour avec LUNA', 'Salutation personnalisée', 'Accès au tableau de bord'],
      cta: 'COMMENCER GRATUITEMENT',
      highlighted: false,
    },
    {
      id: 'pro',
      name: 'Pro',
      price: '5 000 FCFA',
      period: '/ mois',
      priceValueXOF: 5000,
      tagline: 'Pour les professionnels',
      badge: 'POPULAIRE',
      features: [
        'Conversations illimitées',
        'Mémoire complète de LUNA',
        'Recherche internet en temps réel',
        'Lecture de documents et images',
        'Support prioritaire',
      ],
      cta: 'PASSER EN PRO',
      highlighted: true,
    },
    {
      id: 'business',
      name: 'Business',
      price: '15 000 FCFA',
      period: '/ mois',
      priceValueXOF: 15000,
      tagline: 'Pour les équipes',
      features: [
        'Tout le plan Pro',
        "Jusqu'à 5 utilisateurs",
        'LUNA VISION en accès anticipé',
        'Accompagnement dédié',
      ],
      cta: 'CHOISIR BUSINESS',
      highlighted: false,
    },
  ],
  en: [
    {
      id: 'starter',
      name: 'Starter',
      price: 'Free',
      period: '',
      priceValueXOF: 0,
      tagline: 'Discover LUNA',
      features: ['10 conversations per day with LUNA', 'Personalized greeting', 'Dashboard access'],
      cta: 'START FOR FREE',
      highlighted: false,
    },
    {
      id: 'pro',
      name: 'Pro',
      price: '$9',
      period: 'per month',
      priceValueXOF: 5000,
      tagline: 'For professionals',
      badge: 'POPULAR',
      features: [
        'Unlimited conversations',
        "LUNA's full memory",
        'Real-time internet search',
        'Document and image reading',
        'Priority support',
      ],
      cta: 'GO PRO',
      highlighted: true,
    },
    {
      id: 'business',
      name: 'Business',
      price: '$25',
      period: 'per month',
      priceValueXOF: 15000,
      tagline: 'For teams',
      features: ['Everything in Pro', 'Up to 5 users', 'Early access to LUNA VISION', 'Dedicated support'],
      cta: 'CHOOSE BUSINESS',
      highlighted: false,
    },
  ],
}
