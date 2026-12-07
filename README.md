# THE_ENT — Projet Bases de Données Avancées (BDD2)

- **Auteur :** Jules Termoz (EFREI Paris Panthéon-Assas Université — ING1)
- **Dépôt GitHub (incluant la vidéo de démonstration `video/Demo_THE_ENT.mp4`) :** https://github.com/JulesTrmz/projet_bdd

Plateforme ENT multi-écoles (**THE_EFREI** et **THE_INSTITUTE**) avec base de données **PostgreSQL** sécurisée (vues, vue matérialisée, fonctions, procédures, triggers, rôles au moindre privilège, Row-Level Security) et application web reliée via une couche **DAO** en requêtes paramétrées.

> *Note (conformément aux consignes du sujet) : l'interface applicative web et une partie de l'intégration serveur ont été développées avec l'assistance d'une IA.*

---

## 1. Prérequis

- **PostgreSQL 15+** (testé sous PostgreSQL 19 / pgAdmin 4)
- **Node.js 18+**

---

## 2. Création et initialisation de la base de données

1. Créez une base de données nommée `the_ent` dans PostgreSQL / pgAdmin 4.
2. Exécutez les 7 scripts du dossier `sql/` **dans l'ordre** (100 % rejouables de zéro sans erreur) :

```sql
\i 'sql/01_schema.sql'
\i 'sql/02_data.sql'
\i 'sql/03_views.sql'
\i 'sql/04_functions_procedures.sql'
\i 'sql/05_triggers.sql'
\i 'sql/06_security.sql'
\i 'sql/07_tests.sql'
```

---

## 3. Installation et lancement de l'application

```bash
npm install
npm start
```

Ouvrez ensuite **http://localhost:3000** dans votre navigateur.

*(Variables d'environnement optionnelles si votre PostgreSQL n'est pas sur `localhost:5432` : `PGHOST`, `PGPORT`, `PGDATABASE`, `PORT`.)*

---

## 4. Comptes de test et rôles PostgreSQL

L'application ne se connecte **jamais** avec `postgres` ni avec le propriétaire `ent_owner` (`nologin`). Elle se connecte selon le profil actif avec l'un des 3 rôles applicatifs définis dans `sql/06_security.sql` et positionne `app.current_user_id` / `app.current_ecole_id` via `set_config` paramétré :

| Rôle PostgreSQL | Mot de passe | Compte de test `THE_EFREI` (`id_ecole = 1`) | Compte de test `THE_INSTITUTE` (`id_ecole = 2`) |
| :--- | :--- | :--- | :--- |
| `role_eleve` | `eleve_pwd` | Lucas Bernard (`#43`), Sarah Benali (`#44`), Alexandre Roy (`#45`) | Éléonore de Courcy (`#283`), Hugo Saint-Germain (`#284`) |
| `role_prof` | `prof_pwd` | Marc Valette (`#3`), Hélène Mercier (`#4`) | Arthur Sterling (`#23`), Viviane Aubry (`#24`) |
| `role_admin` | `admin_pwd` | Catherine Morel (`#1`) | Richard Vance (`#2`) |

---

## 5. Architecture du projet

```text
projet/
├── server.js                      # Serveur Express (aucune requête SQL, appelle uniquement dao/dao.js)
├── package.json
├── dao/
│   └── dao.js                     # ConnectionManager (par rôle), Modèles, Interfaces & Implémentations DAO SQL
├── sql/
│   ├── 01_schema.sql              # 13 tables en 3FN, contraintes, 6 index justifiés
│   ├── 02_data.sql                # Jeu de données volumineux (2 écoles, 522 utilisateurs, 2400 séances, 22 880 notes, 36 000 émargements)
│   ├── 03_views.sql               # v_emploi_du_temps & v_bulletin_notes (security_invoker), mv_synthese_academique
│   ├── 04_functions_procedures.sql# moyenne_eleve(), saisir_note(), planifier_seance(), rafraichir_synthese()
│   ├── 05_triggers.sql            # trig_verifier_collision_seance, trig_verifier_note
│   ├── 06_security.sql            # ent_owner (nologin), revoke public, role_eleve/prof/admin, RLS forcée
│   └── 07_tests.sql               # Requête complexe, EXPLAIN ANALYZE, scénarios de test procédures/triggers/RLS
├── looping/
│   ├── Looping1.loo               # Fichier de modélisation Looping (MCD / MLD)
│   └── mld-looping.jpg            # Export image du MLD
├── html/
│   ├── index.html                 # Portail central THE_ENT (présentation & logins d'exemple)
│   ├── connexion.html             # Page de connexion unique (reconnaît élève / prof / admin)
│   ├── efrei/                     # Pages THE_EFREI (accueil-eleve/prof/admin, emploi-du-temps, bulletin)
│   └── institute/                 # Pages THE_INSTITUTE (accueil-eleve/prof/admin, emploi-du-temps, bulletin)
├── css/
│   └── style.css                  # Feuille de styles multi-thèmes
├── js/
│   ├── common.js                  # Session, thèmes dynamiques et appels API
│   ├── dashboard.js               # Tableaux de bord élève, prof et admin
│   ├── schedule.js                # Emploi du temps et planification de séances
│   └── grades.js                  # Bulletins et saisie de notes
├── rapport/
│   ├── Rapport_Projet_BDD2_THE_ENT.docx # Rapport au format Word
│   └── Rapport_Projet_BDD2_THE_ENT.pdf  # Export PDF depuis Word
└── video/
    └── Demo_THE_ENT.mp4                 # Vidéo de démonstration (9 min 34)
```
