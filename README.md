# comparateur-croquettes

[![CI](https://github.com/ad-pgn/comparateur-croquettes/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ad-pgn/comparateur-croquettes/actions/workflows/ci.yml)

Comparateur factuel de croquettes pour chiens commercialisées en France.

> Projet en cours. Socle technique (milestone M2) et gestion des comptes (milestone M3) terminés : inscription,
> connexion, mot de passe oublié, accès au back-office réservé aux administrateurs. Le catalogue (recherche, fiches
> produits, comparateur) n'est pas encore disponible.

## Présentation

Application web permettant de mettre côte à côte des produits précis avec leur coût réel
(prix au kilo par format, relevé et daté) et la source de chaque donnée.
Projet réalisé dans le cadre du titre professionnel Développeur Web et Web Mobile (DWWM).

## About (English)

Fact-based web app to compare dog kibble sold in France: compare specific products side by side,
with their real cost (price per kg by bag size, dated) and the source of every data point.
Final project for the French "Développeur Web et Web Mobile" professional certification.
Status: development phase. Done: technical foundation and accounts (registration, login, password reset, back-office
access for administrators). The catalogue is not available yet.

## Documentation

- [Expression des besoins](docs/expression-des-besoins.md)
- [Journal de projet](docs/journal-de-projet.md)
- [Architecture (EN)](docs/architecture.md)
- [Data dictionary (EN)](docs/data-model/data-dictionary.md)
- [Data import (EN)](docs/data-import.md)
- [API contract (EN)](docs/api-contract.md)
- [Deployment (EN)](docs/deployment.md)
- [Quality audit (EN)](docs/quality-audit.md)
- [Visual identity (EN)](docs/visual-identity.md)
- [Annotations des wireframes (FR)](docs/design/annotations-wireframes.md)
- [Schéma d'enchaînement des écrans (FR)](docs/design/navigation-flow.md)
- Maquettes : [`docs/design/mockups/`](docs/design/mockups/)

## Stack technique

Choix validés en phase de conception, mis en place au milestone M2.

| Couche | Technologies |
|---|---|
| Front-end | Next.js (React), Sass avec CSS Modules |
| Back-end | API REST Node.js / Express |
| Base relationnelle | MySQL, Sequelize |
| Base NoSQL | MongoDB (réponses brutes d'Open Pet Food Facts) |
| Tests | Vitest, Supertest |
| Qualité | ESLint, Prettier, GitHub Actions |
| Environnement de développement | Docker (bases de données) |

## Installation

Installation en local, en quatre étapes dans cet ordre : récupérer le projet, démarrer les bases de données (Docker),
puis l'API et l'application web (Node.js). Les commandes sont écrites pour PowerShell (Windows).

### Prérequis

- [Node.js](https://nodejs.org/) 26 (version fixée dans `.nvmrc`)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (bases de données en conteneurs)
- [Git](https://git-scm.com/)

### Récupérer le projet

```powershell
git clone https://github.com/ad-pgn/comparateur-croquettes.git
cd comparateur-croquettes
```

### Structure du dépôt

| Dossier | Contenu |
|---|---|
| `api/` | API REST Express |
| `web/` | Application Next.js |
| `shared/` | Règles communes à l'API et à l'application web (ex. règle des mots de passe) |
| `database/` | Scripts SQL et d'initialisation MongoDB |
| `docs/` | Documentation |

### Bases de données et e-mails (Docker)

1. Copier `.env.example` en `.env` et définir les mots de passe.
2. Démarrer les conteneurs : `docker compose up -d`
3. Vérifier leur état : `docker compose ps` (MySQL et MongoDB doivent être `healthy`)

| Service | Accès |
|---|---|
| MySQL | `localhost:3307` |
| MongoDB | `mongodb://root:<mot de passe>@localhost:27018/?authSource=admin` (MongoDB Compass) |
| Adminer (administration MySQL) | http://localhost:8080 |
| Mailpit (e-mails de test) | interface http://localhost:8025, SMTP `localhost:1025` |

Commandes utiles (à lancer depuis le dossier du projet) :

```powershell
docker compose stop        # arrêter sans supprimer
docker compose down        # supprimer les conteneurs (les données sont conservées)
docker compose down -v     # tout supprimer, données comprises (réinitialisation)
docker compose logs mysql  # consulter les journaux d'un service
```

Les scripts placés dans `database/init/` (MySQL) et `database/mongo-init/` (MongoDB) sont exécutés au premier démarrage
uniquement, c'est-à-dire quand le volume de données est vide. Pour les rejouer : `docker compose down -v`, puis
`docker compose up -d`. Détails et vérifications : [database/README.md](database/README.md).

### API

Les conteneurs doivent être démarrés (l'API refuse de démarrer si une base est inaccessible).

1. Copier `api/.env.example` en `api/.env` et y reporter les identifiants des utilisateurs applicatifs
   (`MYSQL_APP_*` et `MONGO_APP_*`, mêmes valeurs que dans le `.env` de la racine).
   Renseigner `SESSION_SECRET` avec une valeur aléatoire d'au moins 32 caractères :
   `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
2. Installer les dépendances et démarrer :

```powershell
cd api
npm install
npm run dev
```

3. Vérifier : http://localhost:3001/api/health doit répondre `200` avec `mysql` et `mongodb` à `up`.
4. Créer un compte administrateur (accès au back-office) : `npm run admin:create`, puis répondre aux questions.
5. Charger le catalogue (61 produits de `database/catalog/`) : `npm run catalog:import -- --dry-run` pour vérifier sans
   rien enregistrer, puis `npm run catalog:import`. Ajouter `-- --publish` pour publier les produits qui remplissent
   les conditions de la RG-10. La commande peut être relancée : elle met à jour sans créer de doublon.
   Détails : [api/README.md](api/README.md#catalogue-import).

Tests : `npm test` (tests unitaires, sans base) et `npm run test:integration` (avec les bases Docker).

### Application web

Dans un second terminal (l'API doit tourner pour les pages qui l'appellent) :

```powershell
cd web
npm install
npm run dev
```

L'application est disponible sur http://localhost:3000. Autres commandes : `npm run build` (version de production),
`npm start` (la servir), `npm test`. Détails : [web/README.md](web/README.md).

### Pile de production (Docker)

La pile de production (Caddy, API, site, MySQL et MongoDB, chacun dans son conteneur) se teste aussi en local, avec
Docker Desktop :

```powershell
Copy-Item .env.production.example .env.production   # puis remplacer chaque valeur « change-me »
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

Le site est alors sur https://comparateur.localhost (le navigateur prévient que le certificat local n'est pas reconnu).
Détails : [docs/deployment.md](docs/deployment.md).

Sur le serveur, les sauvegardes, leur restauration et la purge des comptes inactifs sont faites par les scripts de
`ops/`, planifiés avec `cron` : voir [docs/deployment.md](docs/deployment.md), section 5.

## Données

Le catalogue (61 produits de 11 marques) vient des fiches officielles des marques et des pages produits des enseignes
autorisées, avec la source et la date de chaque valeur : [database/catalog/README.md](database/catalog/README.md).
Un produit peut aussi être pré-rempli depuis Open Pet Food Facts à partir de son code-barres (US-20) : il est créé en
brouillon « non vérifié », avec Open Pet Food Facts comme source, et reste à vérifier sur l'étiquette officielle avant
publication. Les données d'Open Pet Food Facts sont sous licence ODbL ; leur attribution sur le site public sera
affichée avec la US-22. Conception : [docs/data-import.md](docs/data-import.md).

## Licence

Tous droits réservés © 2026 Adrian Pogneau.
Le code est consultable publiquement mais ne peut pas être réutilisé sans autorisation.