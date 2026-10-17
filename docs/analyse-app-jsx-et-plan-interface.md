# Analyse de `App.jsx` et plan de refonte de l'interface blanche

Lecture seule : **aucune modification de `App.jsx`**, ni d'aucun fichier d'interface, n'a été faite pour écrire ce document.
Date : 2026-10-17. Branche : `refonte-luna` (restauration : `git checkout pre-refonte`).

## 1. Ce que fait `App.jsx` aujourd'hui (533 lignes)

`App.jsx` est la **page d'accueil publique** (route `/`). C'est un seul composant qui mélange 6 responsabilités.

| # | Responsabilité | Lignes | Détail réel |
|---|---|---|---|
| 1 | **Scène 3D plein écran** (Three.js) | 33-157 | Lune (sphère), atmosphère, anneau, 500 particules, 6 000 coordonnées d'étoiles, 3 lumières, fond `#000008`. Animation de « voyage » : la caméra avance de z=80 à z=0, puis affiche le contenu. Nettoyage propre au démontage (`cancelAnimationFrame`, `dispose`, retrait du canvas). |
| 2 | **Salutation vocale automatique** | 117-137 | ~2,3 s après l'arrivée de la caméra : bandeau « ✦ LUNA parle… ✦ », puis lecture à voix haute de « {Bonjour/Bon après-midi/Bonsoir}, je suis LUNA… » (voix féminine via `pickLunaVoice`, débit 0,85). Ne tourne qu'une fois. |
| 3 | **Navigation** | 176-196 | Logo, ancres `#qui-sommes-nous`, `#a-propos`, `#tarifs`, `#contact`, bascule **FR / EN** (`setLang`). |
| 4 | **Héros** | 198-225 | Photo `luna.png` (anneau lumineux, état « parle »), égaliseur 4 barres, salutation, titre LUNA, accroche, trois boutons (« Parler à LUNA » → `/luna` ou `/connexion` selon la session, « Connexion », « Inscription »). |
| 5 | **Sections de contenu** | 227-432 | 6 cartes fonctionnalités ; 3 cartes de tarifs (Starter / Pro / Business) construites depuis `t("home_plan_…")` ; « Qui sommes-nous » ; « À propos » (mission, vision, valeurs) ; contact (`mailto:` de `LEGAL_INFO.email`). |
| 6 | **Pied de page** + styles | 434-533 | Logo BASSIL, promesse, copyright ; composant `GlobalStyles` : `<style>` de ~70 lignes (`.btn-primary`, `.btn-secondary`, `.nav-link`, `.lang-switch`, `.btn-contact`, `.feature-card`, `.pricing-card-featured`…). |

### Dépendances
`three`, `LanguageContext` (`lang`, `setLang`, `t`), `authStore` (session), `config/site` (`LEGAL_INFO`), `utils/voiceGender`. Classes CSS externes déjà dans `App.css` : `.luna-hero-avatar`, `.luna-eq` (+ `.is-speaking`).

### À préserver absolument (fonctions opérationnelles)
1. **LUNA présente sur l'accueil** : photo, salutation vocale et bandeau « LUNA parle » (règle produit : elle ne disparaît jamais de l'accueil).
2. Voix **jamais masculine** (`pickLunaVoice`).
3. Les trois boutons et leur logique de session (`/luna` vs `/connexion`).
4. Les ancres et le défilement fluide.
5. **Les tarifs, tels qu'ils sont** : Starter gratuit / Pro 5 000 FCFA / Business 15 000 FCFA. Je n'en modifie ni le montant, ni les avantages, ni la mise en forme du prix.
6. La bascule FR/EN (accord déjà donné : elle reste limitée à FR/EN).
7. L'accueil n'a **pas** de barre latérale ni de pied de page partagés (il garde son propre en-tête et pied).
8. Nettoyage de la scène 3D (pas de fuite mémoire).

### Observations et risques
- **Tout est en styles « en ligne » avec des couleurs en dur** (~30 violets). C'est la seule partie du site qui ne lit pas les variables CSS ; le reste de l'application (`App.css`, 3 734 lignes) ne contient plus **aucune** couleur en dur (vérifié : 0 valeur hexadécimale, 397 usages de `var(--…)`). Changer la palette = changer des variables, sauf pour `App.jsx`.
- Aujourd'hui, mes règles CSS `!important` (fin de `index.css`) **neutralisent** ces couleurs en dur : c'est fragile, et il faudra les supprimer à la fin.
- **La lune WebGL est violette dans le JavaScript** (`0x9B59B6`, `0x7B2FBE`, `0xB39DDB`) : aucune règle CSS ne peut la repeindre proprement (je la grise avec `filter: grayscale(1)`).
- **Deux sources pour les tarifs** : l'accueil lit `translations.js` (`home_plan_*`), les pages Tarifs / Services / Paramètres lisent `data/services.js` (`PRICING_PLANS`). Aucun test ne vérifie qu'elles concordent aujourd'hui. À contrôler (en lecture seule) avant de toucher quoi que ce soit, et à unifier **seulement si Hawa le valide** (règle : les tarifs ne se modifient pas sans elle).
- **La salutation vocale démarre toute seule** : sur iPhone, la synthèse vocale est souvent bloquée tant qu'il n'y a pas eu de geste de l'utilisateur ; l'accueil n'a pas le bouton « Activer la voix » de la page `/luna`. À vérifier sur appareil réel.
- **Le canvas 3D plein écran tourne en continu** (étoiles, particules) même quand l'onglet est caché ou l'appareil est lent : pas de pause ni de repli. Poids : le bundle JavaScript complet fait environ 1,27 Mo avant compression (mesuré au build) ; la part de `three` n'a pas été mesurée.
- L'émoji **💜** sert d'icône de la première fonctionnalité.
- Aucun test automatisé de l'accueil.

## 2. Direction visuelle proposée (à valider)

**Défaut : mode blanc.** Mode sombre en option (Paramètres), mémorisé sur l'appareil.

| Jeton | Mode blanc (défaut) | Mode sombre (option) |
|---|---|---|
| `--bg` | `#FFFFFF` | `#0A0A0A` |
| `--surface` (cartes) | `#F6F8FB` | `#161616` |
| `--border` | `#E3E8EF` | `#2A2A2A` |
| `--text` | `#0B1220` | `#FFFFFF` |
| `--text-muted` | `#5B6577` | `#A8B0BF` |
| `--accent` (bleu électrique) | `#1F4FFF` | `#4D7BFF` |
| `--accent-2` (cyan) | `#00C2E0` | `#22D3EE` |
| `--accent-contrast` (texte sur bouton) | `#FFFFFF` | `#0A0A0A` |
| `--danger` / `--success` | `#C62828` / `#1B7F3B` | `#FF6B6B` / `#4ADE80` |

Règles d'accessibilité (à **mesurer** avec un outil avant validation, ce sont mes estimations) :
- Le blanc sur `#1F4FFF` donne environ 5,8:1, suffisant pour du texte courant.
- Le cyan `#00C2E0` sur blanc est trop clair pour du texte (environ 2,1:1) : **il ne sert qu'aux éléments décoratifs** (dégradés, halos, anneaux, focus). Un bouton cyan porte un texte foncé.
- Aucun violet ni rose. Les dégradés vont du bleu au cyan.
- Typographie : pile système moderne (aucune dépendance, aucun blocage par la CSP du site, qui interdit Google Fonts). Une police hébergée en local pourra venir plus tard, avec ton accord pour la dépendance.
- Mouvement réduit respecté (`prefers-reduced-motion`).

**La lune (signature)** : en mode blanc, une lune grise-argentée, ombrée, avec anneau bleu/cyan très discret, sur fond blanc cassé ; en mode sombre, la lune blanche sur noir. Option plus sobre à valider : hero sans canvas (image + dégradé) sur mobile ou appareil lent.

## 3. Architecture cible de l'accueil (composants réutilisables)

```
src/pages/Home.jsx            ← composition (remplacera le contenu de App.jsx)
src/components/home/
  MoonScene.jsx               ← scène Three.js + callback onArrived (≈ lignes 33-157)
  useGreetingSpeech.js        ← salutation vocale (≈ lignes 117-137)
  HomeHeader.jsx              ← logo, ancres, FR/EN
  Hero.jsx                    ← photo LUNA, titre, 3 boutons, état « parle »
  FeatureGrid.jsx             ← cartes fonctionnalités
  PricingCards.jsx            ← 3 cartes tarifs (données inchangées)
  InfoSection.jsx             ← « Qui sommes-nous » / « À propos » / contact
  HomeFooter.jsx              ← BASSIL + mentions
src/components/ui/            ← réutilisés ailleurs : Button, Card, SectionTitle
src/styles/tokens.css         ← jetons (couleurs, rayons, ombres, espacements, thèmes)
```

`App.jsx` resterait le point d'entrée de la route `/` et se réduirait à `export { default } from './pages/Home.jsx'` — ou, si tu préfères, le fichier garde son nom et son export. Les composants `Button`, `Card`, `SectionTitle` sont aussi utilisés par `/luna`, les paramètres et les pages publiques : on arrête de redéfinir les mêmes cartes et boutons à chaque page.

## 4. Plan par étapes (petites étapes, tests à chaque fois)

| Étape | Contenu | Réussite | Risque |
|---|---|---|---|
| **C0** | Copie de sécurité `App.jsx.backup` ; relevé des tarifs affichés par l'accueil et par `Tarifs.jsx` (comparaison en lecture seule, test automatique) | Test de concordance des prix passe, ou écart signalé | Nul |
| **C1** | **Jetons** : `tokens.css` + mode blanc par défaut + mode sombre via `data-theme`, réglage dans Paramètres (interrupteur existant « Sombre / Clair (bientôt) » rendu actif), enregistré sur l'appareil. Aucune page déplacée. | Build OK ; toutes les pages lisibles dans les 2 modes ; contraste mesuré | Moyen (le site entier change d'apparence) |
| **C2** | **Extraction sans changement visuel** de l'accueil en composants (`MoonScene`, `Hero`, `PricingCards`…), couleurs encore violettes | Capture avant/après identique ; build OK ; textes et tarifs identiques (test) | Moyen |
| **C3** | **Restylage de l'accueil** avec les jetons ; suppression des règles `!important` de `index.css` devenues inutiles ; lune bleu/cyan | Plus aucune couleur en dur dans les composants d'accueil | Faible |
| **C4** | Composants communs (`Button`, `Card`, `SectionTitle`), puis `/connexion`, `/inscription` | Mêmes fonctions, nouvel habillage | Faible |
| **C5** | `/luna` et l'écran d'appel : conversation d'abord, modes *conversation / travail / apprentissage / création / projets* | Chat, voix, mémoire, projets inchangés | Moyen |
| **C6** | Navigation de l'application (menu latéral réorganisé selon les usages) et tableau de bord | Aucun lien mort | Moyen |
| **C7** | Responsive (iPhone, Android, tablette, PC), accessibilité (clavier, lecteur d'écran), performances (pause du canvas onglet caché, repli sans 3D) | Mesures réelles, pas d'estimations | Moyen |
| **C8** | Pages publiques restantes, `manifest.json` (`theme_color`, fond), cœur 💜 | Plus aucune couleur violette dans le dépôt | Faible |

Chaque étape : une branche courte, tests (`node --test tests/*.test.mjs`), `npm run build`, vérification visuelle par toi sur `localhost:5173`, puis compte rendu avant la suivante. Aucune étape ne déploie sur Vercel.

**Je ne peux pas, dans cet environnement, ouvrir un vrai navigateur.** Les vérifications visuelles (rendu, contraste réel, mobile) sont donc les tiennes ; je fournis les listes de points à contrôler et des tests automatisés pour tout ce qui est mesurable (textes, prix, absence de couleurs en dur, build).

## 5. Décisions qu'il me faut

1. Valides-tu la palette et les jetons ci-dessus (bleu `#1F4FFF`, cyan `#00C2E0`) ?
2. `App.jsx` : je le réduis à une coquille qui exporte `Home` (recommandé), ou tu préfères qu'il garde le nom et le contenu réorganisé ?
3. Lune 3D : on la garde en version bleu/cyan (au prix d'un canvas plein écran), ou on la remplace sur mobile par une image statique ?
4. Le mode sombre se mémorise sur l'appareil seulement (aucune migration), ou aussi sur le compte (cela demanderait une migration — soumise à ton accord) ?
5. Les tarifs : j'ajoute seulement un **test de concordance** entre l'accueil et `data/services.js`. Si un écart apparaît, je te le montre sans rien corriger.
