# Audit technique — refonte de LUNA (Phases A et B, lecture seule)

Date : 2026-10-17. **Aucun fichier de code n'a été modifié pour produire cet audit.** Tout ce qui est écrit ici a été
lu dans le dépôt ; ce que je n'ai pas pu vérifier est marqué « à vérifier ».

## 1. Technologies identifiées

| Couche | Constat |
|---|---|
| Front | React 19, Vite 8, React Router 7, zustand 5, framer-motion 12. JavaScript (pas de TypeScript côté front). ~9 100 lignes dans `src/`. |
| 3D | `three` 0.185 déclaré. `@react-three/fiber` 9.6 et `drei` 10.7 sont dans `node_modules` et `package-lock.json` mais **pas dans `package.json`**. `three` n'est utilisé que par la lune de `App.jsx`. Le dossier `src/components/three/` est vide. |
| Back | Supabase : PostgreSQL + Auth + 16 Edge Functions (Deno/TypeScript, ~5 000 lignes). |
| IA | **Anthropic uniquement** (`luna-chat/providers/anthropic.ts`, modèle `claude-sonnet-5`). `router.ts`, `openai.ts` (30 l.) et `gemini.ts` (36 l.) existent mais **ne sont importés nulle part** (désactivés volontairement). |
| Voix | Web Speech API (synthèse + reconnaissance) ; ElevenLabs préparé (`luna-voice`, `USE_ELEVENLABS = false`). |
| Déploiement | `vercel.json` (en-têtes de sécurité + CSP) et dossier `.vercel/` présent (projet lié). **Aucun remote Git** : le site en ligne ne suit pas forcément ce code (à vérifier). |
| Mobile / bureau | PWA minimale (`manifest.json`). `sw.js` est un « kill switch » (aucun mode hors-ligne). Ni Capacitor, ni Electron, ni Tauri. |
| Tests | Seulement ceux écrits hier : `tests/calculate.test.mjs` (55) et `tests/translations-es.test.mjs` (5). **Aucun test** des pages, des Edge Functions, de l'authentification. `oxlint` est configuré. |

## 2. Carte du projet

- **Points d'entrée** : `src/main.jsx` (routes, y compris `/diagnostic-voix`), `src/App.jsx` (page d'accueil, 533 lignes, **verrouillée**).
- **Pages publiques** : accueil, qui sommes-nous, services, tarifs, prestations, blog, avis, vision, contact, mentions légales, confidentialité, CGU / CGV, cookies, réservation publique `/r/:slug`.
- **Auth** : connexion, inscription, mot de passe oublié / réinitialisation, retours OAuth TikTok et Instagram.
- **Application** (`AppLayout`) : `/luna` (chat + appel plein écran), `/dashboard/*` (emails, commentaires, rendez-vous, tâches, notes, opportunités, paramètres), `/admin`.
- **Composants** : `layout/` (7), `ui/` (17 dont BASSIL et l'écran d'appel).
- **Hooks / store** : `useLunaVoice`, `useWakeWord`, `useSupabaseTable`, `useSEO` ; `authStore`, `bassilToastStore`.
- **Edge Functions** : `luna-chat` (1 073 lignes, le cœur), `bassil-chat`, `bassil-daily-report`, `luna-voice`, `delete-account`, `public-booking-chat`, `telegram-bot`, TikTok (×4), Instagram (×4), `_shared/` (persona, calcul).
- **Base** : 40 migrations, 38 tables créées, 53 instructions « row level security ».

## 3. Fonctions existantes et état réel

| Fonction | État |
|---|---|
| Chat LUNA en streaming, outils (recherche web, mémoire, tâches, rappels, contacts, préférences, rendez-vous, opportunités) | Opérationnel dans le code. **Déploiement réel non vérifié.** |
| Mémoire (`luna_memory`, 4 catégories), préférences, projets, historique de chats, tâches, rappels | Tables avec RLS « utilisateur propriétaire » (vu pour `luna_memory`). Interface de gestion : à vérifier dans `Parametres.jsx`. |
| Limites par plan (messages / recherches / tâches), `usage_daily` | En place. Aucun suivi de **tokens ni de coût**. |
| BASSIL : verrouillage de connexion (3 échecs / 15 min), `security_events`, `system_alerts`, rapport quotidien, chatbot-guide | En place. **Pas** de permissions par outil, ni de journal des actions de LUNA. |
| Apprentissage global `luna_lessons` + validation `/admin` | En place. |
| TikTok / Instagram / Telegram / réservation publique / Google | Code présent ; **configuration et déploiement non vérifiés**. |
| Voix : synthèse navigateur, micro manuel, écran d'appel plein écran | Fonctionnel dans le code ; **mode mains libres désactivé** (instable sur mobile). |
| Multilingue | FR / EN en production ; registre de langues, diagnostic voix, calcul, espagnol en brouillon (rien branché). |

## 4. Phase B — sauvegarde et secrets

### Secrets — **bon état**
- `.env`, `.env.local`, `supabase/.temp/` et `.vercel` sont dans `.gitignore`. Seul `.env.example` est suivi.
- Aucune clé réelle trouvée dans `src/`, `public/`, `supabase/` (les deux seules occurrences de `sk-ant-` sont des commentaires d'instructions « `secrets set ANTHROPIC_API_KEY=sk-ant-...` »).
- Variables `VITE_*` (publiques par nature) : URL et clé *anon* Supabase, identifiants publics TikTok / Instagram. Aucune clé d'IA côté navigateur.
- Les clés IA sont lues par les Edge Functions (`Deno.env`) — conforme à ta règle.

### Sauvegarde — **état préoccupant**
1. **Quatre branches** (`theme-noir-blanc`, `luna-vivante`, `luna-avatar`, `luna-langues`) ont été créées à partir du même arbre de travail.
2. **37 fichiers restent non commités** : tout le travail du thème, de l'écran d'appel plein écran, de `Luna.jsx`, de `Parametres.jsx`, du CSS, plus des changements antérieurs (Instagram, TikTok, Telegram, 5 migrations `0036`–`0040`, `luna-chat/index.ts`, `anthropic.ts`). Seul le travail « langues » de la veille est commité.
3. **Aucun remote Git** : tout est sur ce seul ordinateur.
4. **Base de données** : ton site local et la production partagent le même projet Supabase, sans sauvegarde (procédure : `docs/exporter-donnees-supabase.md`).

**Point de restauration proposé (avec ton accord)** : (a) commits thématiques de l'état actuel, (b) un tag `pre-refonte`, (c) un dépôt privé distant (GitHub ou autre) pour une copie hors de l'ordinateur, (d) export `pg_dump`. Je n'ai rien fait de tout cela sans toi : committer 37 fichiers d'origines mélangées est une décision à valider.

## 5. Constats et risques (classés)

### Bloquants avant refonte
1. **Décision de style contradictoire.** Tes consignes précédentes disaient « noir et blanc, mode sombre par défaut, décision définitive ». Ce brief dit « fond principalement blanc, accents bleu électrique et cyan ». Les deux ne peuvent pas être vraies en même temps (voir §8, question 1).
2. **Le travail non commité** (ci-dessus). Une mauvaise commande peut le détruire.
3. **`App.jsx` verrouillé**, avec ~30 couleurs violettes en dur et la lune WebGL violette. Aujourd'hui je les contourne par des règles CSS `!important` fragiles. Une vraie nouvelle identité visuelle exige de pouvoir modifier ce fichier (ou de le remplacer par un composant dans `src/pages/`, `App.jsx` devenant une coquille). **Besoin de ton autorisation explicite.**

### Sécurité (importants)
4. **Pas de confirmation humaine** : les outils de `luna-chat` s'exécutent immédiatement (`create_appointment`, `cancel_appointment`, `save_contact`, `create_task`...). Aucune étape « proposer puis valider », aucune table de journal d'actions.
5. **Injection de consignes** : les résultats de `web_search` et les pièces jointes entrent dans le contexte du modèle, qui dispose d'outils d'écriture. Aucune protection spécifique (marquage du contenu non fiable, outils d'écriture désactivés dans un tour qui lit du contenu externe).
6. **Pas de permissions par outil** ni de séparation lecture / écriture.
7. **CSP de `vercel.json`** : `script-src 'self'`, `font-src 'self' data:`, pas de `media-src`, `Permissions-Policy: camera=()`. Conséquences pour la refonte : **Google Fonts impossible** (polices à héberger), le chargement d'un modèle 3D ou de vidéos se fait depuis le même domaine, et la **caméra est interdite** (suffisant pour téléverser des photos, pas pour la capturer en direct).
8. `telegram-bot` n'a pas de vérification d'en-tête `authorization` (normal pour un webhook Telegram, mais à vérifier qu'il contrôle le secret du webhook).

### Techniques
9. **`luna-chat/index.ts` est monolithique (1 073 lignes)**, intimement lié à Anthropic (format des messages, des outils, du streaming). Ajouter OpenAI / Gemini n'est pas qu'ajouter un fichier : les formats de tool-calling et de flux diffèrent. Extraire un orchestrateur est la première vraie tâche de la phase E.
10. **Pas de filet de tests** autour de `luna-chat`. Toute refonte du cœur sans tests est risquée.
11. **Suivi des coûts absent** (aucune colonne de tokens / coût).
12. **`manifest.json` encore violet** (`theme_color: #7b2fbe`, fond `#05061a`) — oublié lors du passage noir et blanc.
13. **Dépendances 3D non déclarées** dans `package.json`.
14. **Le cœur 💜** reste dans plusieurs textes.
15. **Mémoire d'état de Claude** : une de mes notes disait « pas de pipeline de déploiement » ; elle est périmée (dossier `.vercel` présent). Ce que fait réellement Vercel avec ce code est à vérifier.

## 6. Plan d'exécution (phases A → I adaptées à ton code)

Principes : changements petits, branche dédiée par phase, tests avant / après, aucune fusion dans `master` sans ton accord.

| Phase | Contenu | Critères de réussite | Risque |
|---|---|---|---|
| **B** (à faire d'abord) | Commits thématiques, tag `pre-refonte`, remote privé, export `pg_dump` | `git status` propre ; tag existant ; fichier de sauvegarde non vide | Faible |
| **Tests de non-régression** | Tests automatisés sur la logique pure de `luna-chat` (extraire des fonctions) ; script de test manuel du chat ; `npm run build` + `oxlint` | Une suite qu'on relance après chaque phase | Faible |
| **C — Interface** | Jetons de design (variables CSS) pour la nouvelle palette ; composants réutilisables (carte, bouton, champ, barre) ; modes *conversation / travail / apprentissage / création / projets* ; navigation réorganisée ; polices hébergées en local ; migration page par page, en commençant par `/luna` et `/connexion` | Aucune fonction perdue ; contraste AA ; testé iPhone / Android / PC | Moyen (dépend de `App.jsx`) |
| **D — Avatar** | Prototype 3D **isolé** (page `/avatar-lab`, aucune dépendance au moteur IA), interface minimale `{ state, speaking, viseme }` ; repli image / vidéo ; mesure des performances mobiles | 30 fps sur un téléphone milieu de gamme *(à mesurer, pas affirmé)* ; aucune fuite mémoire | Élevé (modèle + photos requis) |
| **E — Cœur multi-IA** | Interface `Provider` (`chat`, `stream`, `tools`, `usage`) ; adaptateurs Anthropic (extraction du code actuel), puis OpenAI et Gemini **seulement quand tu fournis les clés** ; table `ai_models` (config centrale) ; routage par type de tâche ; repli, délais, limites de débit ; table `ai_usage` (tokens, coût, latence) ; banc d'essai comparatif | Comportement Anthropic **identique** après extraction ; tests de bascule simulés | Élevé (cœur) |
| **F — Mémoire** | Ajouter à `luna_memory` : statut (certain / incertain), source, date, épinglé ; écran « Ma mémoire » (voir / corriger / supprimer) ; politique « on ne mémorise pas tout » ; export | Test d'isolation : l'utilisateur A ne lit jamais les lignes de B | Moyen |
| **G — Outils et expertises** | Registre d'outils (nom, schéma, niveau de risque) ; compétences : calcul (déjà écrit), rédaction / traduction, organisation, projets ; sorties structurées | Chaque outil testé isolément | Moyen |
| **H — Sécurité et synchronisation** | BASSIL en couche de contrôle : table `tool_permissions`, `action_log`, état des tâches (*en attente / en cours / terminée / échouée / à valider*), confirmation pour les actions sensibles, marquage du contenu non fiable, limites de consommation ; gestion des sessions / appareils ; tests d'intrusion simples | Aucune action sensible sans confirmation ; journal complet | Élevé |
| **I — Tests** | Relecture complète, non-régression, tests de charge légers, procédure de restauration testée | Rapport avec résultats réels | — |

**Base de données** : Supabase est déjà du PostgreSQL ; il n'y a aucune raison d'en changer. **Pas de base vectorielle au départ** (la recherche par catégorie, date et mots-clés suffit ; `pgvector` s'ajouterait plus tard si le besoin est démontré).

**Plateformes** : garder une seule base de code React. Étape 1 : PWA responsive propre (manifest corrigé, installable). Étape 2, seulement si nécessaire : un emballage Capacitor pour iOS / Android. Pas de migration de framework : rien dans le code actuel ne la justifie.

**Avatar 3D** : je ne promets aucune ressemblance, expression ni synchronisation tant que rien n'est testé. Options à évaluer en phase D (sans rien affirmer d'avance) : modèle `.glb` avec *blend shapes* (ARKit / visèmes) produit par un artiste ou par un outil de capture de visage ; ou rendu vidéo. Il faut **tes photos de référence**, et ton accord sur leur traitement (données biométriques de ton propre visage, sur un outil tiers éventuel).

**Fournisseurs d'IA** : mes connaissances sur les tarifs, limites et modèles actuels de chaque API ne sont pas garanties à jour. La phase E commencera par la lecture des documentations officielles, et les tarifs seront saisis dans la configuration à la main, vérifiés par toi. Les tarifs **d'ASSISTFLOW** (Starter / Pro / Business) ne sont jamais modifiés.

## 7. Ce que je ne ferai pas sans accord
Réécrire `App.jsx` ; fusionner une branche dans `master` ; committer l'état actuel ; appliquer une migration ; déployer une fonction ; ajouter OpenAI / Gemini en production ; ajouter une dépendance ; traiter tes photos.

## 8. Questions qui bloquent la suite
1. **Palette** : la nouvelle direction (blanc + bleu électrique / cyan) **remplace-t-elle** le « noir et blanc, sombre par défaut » décidé plus tôt ? Un mode sombre reste-t-il disponible ?
2. **`App.jsx`** : m'autorises-tu à le remplacer par un composant d'accueil dans `src/pages/Home.jsx` (en gardant exactement le contenu et les tarifs) ?
3. **Sauvegarde** : j'ai ton accord pour committer l'état actuel en commits thématiques + tag `pre-refonte` ? As-tu un compte GitHub (dépôt privé) ?
4. **Clés** : possèdes-tu des clés OpenAI et Gemini ? Sinon, la phase E prépare les adaptateurs sans les activer.
5. **Avatar** : peux-tu fournir tes photos de référence (face, trois-quarts, profil, bonne lumière) ? Souhaites-tu un modèle 3D réalisé par un artiste, ou essayer d'abord un prototype vidéo ?
6. **Priorité** : par quoi commence-t-on vraiment — sauvegarde + tests, interface, ou cœur multi-IA ? (Je recommande : sauvegarde, tests, puis cœur multi-IA, puis interface, puis avatar.)
