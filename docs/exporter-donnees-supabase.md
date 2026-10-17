# Exporter tes données Supabase avant d'appliquer une migration

**Contexte :** ton site local (`localhost`) utilise le même projet Supabase que la production
(`mpfzjodvooqsgldswenu`) et tu n'as pas de sauvegarde. Avant toute migration, fais **au moins une** des
méthodes ci-dessous, de préférence la **méthode A** (sauvegarde complète).

> Je n'ai pas pu exécuter ces commandes ni vérifier l'interface actuelle de Supabase depuis mon environnement.
> Les noms de menus peuvent légèrement changer : en cas de doute, cherche « Backups » ou « Database » dans le
> tableau de bord de ton projet. **Ne partage jamais le mot de passe de la base ni le fichier de sauvegarde.**

## Méthode A — Sauvegarde complète avec `pg_dump` (recommandée)

Elle exporte **tout** : tables, données, fonctions SQL. C'est la seule qui permette de tout restaurer.

1. **Récupère l'adresse de connexion** : tableau de bord Supabase → ton projet → *Project Settings* →
   *Database* → *Connection string* (onglet **URI**). Remplace `[YOUR-PASSWORD]` par le mot de passe de la
   base (celui défini à la création du projet ; tu peux le réinitialiser sur la même page si tu l'as perdu).
2. **Installe les outils PostgreSQL** (une seule fois) : <https://www.postgresql.org/download/windows/> — il suffit
   de cocher *Command Line Tools* ; `pg_dump` sera alors disponible dans PowerShell.
3. **Lance la sauvegarde** dans PowerShell, dans un dossier **hors du projet** (par exemple `C:\Sauvegardes`) :

   ```powershell
   mkdir C:\Sauvegardes
   cd C:\Sauvegardes
   pg_dump "postgresql://postgres:[YOUR-PASSWORD]@db.mpfzjodvooqsgldswenu.supabase.co:5432/postgres" `
     --schema=public --no-owner --no-privileges -f assistflow-public-AAAA-MM-JJ.sql
   ```

   (Remplace `AAAA-MM-JJ` par la date du jour. Si la connexion directe échoue, utilise l'adresse *Session
   pooler* de la même page.) Cela sauvegarde le schéma `public` : tes tables LUNA, tâches, mémoire,
   leçons, etc.
4. **Sauvegarde aussi les comptes utilisateurs** (schéma `auth`) :

   ```powershell
   pg_dump "postgresql://postgres:[YOUR-PASSWORD]@db.mpfzjodvooqsgldswenu.supabase.co:5432/postgres" `
     --schema=auth --data-only --no-owner -f assistflow-auth-AAAA-MM-JJ.sql
   ```

5. **Vérifie** que les fichiers ne sont pas vides (plusieurs Ko au minimum) :
   `Get-ChildItem C:\Sauvegardes | Select Name, Length`
6. **Copie-les** sur une clé USB ou un stockage personnel privé. **Ne les mets jamais dans le dossier du projet
   ni sur GitHub** : ils contiennent des données personnelles de tes utilisateurs.

## Méthode B — Sauvegardes intégrées de Supabase (à vérifier)

Dans le tableau de bord : *Database* → *Backups*. Selon ton offre Supabase, des sauvegardes quotidiennes
automatiques peuvent exister, avec ou sans restauration en un clic. **Vérifie ce que ton offre inclut** ; ne compte
pas dessus sans avoir constaté qu'une sauvegarde récente est bien listée.

## Méthode C — Export CSV de la seule table concernée (minimum vital)

Suffisant pour la migration `luna_lessons` (elle n'ajoute que des colonnes), mais ce n'est **pas** une vraie
sauvegarde.

1. Tableau de bord → *Table Editor* → table **`luna_lessons`**.
2. Menu d'export de la table → *Export to CSV* (ou, dans *SQL Editor* : `select * from public.luna_lessons;` puis
   le bouton de téléchargement CSV des résultats).
3. Enregistre le fichier hors du projet, comme ci-dessus.

## Avant d'appliquer la migration : note ces chiffres

Dans *SQL Editor*, lance et note le résultat :

```sql
select count(*) as total from public.luna_lessons;
select statut, count(*) from public.luna_lessons group by statut;
```

Après la migration, relance les mêmes requêtes : les totaux doivent être **identiques**
(la migration ne fait qu'ajouter deux colonnes, elle ne touche à aucune ligne).

## Restaurer en cas de problème

- Si la migration seule pose problème, retour en arrière à lancer **toi-même** dans *SQL Editor* (il ne retire
  que les objets ajoutés par la migration, jamais une leçon) :

  ```sql
  drop function if exists public.admin_list_lessons_v2();
  drop index if exists public.luna_lessons_statut_langue_idx;
  alter table public.luna_lessons drop constraint if exists luna_lessons_type_check;
  alter table public.luna_lessons drop column if exists langue, drop column if exists type;
  ```
- Pour restaurer une sauvegarde complète : `psql "<adresse de connexion>" -f assistflow-public-AAAA-MM-JJ.sql`
  — **sur un projet de test de préférence**, jamais directement sur la production sans m'en parler : une
  restauration mal faite peut écraser des données récentes.

## Bonne pratique pour la suite

Comme ton site local et la production partagent la même base, crée un **second projet Supabase gratuit « test »**
et applique-y d'abord toute migration ou tout déploiement de fonction. Tu y vérifies, puis seulement ensuite
la production.
