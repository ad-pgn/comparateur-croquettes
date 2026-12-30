# Journal de projet — comparateur-croquettes

> Mémoire du projet : décisions, choix, difficultés, solutions, tests, compétences mobilisées.
> Format des décisions : Décision → Raisons → Alternatives écartées → Conséquences.
> Ne contient que des éléments réellement décidés ou réalisés.

## Sommaire

1. Analyse des documents
2. Cadrage
3. Conception
4. Mise en place du projet
5. Développement
6. Tests
7. Difficultés rencontrées et solutions
8. Veille technologique et sécurité
9. Compétences du référentiel mobilisées
10. Évolutions futures

---

## 1. Analyse des documents

### Documents analysés

- Brief CEF « Préparation Examen TP DWWM ».
- REAC et RE du titre DWWM (TP-01280, millésime 2023).
- Dossier de projet d'exemple d'une promotion précédente.

### Constats (brief + REAC/RE)

- Compétences obligatoires dans le dossier : CP2, CP3, CP4 (front) ; CP5, CP6, CP7 (back).
  CP1 et CP8 évaluées en entretien technique ; CP1 et CP5 également au questionnaire professionnel (doc technique en anglais).
- Épreuve réelle : présentation 35 min, entretien technique 40 min, questionnaire 30 min, entretien final 15 min.
  Devoir CEF : présentation orale de 45 min.
- Dossier : 30 à 50 pages hors garde, sommaire et annexes ; annexes ≤ 30 pages ; dossier imprimé lu par le jury avant l'oral.
- Projet réalisé en formation → plan RE : compétences, expression des besoins, environnement technique, réalisations.
  Choix : enrichir la partie « réalisations » avec les éléments du plan « projet en entreprise » (critères d'évaluation identiques).
- Critères souvent oubliés : POO côté serveur (CP7), NoSQL (CP6), utilisateurs SQL et droits, sauvegarde/restauration (CP5),
  tests unitaires et de sécurité par composant, documentation en anglais, site publié et référencé (CP3), conteneurs (CP1).

### Constats (dossier d'exemple)

- Structure conforme au plan « entreprise » du RE ; environ 30 pages de corps + environ 15 pages d'annexes.
- À reprendre : format du jeu d'essai (entrée / attendu / obtenu / écarts, avec défaut corrigé), format de la veille sécurité.
- À dépasser : absence de base relationnelle (CP5), logique métier dans les contrôleurs (CP7 / POO),
  absence de documentation en anglais et de procédure de déploiement.

---

## 2. Cadrage

### Décision : un seul projet présenté dans le dossier

- Raisons : cohérence du dossier ; couverture des 6 compétences obligatoires par un projet complet.
- Alternative écartée : dossier multi-projets.
- Conséquences : le projet doit couvrir à lui seul l'ensemble des compétences obligatoires.

### Décision : périmètre limité aux croquettes pour chiens

- Raisons : maîtriser le volume de données et la complexité.
- Alternatives écartées (reportées en évolutions futures) : autres aliments, friandises, chats, autres animaux.
- Conséquences : exigence de conception → modèle de données extensible (espèce, type d'aliment).

### Décision : comptes utilisateurs (favoris, comparaisons sauvegardées)

- Raisons : besoin utilisateur ; démonstration de l'authentification, des rôles et du RGPD.
- Conséquences : gestion des données personnelles, suppression de compte, sécurisation de l'authentification.

### Décision : définition de « commercialisé en France »

- Règle : produit étiqueté en français, vendu dans au moins un point de vente physique en France
  ou sur un site marchand exploité par une entité établie en France (y compris le site français de la marque).
- Raisons : critère objectif et vérifiable, conforme à l'exclusion des produits vendus uniquement sur des sites étrangers.
- Conséquences : un produit vendu uniquement sur un site d'une entité étrangère (ex. zooplus.fr) ne serait pas éligible ; cas à trancher s'il se présente.

### Décision : stratégie de données

- Sources : étiquetage officiel (site de la marque) et Open Pet Food Facts (ODbL), utilisé au maximum.
- Raisons : aucune API publique documentée trouvée pour les marques ; scraping écarté (CGU, droit des bases de données, fragilité).
- Alternatives écartées : API des marques (inexistantes à notre connaissance), scraping.
- Conséquences :
  - vérification de chaque fiche contre l'étiquette officielle (statut vérifié / non vérifié) ;
  - traçabilité : source, URL, date de consultation ;
  - attribution Open Pet Food Facts visible dans l'interface ; partage à l'identique (ODbL) des données dérivées ;
  - pas de photos de produits dans le MVP (droits sur les packagings).

### Décision : prix gérés sous forme de relevés datés

- Modèle : format, prix, type (PPC marque / vente directe marque / prix revendeur), source, date ; prix au kilo calculé.
- Sources retenues : sites des marques, Zooplus (si le produit est vendu dans un autre circuit éligible), Maxi Zoo, Truffaut, Animalis.
- Raisons : le budget est un critère majeur ; PPC non systématiquement publiés ;
  choix de périmètre centré sur le circuit spécialisé et la vente en ligne (voir étude des circuits d'achat).
- Alternative écartée : sources de la grande distribution (reportées en évolution future).
- Conséquences : relevés manuels ; une marque sans relevé de prix possible dans les sources retenues est écartée de la sélection.

### Décision : conditions du prix relevé (25/11/2026)

- Règle : prix public standard, en achat unique, sans abonnement, code promo, remise de fidélité ni frais de port ;
  en cas de promotion affichée, prix barré ; lots et sacs promotionnels non relevés (RG-03).
- Raisons : les marques (vente directe) comme les revendeurs proposent des remises conditionnelles ;
  le prix barré est réglementé (prix le plus bas des 30 jours précédant la réduction) ;
  une promotion se termine souvent avant la mise à jour suivante des relevés.
- Conséquence : un produit peut avoir plusieurs relevés (vente directe marque et revendeurs) ;
  le comparateur affiche le prix au kilo le plus bas, avec sa source et sa date.

### Décision : volume cible de 30 à 45 produits

- Principe de sélection : couvrir des segments communs à plusieurs marques (stade de vie, gabarit, stérilisé/light, digestion sensible),
  puis popularité (indicateur : classements « meilleures ventes » des revendeurs, datés), puis disponibilité des données.
- Raisons : rendre les comparaisons pertinentes ; volume réaliste pour une saisie vérifiée.
- Conséquences : production d'une matrice marque × segment documentée.

### Décision : volume révisé à 61 produits de 11 marques (26/11/2026)

- Contexte : la collecte a couvert 17 marques candidates ; 11 retenues, 6 écartées (prix, site officiel, RG-02).
- Choix : conserver les 59 produits des segments et 2 chiots de petit gabarit, plutôt que redescendre à 45.
- Raisons : couverture complète des filtres et des calculs (humidité déclarée ou non, avec ou sans céréales,
  plusieurs sources de prix) ; variété des protéines et des gammes pour la démonstration.
- Conséquences : saisie principalement par fichier de données et script d'import ; back-office réservé
  à la démonstration sur quelques produits ; indicateurs de l'expression des besoins mis à jour.

### Décision : exclusion des aliments vétérinaires

- Règle : exclusion des aliments diététiques destinés à des pathologies et des gammes distribuées exclusivement par les vétérinaires.
- Raisons : usage sur prescription ; hors du besoin d'un propriétaire qui compare librement.
- Conséquences : exclusion par gamme (ex. Hill's Prescription Diet, Royal Canin Veterinary) ; cas de Virbac Veterinary HPM à vérifier.

### Décision : exclusion des marques propres de la grande distribution

- Règle : exclusion des marques appartenant aux enseignes de grande distribution ;
  les marques propres des enseignes spécialisées (animaleries, jardineries) sont retenues.
- Raisons : périmètre centré sur les circuits spécialisés et la vente en ligne ; limitation du volume de données.
- Conséquences : les marques propres vendues uniquement sur un site d'une entité étrangère (ex. Zooplus)
  restent hors périmètre selon la définition de « commercialisé en France ».

### Décision : repository GitHub public

- Raisons : consultation par le mentor et le jury ; transparence de l'historique ; valeur de portfolio.
- Alternative écartée : dépôt privé avec accès partagé.
- Conséquences :
  - aucun secret versionné (`.env` ignoré, `.env.example` fourni) ; tout secret exposé doit être révoqué ;
  - détection de secrets et alertes de dépendances activées ;
  - jeux d'essai sans données personnelles réelles ;
  - licences distinctes à définir pour le code et pour les données dérivées d'Open Pet Food Facts ;
  - historique de commits soigné, car il fait partie du livrable.

### Décision : déploiement documenté mais non réalisé pour le devoir

- Raisons : modifications attendues après la correction du mentor ; déploiement réel avant l'envoi du dossier final.
- Conséquences :
  - le dossier du devoir présente le déploiement comme documenté, non réalisé ;
  - application conçue pour être déployable (variables d'environnement, conteneurs, scripts) ;
  - critères CP3 « publié de manière sécurisée » et « visible sur les moteurs de recherche » couverts au déploiement final.

### Décision : périmètre fonctionnel (premier jet validé)

- Rôles : Visiteur, Membre, Administrateur.
- MVP : recherche et filtres multicritères ; fiche produit sourcée ; comparateur de 2 à 4 produits (prix au kilo, affichage sur matière sèche) ;
  comptes (inscription, connexion, suppression, favoris, comparaisons sauvegardées) ;
  back-office (marques, gammes, produits, référentiels, relevés de prix) ;
  import assisté depuis Open Pet Food Facts (à confirmer en conception) ; pages légales ; accessibilité RGAA ; responsive.
- Complémentaires : recherches sauvegardées, réinitialisation du mot de passe par e-mail, historique des prix, export d'une comparaison.

### Décision : pas de Vue.js

- Stack envisagée (non arrêtée, décision en phase 3) : React, Node/Express ou Symfony, MySQL, MongoDB, Docker en développement.

### Points ouverts

- Choix de stack définitif (phase 3).
- Rôle exact de MongoDB (import Open Pet Food Facts envisagé).
- Licence du code.
- Marques propres des animaleries.

### Décision : Zooplus retenu comme source de prix

- Règle : Zooplus sert de source de prix pour un produit vendu également dans au moins un autre circuit éligible.
- Raisons : site très utilisé par les propriétaires en France ; l'éligibilité du produit reste jugée indépendamment de la source de prix.

### Étude : circuits d'achat de l'alimentation pour chiens en France

- Baromètre FACCO-Odoxa 2025 (source primaire, enquête propriétaires) : la grande distribution reste le premier lieu d'achat
  (50 % des propriétaires de chiens, 44 % en lieu principal) ; animalerie : 32 % ; achats en ligne : 28 %, en stabilisation.
- Synthèse de marché (source secondaire, à vérifier) : marché de 5,7 Md€ en 2024 ; grande distribution 48,6 %,
  e-commerce 24,6 %, animaleries et jardineries 22,4 %, vétérinaires et éleveurs 4,4 %.
- Conclusion : l'hypothèse « achat majoritairement en circuit spécialisé » n'est pas confirmée à l'échelle du marché.
  L'exclusion de la grande distribution est un choix de périmètre, pas un reflet du marché.
- Utilité pour le dossier : contexte et problématique (poids du marché, place d'Internet comme deuxième circuit en valeur).

### Décision : retrait de Pedigree et Friskies

- Raisons : marques principalement distribuées en grande distribution, hors des sources de prix retenues ;
  cohérence du périmètre (éviter des produits sans prix dans le comparateur).
- Alternative écartée : ajout d'une source de prix de la grande distribution (plus de relevés, périmètre moins cohérent).
- Conséquences : disponibilité de Purina ONE et Ultima dans les sources retenues à vérifier lors de la sélection.

### Décision : aucune licence de code pour l'instant (tous droits réservés)

- Raisons : projet destiné à être déployé et potentiellement exploité ; choix réversible.
- Alternatives écartées : MIT (réutilisation libre, y compris commerciale, irréversible pour les versions publiées) ;
  GPL (obligation de publier les dérivés sous GPL).
- Conséquences : mention « Tous droits réservés » dans le README ; code consultable mais non réutilisable ;
  données dérivées d'Open Pet Food Facts soumises à l'ODbL indépendamment ; choix à réexaminer avant l'envoi du dossier final.

### Décision : plan du dossier de projet

- Plan retenu : plan « projet en formation » du RE (compétences, expression des besoins, environnement technique, réalisations),
  avec une partie « réalisations » détaillée selon les éléments du plan « projet en entreprise », puis un bilan.
- Raisons : conformité au RE pour un projet personnel ; couverture explicite des critères d'évaluation du jury.
- Conséquences : « présentation de l'entreprise » remplacée par le contexte personnel du projet ; plan révisable.

### Étude : analyse de l'existant (septembre 2026)

- Sites examinés : Une gamelle au top, macroquette.com, Le Bon Choix Croquettes, Gangdesmoustaches.fr,
  Mes-Croquettes.com (via extraits de recherche), Open Pet Food Facts.
- Constats principaux :
  - Une gamelle au top : environ 6 500 références (chiens/chats, croquettes/pâtées), sans notes, filtres nombreux,
    valeurs brutes et sur matière sèche, source et date par produit (dates 2019-2020 dans l'échantillon consulté), aucun prix.
  - macroquette.com : notation fondée sur les publications FEDIAF, questionnaire (âge, poids, stérilisation, activité, race,
    morphologie, gabarit) renvoyant 3 à 10 résultats, option qualité-prix ; page non modifiée depuis fin 2020.
  - Le Bon Choix Croquettes : comparaison de 8 marques sur 6 critères, prix au kilo relevé et daté, classement par avis clients,
    liens d'affiliation.
  - Gangdesmoustaches.fr : classements par score maison (23 critères).
  - Mes-Croquettes.com : outil d'analyse de valeurs saisies par l'utilisateur.
- Conclusions :
  - la comparaison sur matière sèche n'est pas un élément différenciant (fonction conservée) ;
  - le questionnaire de présélection existe déjà ailleurs (évolution future conservée) ;
  - combinaison non observée chez les concurrents : sélection côte à côte de produits, prix par format et prix au kilo
    au niveau produit, traçabilité datée de chaque donnée, comptes utilisateurs ;
  - la fraîcheur des données est un problème du secteur ; le coût de maintenance des données est un risque pour une exploitation réelle.

### Décision : aucune note ni classement subjectif

- Règle : l'application n'attribue aucune note, aucun score et aucun classement de qualité ; seules des données factuelles
  sourcées ou des valeurs calculées selon une formule documentée sont affichées.
- Raisons : neutralité ; les scores des concurrents reposent sur des méthodes propres et discutables ; limitation des risques juridiques.
- Alternative écartée : score de qualité maison.

### Décision : positionnement du projet

- Positionnement : comparateur factuel, centré sur le marché français (circuit spécialisé et vente en ligne),
  permettant de mettre côte à côte des produits précis avec leur coût réel (prix au kilo par format, relevé et daté)
  et la source de chaque donnée.
- Raisons : combinaison non observée chez les concurrents analysés (sélection de produits côte à côte,
  prix au niveau produit, traçabilité datée, comptes utilisateurs).
- Alternatives écartées : catalogue exhaustif, score de qualité, questionnaire comme fonction principale.

### Livrable : expression des besoins v1.0

- Fichier : `docs/expression-des-besoins.md`.
- Contenu : contexte, problématique, objectifs, rôles et personas fictifs, périmètre, 20 règles métier,
  5 parcours, 22 user stories MVP avec critères d'acceptation, 5 user stories complémentaires,
  9 exigences non fonctionnelles, contraintes, hypothèses et points ouverts.
- Statut : validé le 24/09/2026 (v1.1) — seuil d'ancienneté des prix fixé à 90 jours ; au moins un relevé de prix
  obligatoire pour publier un produit ; états Brouillon / Publié / Archivé ; personas et indicateurs de réussite validés.

---

## 3. Conception

### Issue #3 — Choix de la stack technique (25/09/2026)

#### Décision : Next.js + API Express + MySQL + MongoDB

- Raisons :
  - rendu côté serveur des pages publiques : référencement exigé par la CP3 et indispensable à l'exploitation réelle d'un comparateur ;
  - React conservé (technologie maîtrisée) ; Next.js déjà abordé en formation ;
  - API Express séparée : back-end identifiable, testable, organisé en couches et en classes (CP5 à CP7) ;
  - technologie très demandée en entreprise (portfolio).
- Alternatives écartées :
  - React en SPA + Express : pages construites en JavaScript dans le navigateur, référencement faible ;
  - Symfony (rendu Twig) : technologie la moins maîtrisée, abandon de React au profit de JavaScript sans framework ;
  - Symfony en API + React en SPA : solution la plus lourde, même faiblesse de référencement ;
  - Laravel : hors du programme de formation.
- Conséquences :
  - POO et sécurité à construire volontairement dans l'API (contrôleurs, services, accès aux données en classes) ;
  - Next.js limité à l'affichage : aucune logique métier côté Next.js ;
  - deux applications Node.js et deux bases de données à orchestrer ;
  - Next.js à approfondir (composants serveur et client, mise en cache).

#### Décision : choix secondaires

- Langage : JavaScript, documenté avec JSDoc en anglais.
- Base relationnelle : MySQL (déjà pratiqué ; script SQL généré depuis le MLD de Looping).
- Accès à MySQL : Sequelize, branché sur un schéma créé par un script SQL issu du MLD.
  La synchronisation automatique du schéma par Sequelize est écartée : le script SQL reste la source de vérité et la preuve de la CP5.
- Accès à MongoDB : décidé dans l'issue #7 (rôle du NoSQL et flux d'import).
- Tests : Vitest (front-end et back-end) et Supertest (API) ; un seul outil de test à maîtriser.
- Qualité : ESLint et Prettier ; intégration continue avec GitHub Actions (linter et tests).
- Docker (développement) : MySQL, MongoDB et un outil d'administration en conteneurs ;
  Next.js et Express exécutés sur la machine hôte. Prérequis : WSL 2 pour Docker Desktop sous Windows.
- Styles : Sass avec CSS Modules, sans framework CSS.
  - Raisons : meilleure démonstration de la CP3 ; fidélité à une charte sobre ; CSS limité au nécessaire (éco-conception) ;
    pas de conflit de classes entre composants.
  - Alternative écartée : Bootstrap (moins de CSS personnel, dépendance React-Bootstrap, rendu générique, poids du CSS).
  - Conséquences : création en premier d'une base commune (variables CSS issues de la charte, composants réutilisables :
    bouton, champ de formulaire, carte, tableau, boîte de dialogue) ; recours aux éléments HTML natifs accessibles
    (`<dialog>`, `<details>`).
- Authentification (sessions ou jetons) : décidée dans l'issue #4 (architecture).

### Issue #4 — Architecture logicielle (29/09/2026)

#### Décision : domaine unique pour Next.js et l'API

- Règle : pages servies sur `/...` par Next.js, données servies sur `/api/...` par Express ; aiguillage par un reverse proxy
  en production et par les `rewrites` de Next.js en développement ; appels internes directs de Next.js vers l'API pour le rendu serveur.
- Raisons : cookies de session sans configuration inter-domaines ; aucune configuration CORS (source d'erreurs de sécurité en moins).
- Alternative écartée : API sur un domaine ou un port distinct, appelée directement par le navigateur.

#### Décision : stratégie de rendu

- Rendu serveur : accueil, résultats, fiche produit, pages légales (référencement).
- Rendu client : filtres, tri, sélection, comparateur ; espace membre et back-office exclus de l'indexation.
- Filtres et sélection de comparaison inscrits dans l'URL : partage par lien, bouton « Retour » fonctionnel, rendu serveur des bons résultats.

#### Décision : sessions côté serveur stockées dans MySQL

- Mesures : cookie `httpOnly`, `Secure` (production), `SameSite=Lax` ; vérification de l'en-tête `Origin` sur les requêtes
  de modification ; nouvel identifiant de session à la connexion ; session supprimée à la déconnexion et à la suppression du compte ;
  hachage Argon2id ; limitation des tentatives de connexion ; message d'erreur générique.
- Raisons : révocation immédiate ; identifiant illisible par JavaScript ; complexité faible ; pas de service supplémentaire.
- Alternative écartée : JWT (révocation difficile, exposition en `localStorage`, adapté à plusieurs services ou applications mobiles).
- Principe : la sécurité est vérifiée par l'API, jamais seulement par l'interface.

#### Décision : API en couches, en programmation orientée objet

- Couches : routes, middlewares, contrôleurs, services (règles métier et transactions), calculateurs (calculs purs),
  repositories (accès aux données).
- Injection des dépendances par constructeur (tests unitaires sans base de données) ; validation des entrées avec Zod ;
  erreurs typées gérées par un middleware central (aucun détail technique renvoyé au client) ; en-têtes de sécurité avec Helmet.
- Raisons : séparation des responsabilités, testabilité, démonstration de la POO (CP7).

#### Décision : structure du dépôt

- Dossiers `api/`, `web/`, `database/`, `docs/`, `.github/` et `docker-compose.yml` à la racine ; un `package.json` par application,
  sans outil de monorepo.
- Raison : preuves de la CP5 regroupées dans `database/` ; complexité limitée.

- Livrable : `docs/architecture.md` (en anglais, schémas Mermaid).

### Issue #5 — Modèle conceptuel de données (30/09/2026)

#### Contenu

- 17 entités : catalogue (BRAND, PRODUCT_LINE, PRODUCT, PACKAGING, SPECIES, FOOD_TYPE, LIFE_STAGE, BODY_SIZE, SPECIFIC_NEED),
  composition (INGREDIENT, ADDITIVE, CONSTITUENT), prix et traçabilité (PRICE_RECORD, SELLER, DATA_SOURCE),
  utilisateurs (USER_ACCOUNT, COMPARISON).
- 19 associations : 11 « un à plusieurs », 8 « plusieurs à plusieurs » (dont 5 avec attributs portés).
- Livrables : `docs/data-model/mcd.loo`, `docs/data-model/mcd.png`, `docs/data-model/data-dictionary.md` (en anglais).

#### Décision : constituants analytiques en entité (CONSTITUENT + association PRODUCT_CONSTITUENT)

- Raisons : ajout d'un constituant sans modifier la structure de la base (ex. taurine pour les chats) ; affichage générique
  dans le comparateur.
- Alternative écartée : une colonne par constituant dans PRODUCT (structure rigide, nombreuses colonnes vides).
- Conséquences : filtres par sous-requêtes ; validation des valeurs dans l'API plutôt que par CHECK ; attribut `is_mandatory`
  pour les quatre constituants obligatoires sur l'étiquette (protéines, matières grasses, fibres, cendres).

#### Décision : « sans céréales » = déclaration du fabricant

- Raison : donnée factuelle, cohérente avec la règle de neutralité (RG-12).
- Alternative écartée : déduction à partir des ingrédients (frontière floue : quinoa, sarrasin…).

#### Décision : pas d'entité fabricant (groupe industriel)

- Raison : aucune fonctionnalité ne l'utilise ; ajout ultérieur possible sans refonte.

#### Décision : noms en anglais, identifiants `<entité>_id`

- Raisons : cohérence avec le code ; génération directe du script SQL ; clés étrangères aux noms explicites.
- Mots réservés ou ambigus de MySQL évités (`range`, `rank`, `user`, `source`, `value`, `type`, `format`).
- Entités en majuscules dans le MCD (convention Merise) ; tables en minuscules dans le script SQL.

#### Choix de conception

- Produit relié à la marque par sa gamme uniquement (pas de redondance, troisième forme normale).
- Code EAN porté par le format (un code-barres par taille de sac).
- Prix au kilo non stocké (calculé, RG-05).
- Composition conservée sous deux formes : texte de l'étiquette (fidélité) et liste normalisée (filtres).
- Types : DECIMAL pour les prix et les valeurs nutritionnelles (valeurs exactes), poids en grammes entiers, EAN en texte.
- Règles non exprimables dans le MCD, vérifiées par l'API : 2 à 4 produits par comparaison (RG-13), conditions de publication
  (RG-10), cohérence des stades de vie et gabarits avec l'espèce du produit.

#### Erreurs initiales et corrections

- Contrainte UNIQUE cochée sur des attributs non uniques (ex. `role`, `category`, `net_weight_g`) :
  une seule valeur aurait été autorisée par table. Corrigé après relecture du dictionnaire des données.
- `amount` initialement en DECIMAL(6,3) (999,999 au maximum, insuffisant pour les valeurs en mg/kg) : passé en DECIMAL(10,3).
- Unicité par marque (gamme) ou par espèce (stade de vie, gabarit) : non exprimable par une case UNIQUE, reportée au MLD (issue #6).

### Issue #6 — Modèle logique de données (01/10/2026)

#### Contenu

- MLD généré par Looping : 25 tables (17 entités, 8 tables de liaison).
- Règles de passage : chaque entité devient une table ; association « un à plusieurs » → clé étrangère du côté (1,1) ;
  association « plusieurs à plusieurs » → table de liaison à clé primaire composée, avec ses attributs portés.
- Colonne technique `product.version` ajoutée (verrou optimiste, RG-18) ; MCD réexporté.
- Livrables : `docs/data-model/mld.png` ; section « Logical data model » du dictionnaire des données
  (schéma relationnel, unicités, CHECK, clés étrangères, index).
  - Fichier Looping renommé en `mcd.loo` (commité par erreur sous le nom `Looping1.loo` lors de l'issue #5).

#### Décisions

- Unicités composées : gamme par marque, stade de vie et gabarit par espèce, rang d'un ingrédient par produit.
- Listes de valeurs en VARCHAR + CHECK plutôt qu'en ENUM (tri par ordre de déclaration, type propre à MySQL).
  Table de référence écartée (excessive pour trois valeurs).
- `comparison_product.display_order` limité de 1 à 4 : maximum de la RG-13 garanti par la base.
- Suppression : RESTRICT pour les référentiels et les éléments en usage, CASCADE pour les données dépendantes
  (formats, prix, sources, liens) et pour les données d'un compte supprimé (RG-17).
- Un produit présent dans des favoris ou des comparaisons ne peut pas être supprimé, seulement archivé (cohérence avec la RG-11).
- Trois index ajoutés pour des requêtes identifiées ; index des clés étrangères créés automatiquement par InnoDB.

#### Constat

- Script SQL de Looping non exécutable tel quel sous MySQL : types génériques (COUNTER, LOGICAL), noms en majuscules,
  aucune règle de suppression, aucun CHECK ni unicité composée.
- Script physique à écrire et tester dans le milestone M2, une fois MySQL disponible dans Docker. Le script de Looping
  n'est pas versionné.

  ### Issue #7 — Rôle du NoSQL et flux d'import (05/10/2026)

#### Décision : MongoDB stocke les réponses brutes de l'API Open Pet Food Facts

- Raisons : documents volumineux, imbriqués et à structure évolutive (nouvelle structure des valeurs nutritionnelles en API v3.5) ;
  traçabilité de ce que disait la source à une date donnée (RG-08, RG-19) ; transformation rejouable sans nouvel appel
  (limites de débit) ; séparation entre données externes non vérifiées et données de référence vérifiées.
- Alternatives écartées : colonne JSON dans MySQL (possible et plus simple, mais sans séparation des données ni démonstration
  de la partie NoSQL de la CP6) ; journal des modifications des administrateurs (sans lien avec la problématique des données).
- Accès : pilote officiel MongoDB, encapsulé dans une classe `ImportRepository`. Mongoose écarté (impose un schéma aux documents ;
  validation déjà assurée par Zod). Validation `$jsonSchema` des métadonnées dans MongoDB.

#### Décision : flux d'import

- Vérification du code-barres (format, clé de contrôle, absence de doublon) avant tout appel externe.
- Appel de l'API v3 avec sous-version fixée, User-Agent identifié, délai maximal et gestion des erreurs (inconnu, indisponible,
  limite de débit, produit non destiné aux animaux).
- Réponse brute stockée dans MongoDB, puis formulaire pré-rempli ; création du produit en brouillon non vérifié, dans une
  transaction MySQL, après que l'administrateur a complété la gamme, l'espèce et le type d'aliment.
- Photos non importées. Tests automatisés sur des réponses enregistrées, sans appel à l'API.
- US-20 (issue #32) mise à jour : produit pré-rempli puis créé après validation (les clés étrangères obligatoires de `product`
  empêchent une création automatique).

#### Constats sur les données

- Règles de l'API : v2 dépréciée, v3 recommandée ; 15 lectures par minute et par IP ; User-Agent obligatoire ;
  aucune garantie d'exactitude ; licences ODbL (base), DbCL (contenus), CC BY-SA (images).
- Réponse réelle analysée (Royal Canin, code-barres 3182550846127) : complétude de 35 %, ni ingrédients ni valeurs nutritionnelles,
  nom uniquement en français, dernière modification en octobre 2022.
- Sur les pages web, les pourcentages affichés à côté des constituants sont souvent des moyennes de catégorie, et non les valeurs du produit.
- Conséquence : Open Pet Food Facts fournit surtout l'identification des produits ; la saisie manuelle à partir des étiquettes
  officielles reste la source principale des données.

#### Erreur initiale et correction

- Une humidité de 40,81 % avait d'abord été lue comme une valeur du produit ; il s'agissait de la moyenne de la catégorie
  « nourriture pour chiens » (pâtées comprises). Corrigé après comparaison de plusieurs fiches et analyse de la réponse de l'API.

- Livrable : `docs/data-import.md` (en anglais).

### Issue #8 — Contrat de l'API REST (05/10/2026)

#### Décisions

- Pas de version dans l'URL : un seul client, déployé avec l'API.
- Erreurs au format standard RFC 9457 (Problem Details), avec un code lisible par le programme et la liste des champs invalides ;
  aucun détail technique renvoyé.
- Codes HTTP : 400 pour une donnée invalide, 422 pour une règle métier non respectée (ex. RG-10), 409 pour un conflit
  (unicité, élément en usage, modification concurrente `VERSION_CONFLICT`).
- Pagination par numéro de page (20 par défaut, 50 au maximum) ; tri `?sort=` avec `-` pour l'ordre décroissant.
- Champs JSON en camelCase, colonnes en snake_case ; slugs pour les pages indexées, identifiants numériques ailleurs.
- Filtres combinés (ET) ; plages de constituants `range=<code>:<min>:<max>` ; exclusions d'ingrédients, d'additifs et de groupes
  fonctionnels.
- Suppression de compte par `POST /api/me/deletion` (le corps d'une requête DELETE n'a pas de sens défini en HTTP).
- Calculs (prix au kilo, matière sèche, relevé ancien) effectués par l'API, jamais par l'application Next.js.
- Spécification OpenAPI à rédiger pendant le développement, en parallèle du code.

#### Évolution du modèle de données

- Ajout de `constituent.code` (VARCHAR(30), obligatoire, unique) : identifiant technique stable nécessaire à la RG-07
  (humidité), au tri (US-04) et aux filtres par plage. Le nom affiché ne peut pas servir d'identifiant (fragile en cas de correction).
- MCD, MLD et dictionnaire des données mis à jour.

- Livrable : `docs/api-contract.md` (en anglais).

### Issue #9 — Charte graphique (08/10/2026)

#### Décision : palette « sauge et ardoise » (direction A)

- Une seule couleur de marque (vert sauge), gris neutres, fonds clairs.
- Raisons : sobriété demandée ; le vert sauge est une couleur de marque, pas d'évaluation.
- Alternative écartée : palette « encre et ambre » (plus contrastée, mais l'ambre attire fortement l'œil).
- Règle de neutralité (RG-12) : aucun code vert/rouge sur les valeurs des produits ; écarts signalés par le gras et un repère
  neutre ; rouge réservé aux erreurs de formulaire.
- Contrastes calculés pour chaque combinaison (formule WCAG) : texte ≥ 4,5:1, éléments d'interface ≥ 3:1.
- Thème clair uniquement dans le MVP.

#### Décision : police Source Sans 3

- Raisons : humaniste et chaleureuse tout en restant sérieuse ; très lisible en tableau ; chiffres de largeur fixe pour aligner
  les valeurs du comparateur ; hébergée avec le site via `next/font` (aucun appel des visiteurs vers Google, RGPD).
- Alternatives étudiées : Atkinson Hyperlegible Next, Inter, Nunito Sans, DM Sans, Lexend, Figtree, Public Sans.
- Deux graisses (400 et 600), tailles en rem (respect du réglage de taille du navigateur).

#### Erreur initiale et correction

- Bordure des champs proposée en #8A948F : 3,13:1 sur blanc, mais 2,99:1 sur le fond de page (sous le seuil de 3:1).
  Remplacée par #7F8984 (au moins 3,24:1 sur les trois fonds). Enseignement : vérifier un contraste sur tous les fonds
  où la couleur apparaît.

  #### Réalisation dans Figma

- Variables : 16 couleurs (collection « Colors »), 8 espacements (« Spacing »), 2 rayons (« Radius ») ; 7 styles de texte.
  Les éléments du guide de style sont liés aux variables, et non saisis en valeurs fixes.
- Organisation du fichier imposée par le forfait gratuit (3 pages maximum) : « Charte et composants », « Wireframes »,
  « Maquettes », avec des sections Mobile et Desktop à l'intérieur des pages.

#### Décision : pas de maquettes tablette

- Raisons : le référentiel demande des maquettes web et mobile ; dessiner un troisième format alourdirait le travail
  sans apport pour l'évaluation.
- Conséquence : maquettes mobile (375 px) et desktop (1 440 px) ; le comportement intermédiaire (points de rupture à 600,
  900 et 1 200 px) sera démontré sur le site réel.
- Rôles de couleur distincts à valeur identique (`primary-hover` et `primary-strong`) : nommage par rôle, pour pouvoir
  les faire évoluer séparément.

- Livrables : `docs/visual-identity.md` (en anglais, variables CSS incluses), guide de style Figma exporté
  (`docs/design/style-guide.png`).

  ### Issue #10 — Wireframes (10/10/2026 au 25/10/2026)

#### Contenu

#### Contenu

- 26 wireframes en niveaux de gris, avec de vrais libellés et des annotations numérotées :
  - public, mobile et desktop (22 cadres) : E1 Accueil, E2 Résultats, E3 Fiche produit, E4 Comparateur, E5a Connexion,
    E5b Inscription, E5c Mot de passe oublié, E5d Nouveau mot de passe, E6 Espace membre, E6b Confirmation de suppression,
    E6c Mes informations ;
  - public, mobile uniquement (1 cadre) : E2b Panneau des filtres ;
  - back-office, desktop uniquement (3 cadres) : E7 Liste des produits, E8 Formulaire produit, E9 Import par code-barres.
- Formats : mobile 393 px (remplace les 375 px indiqués à l'issue #9 ; tests à partir de 360 px pendant le développement) ;
  desktop 1 440 px, grille de 12 colonnes, contenu limité à 1 200 px.
- Annotations : toutes sur les écrans mobiles ; sur les écrans desktop, uniquement celles qui leur sont propres.
- Livrables : `docs/design/wireframes/` (26 images), `docs/design/annotations-wireframes.md`.

#### Décisions de conception

- Nom du site conservé : « comparateur-croquettes » ; domaines `.fr` et `.com` non enregistrés d'après les registres (RDAP).
- Pas de menu burger : en-tête à deux actions (« Comparer (n) » et compte), libellé du compte visible en desktop.
- Bouton « Favori » visible pour les visiteurs ; un clic mène à la connexion puis ramène à la page.
- Filtres : panneau dédié en mobile (E2b), avec bouton « Afficher n résultats » ; colonne permanente en desktop, avec
  application immédiate de chaque filtre.
- Comparateur : colonne des critères fixe et défilement horizontal en mobile ; quatre produits côte à côte et ligne des noms
  fixe en desktop ; valeurs extrêmes en gras avec repères ▲ ▼ sans couleur, expliqués par une légende (RG-12).
- Fiche produit en desktop : tableau des prix en pleine largeur ; constituants et composition côte à côte.
- Noms des constituants identiques sur tous les écrans (« Protéines », « Matières grasses », « Cellulose », « Cendres »…).
- Back-office : barre latérale à six sections ; gabarit commun à toutes les listes ; actions proposées selon l'état du produit.
- « Publier » n'apparaît que si les conditions de la RG-10 sont remplies (E7 et E8) ; dans le formulaire, un encadré liste
  les conditions de publication manquantes (US-21).
- Deux niveaux d'exigence : l'astérisque signale les champs obligatoires pour enregistrer ; un brouillon peut être incomplet
  (indispensable pour les produits importés, RG-19).

#### Décision : sources des données produit limitées aux sites officiels des marques

- Constat : pour un même produit, Zooplus affichait 1,6 % de cellulose et 7,6 % de cendres, contre 1,3 % et 7,5 % sur le site
  officiel.
- Conséquence : les sites des revendeurs servent uniquement aux relevés de prix.

#### Évolutions du périmètre détectées pendant les wireframes

- US-23 (modifier l'adresse e-mail), US-24 (modifier le mot de passe) et RG-21 : manque repéré en dessinant l'espace membre ;
  ajoutées au MVP (milestone M7). Raisons : droit de rectification (RGPD) ; changement de mot de passe exigé par les bonnes
  pratiques de sécurité (OWASP ASVS).
- US-25 (réinitialiser le mot de passe par e-mail, anciennement US-C2) et RG-22 : passée au MVP (milestone M3). Raison : sans
  elle, un membre ayant oublié son mot de passe perd l'accès à son compte.
  - Lien à usage unique, valable 1 heure ; jeton stocké sous forme d'empreinte SHA-256 ; réponse identique que l'adresse
    existe ou non ; fermeture de toutes les sessions après réinitialisation.
  - Nouvelle entité PASSWORD_RESET_TOKEN : 18 entités et 26 tables.
  - Deux routes d'API ; e-mails capturés par un serveur de test local en développement ; fournisseur d'envoi de production
    choisi au déploiement.
- Documents mis à jour : expression des besoins (v1.3), MCD, MLD, dictionnaire des données, contrat d'API, architecture ;
  issues créées (US-23, US-24) et mise à jour (US-25).

#### Erreurs initiales et corrections

- Pagination incohérente avec le nombre de résultats : corrigée (E2 : 24 résultats, 2 pages ; E7 : 43 produits, 3 pages),
  avec l'annotation « extrait : 20 produits par page ».
- Cas « Prix non disponible » envisagé, puis écarté : impossible pour un produit publié, qui a au moins un relevé de prix (RG-10).
- Exigences d'enregistrement et de publication d'abord confondues dans le formulaire produit : séparées.
- Fichier de sauvegarde automatique de Looping (`mcd.lo1`) versionné par erreur : retiré du dépôt et ignoré (`*.lo[0-9]`).
- Création d'issue en ligne de commande échouée : variable PowerShell vide après un texte multiligne mal terminé.
  Solution : contenu de l'issue dans un fichier transmis avec `--body-file`.

  ### Issue #11 — Maquettes et schéma d'enchaînement (25/10/2026 au 14/11/2026)

#### Contenu

- Bibliothèque de composants Figma : 9 composants de base (Button, TextField, Select, Checkbox, Tag, Chip, Alert,
  FilterSection, NavItem) et 10 composants composés (ProductCard, Header, Footer, Pagination, SegmentedControl, Dialog,
  TableCell, CompareBar, AdminSidebar, Brand). Noms et propriétés en anglais, identiques aux futurs composants React.
- 14 maquettes : E1 à E4 en mobile et desktop ; E2b, E5a, E5b et E6 en mobile ; E7 et E8 en desktop.
  Les autres écrans réutilisent les mêmes composants : leurs wireframes suffisent.
- Schéma d'enchaînement des écrans en Mermaid (`docs/design/navigation-flow.md` et `.png`).
- Livrables : `docs/design/mockups/` (14 images), `components-base.png`, `components-composed.png`, `style-guide.png` mis à jour,
  `docs/design/logo/`, `docs/visual-identity.md` complété.
- Prototype cliquable Figma non réalisé : non exigé par le référentiel (maquettes et schéma d'enchaînement demandés) ;
  l'application réelle sera présentée en fonctionnement.

#### Décision : logo

- Badge illustré (portrait de Staffordshire bleu), généré par un service d'IA (OpenAI, d'après les métadonnées C2PA),
  puis vectorisé (VTracer) et optimisé (Scour) : 224 Ko.
- En-tête : badge seul en mobile (44 px), badge et nom du site en desktop. Favicon : recadrage du portrait du badge
  (16, 32, 48, 180, 192 et 512 px).
- Icône simplifiée dessinée en SVG puis abandonnée : le badge reste reconnaissable à 44 px.

#### Décisions de conception

- Icônes Lucide (licence ISC), identiques dans Figma et en React.
- Libellé « Connexion » / « Mon compte » visible en mobile, après calcul de la largeur de l'en-tête à 360 px
  (311 px utilisés sur 328 disponibles). Wireframes mobiles mis à jour en conséquence.
- Titre principal (h1) en 36 px sur tous les écrans, après test d'un nom de produit long (3 lignes à 393 px).
- Espaces entre sections : 32 px en mobile, 48 px en desktop ; titre, introduction et recherche rapprochés (proximité).
- Écrans de référence : 393 × 852 px (iPhone 16) et 1 440 × 1 024 px. Formulaires du back-office limités à 1 000 px.
- Comparateur : gras réservé aux valeurs extrêmes, toujours suivies de ▲ ou ▼ (RG-12).
- Tag (information, sans bordure) distinct de Chip (action, bordure et 44 px de haut).
- Anneau de focus unique, toujours vert, quel que soit l'élément.
- Barre de comparaison fixée en bas : marge de même hauteur ajoutée en bas de page pour ne jamais masquer la pagination
  ni le pied de page.
- Back-office : barre latérale à 8 liens ; « Publier » absent tant que la RG-10 n'est pas respectée, encadré
  « Conditions de publication manquantes » pour la US-21.
- Données d'exemple : produit réel (Royal Canin Maxi Adult) uniquement sur la fiche produit, avec sa source ; ailleurs,
  noms et marques clairement fictifs.

#### Évolution des besoins (expression des besoins v1.4)

- Connexion automatique après l'inscription (US-09).
- Retour sur la page d'origine après la connexion (US-10), avec protection contre les redirections ouvertes : seuls les
  chemins internes au site sont acceptés.
- Ajout aux favoris conservé après la connexion d'un visiteur (US-11).
- Issues #21, #22 et #23 mises à jour.

#### Difficultés et corrections

- Premier fichier « SVG » du logo : une image PNG de 4,1 Mo encapsulée, sans tracé vectoriel. Vraie vectorisation réalisée.
- Figma impose une seule position et une seule épaisseur pour toutes les bordures d'un calque : anneau de focus réalisé
  avec deux ombres sans flou, séparateur vertical des tableaux avec une ombre interne.
- Couleur de trait différente sous la colonne des critères des tableaux : détectée par analyse des pixels d'un export,
  corrigée.
- Renommage des exports refusé par PowerShell (`Rename-Item` n'écrase pas un fichier existant) : anciens fichiers
  supprimés après vérification avec `-WhatIf`.
- Mesures estimées à partir de captures réduites parfois erronées : vérification systématique sur les valeurs Figma
  ou sur des exports en taille réelle.

## 4. Mise en place du projet

### Étape 4.1 — Création du dépôt (24/09/2026)

- Dépôt public créé avec GitHub CLI : https://github.com/ad-pgn/comparateur-croquettes (branche par défaut : `main`).
- Premier commit : `.gitignore`, `README.md`, `docs/` (expression des besoins v1.1, journal de projet).
- `.gitignore` créé avant le premier `git add` : secrets (`.env`), dépendances, builds, sauvegardes de base (`backups/`),
  fichiers système et éditeur.
- Confidentialité : adresse e-mail GitHub privée (noreply) utilisée pour les commits ;
  blocage des push exposant l'adresse personnelle activé.
- README : aucune fonctionnalité présentée comme réalisée ; résumé en anglais.

### Étape 4.2 — Conventions de travail (24/09/2026)

#### Décision : GitHub Flow

- Règle : `main` toujours stable, sans commit direct ; une branche courte par issue ; fusion par pull request.
- Raisons : modèle simple adapté à un développeur seul ; traçabilité de chaque évolution par une pull request ;
  vérifications automatiques possibles avant fusion.
- Alternatives écartées : Git Flow (complexité inutile sans versions planifiées) ; commits directs sur `main` (aucune trace de revue).

#### Décision : Conventional Commits et « Squash and merge »

- Règle : messages `type(portée): description` en anglais ; un commit par pull request sur `main`.
- Raisons : historique de `main` lisible comme un journal des fonctionnalités ; détail conservé dans chaque pull request.
- Conséquences : options du dépôt limitées au « Squash and merge » ; suppression automatique des branches fusionnées.

#### Décision : répartition des langues

- Règle : code, commits, branches, pull requests et documentation technique en anglais ;
  documentation fonctionnelle en français.
- Raisons : pratique professionnelle courante ; démonstration de la compétence « anglais » ; documents d'examen en français.
- Livrables : `CONTRIBUTING.md`, `.github/pull_request_template.md`.

### Étape 4.3 — Sécurisation du dépôt (24/09/2026)

- Ruleset « Protect main » (branche par défaut) : suppression interdite, force push interdit,
  modifications uniquement par pull request (0 approbation requise : un auteur ne peut pas approuver sa propre pull request).
- Détection de secrets et protection des push contre les secrets : activées.
- Dependabot : alertes de vulnérabilités et correctifs de sécurité automatiques activés.
- Fusion : titre de la pull request imposé comme titre du commit « squash » ; liste des commits conservée dans la description.
- Wiki désactivé : documentation centralisée et versionnée dans le dépôt.
- Test : push direct d'un commit vide sur `main` refusé (erreur GH013, « Changes must be made through a pull request ») ;
  commit de test annulé en local. Capture d'écran conservée comme preuve.
- Évolution prévue : exiger la réussite de l'intégration continue avant fusion, une fois celle-ci en place.

### Étape 4.4 — Labels et milestones (24/09/2026)

#### Décision : quatre familles de labels

- Familles : `type:` (nature du travail), `area:` (partie du projet), `priority:` (MVP ou complémentaire),
  `cp1:` à `cp8:` (compétence du référentiel).
- Raisons : filtrage des issues par compétence pour construire la matrice compétence → réalisation → preuve ;
  repérage rapide du travail de sécurité et d'accessibilité.
- Conséquences : labels par défaut de GitHub supprimés ; 24 labels créés.

#### Décision : neuf milestones dans l'ordre de développement

- Milestones : M1 Design, M2 Technical foundation, M3 Authentication, M4 Catalog administration,
  M5 Search and product pages, M6 Comparison, M7 Member area, M8 Quality and delivery, M9 Exam deliverables.
- Raisons : l'authentification conditionne l'accès au back-office ; le back-office permet de saisir les données réelles
  avant de développer la consultation.
- Conséquences : aucune date d'échéance (pas de date de rendu imposée) ; ordre révisable après la conception.

### Étape 4.5 — Issues et tableau de suivi (25/09/2026)

#### Décision : issues rédigées en français

- Raisons : issues issues directement de l'expression des besoins (user stories et critères d'acceptation repris à l'identique) ;
  lisibilité pour le mentor et le jury.
- Alternative écartée : issues en anglais (cohérence avec les commits et pull requests).
- Conséquences : `CONTRIBUTING.md` mis à jour ; labels et milestones conservés en anglais.

#### Réalisation

- 40 issues créées par un script PowerShell (liste JSON + un fichier Markdown par issue), conservé hors du dépôt :
  10 tâches de conception (M1), 22 user stories MVP, 5 user stories complémentaires, 3 livrables d'examen (M9).
- Script sans effet de doublon : il ignore les issues dont le titre existe déjà ; exécution à blanc avant création.
- Chaque issue porte ses labels (type, partie, priorité, compétence) et son milestone ;
  critères d'acceptation sous forme de cases à cocher.
- Tâches du socle technique (M2) et de qualité (M8) : créées après la conception (dépendantes de la stack).
- Modèles d'issues en français (user story, tâche, bug) ; création d'issues vierges désactivée.
- GitHub Project public « comparateur-croquettes » lié au dépôt : vue Kanban (Todo / In Progress / Done) ;
  passage automatique en Done à la fermeture d'une issue ou à la fusion d'une pull request ;
  ajout automatique des nouvelles issues et pull requests.

  ### Étape 4.6 — Issues du socle technique (27/11/2026)

- 9 tâches créées pour le milestone M2 (#56 à #64), dans l'ordre de réalisation : structure du dépôt, Docker,
  script SQL, utilisateurs MySQL, API, connexion aux bases, application Next.js, linting, intégration continue.
- Création par `gh issue create` avec un fichier Markdown par issue (`--body-file`), labels et milestone.
- Le script d'import des 61 produits est rattaché au M4 (Catalog administration) : il dépend du schéma et des connexions.

## 5. Développement

### Issue #56 — Structure du dépôt (27/11/2026)

- Dossiers `api/`, `web/` et `database/` créés, chacun avec un README.
- Node.js 26 (LTS active depuis octobre 2026) fixé dans `.nvmrc`, utilisé aussi par l'intégration continue.
- `.editorconfig` (UTF-8, LF, 2 espaces) et `.gitattributes` (fins de ligne LF imposées dans le dépôt,
  pour éviter les différences dues à Windows).
- Champ `engines` des `package.json` : renseigné à leur création (#60, #62).

### Issue #57 — Environnement Docker (27/11/2026)

- `docker-compose.yml` : MySQL 9.7 (LTS), MongoDB 8.0, Adminer (administration MySQL), Mailpit (serveur SMTP de test).
- Versions d'images fixées (pas de `latest`) ; volumes nommés pour conserver les données ; contrôles de santé
  sur MySQL et MongoDB.
- Ports exposés uniquement sur `127.0.0.1` (bases inaccessibles depuis le réseau local) ; ports 3307 et 27018
  pour éviter les conflits avec XAMPP et les serveurs déjà installés sur la machine.
- Jeu de caractères `utf8mb4`, collation `utf8mb4_0900_ai_ci` (insensible aux accents et à la casse).
- Identifiants dans `.env` (ignoré par Git) ; `.env.example` commité sans secret.
- Scripts de `database/init/` exécutés automatiquement par MySQL au premier démarrage.
- MongoDB administré avec MongoDB Compass (application déjà installée) plutôt qu'avec un conteneur supplémentaire.

### Issue #58 — Script SQL du schéma physique (30/11/2026)

- `database/init/01-schema.sql` : 26 tables du MLD + table `session`, InnoDB, `utf8mb4_0900_ai_ci`,
  contraintes nommées (`pk_`, `uq_`, `ck_`, `fk_`, `idx_`), règles `ON DELETE` du dictionnaire de données.
- Script rejouable (suppression puis création des tables), exécuté automatiquement par MySQL au premier démarrage.
- Table `session` avec `user_account_id` : révocation de toutes les sessions d'un compte (réinitialisation du mot de passe,
  suppression du compte).
- Collation binaire pour `session_id` et `token_hash` : valeurs aléatoires sensibles à la casse.
- Données de référence (`02-reference-data.sql`) : espèce, type d'aliment, stades de vie, gabarits, besoins spécifiques,
  constituants (énergie comprise, en kcal/kg) et enseignes autorisées.
- Tests (`database/tests/`) : base temporaire construite deux fois, 9 contraintes vérifiées (refus attendus),
  recherche insensible aux accents, suppressions en cascade (RG-17) et refusées (RG-11).
- Aucun écart avec le MLD.

### Issue #59 — Utilisateurs MySQL et privilèges (30/11/2026)

- Principe du moindre privilège : l'API utilise `cc_app` (lecture et écriture des données uniquement) ;
  `cc_admin` (tous les droits, sur la base du projet seulement) sert aux scripts de structure et d'import ; root n'est
  utilisé que pour l'initialisation.
- Script shell `03-users.sh` plutôt que SQL : les mots de passe viennent du `.env`, jamais écrits dans le dépôt.
- `_` échappé dans le nom de la base des `GRANT` (joker MySQL) : les droits ne s'appliquent qu'à la base exacte.
- Hôte `'%'` en développement (port publié sur `127.0.0.1` uniquement) ; variable `MYSQL_USER_HOST` pour restreindre
  à l'adresse du serveur de l'API en production.
- Tests (`run-privilege-checks.sh`) : 12 vérifications ; `cc_app` ne peut ni créer, ni modifier, ni supprimer une table,
  ni lire la base `mysql`, ni créer d'utilisateur.

### Issue #60 — Squelette de l'API Express (01/12/2026)

- Express 5 (erreurs des fonctions asynchrones transmises automatiquement au gestionnaire d'erreurs), modules ES.
- Couches créées : routes, middlewares, controllers, services, calculators, repositories, errors, config.
- `createApp()` reçoit ses dépendances en paramètres (injection) : les tests construisent l'application avec des doublures.
- Configuration validée par Zod au démarrage : l'API refuse de démarrer avec une valeur invalide.
- Erreurs typées et gestionnaire central au format Problem Details (RFC 9457) ; erreur inattendue journalisée côté serveur,
  réponse 500 générique sans détail technique ; 413 ajouté au contrat pour les corps trop volumineux.
- Helmet (en-têtes de sécurité, suppression de `X-Powered-By`) ; taille des corps JSON limitée (100 ko par défaut).
- Fonctions natives de Node 26 plutôt que des dépendances : `--env-file-if-exists` (au lieu de dotenv),
  `--watch` (au lieu de nodemon).
- 14 tests (Vitest, Supertest) : santé (200, 503), en-têtes de sécurité, 404, JSON invalide, corps trop volumineux,
  erreur inattendue sans fuite d'information, erreurs de validation, configuration.

### Issue #61 — Connexion de l'API aux bases de données (01/12/2026)

- MySQL : Sequelize 6 (version stable ; la version 7 est encore en alpha) avec le pilote `mysql2`.
  27 modèles, un par table du script SQL, regroupés par domaine (`src/models/`), avec leurs associations
  (1-n et n-n via les tables de liaison). `sync()` n'est jamais appelé : le script SQL reste la source de vérité.
- Un test d'intégration compare chaque modèle à sa table (`DESCRIBE`) : noms de colonnes, types, nullabilité,
  clé primaire. Un écart entre le script SQL et les modèles fait échouer les tests.
- Colonnes `created_at` / `updated_at` : remplies par Sequelize (option `timestamps`) ; dates écrites et lues en UTC.
  Valeurs `DECIMAL` (prix, teneurs) lues comme des nombres. Hash du mot de passe exclu par défaut des lectures
  de `user_account` (portée `withPasswordHash` pour l'authentification).
- MongoDB : pilote officiel. Utilisateur applicatif avec un rôle sur mesure (`ccApp`) : lecture et écriture des
  documents de `opff_imports` uniquement. Le rôle `readWrite` prédéfini a été écarté : il permet de supprimer
  la collection et d'en créer d'autres.
- Collection `opff_imports` créée par script (`database/mongo-init/`) avec son validateur `$jsonSchema` (code-barres,
  statut, cohérence statut / produit lié, aucun champ inconnu) et ses index ; scripts rejouables.
  17 vérifications (`run-mongo-checks.sh`) : validateur, index, droits refusés.
- Connexions injectées par constructeur dans les repositories (`ConstituentRepository`, `ImportRepository`).
- `/api/health` vérifie réellement les deux bases ; chaque vérification est limitée à 3 secondes (une base injoignable
  ne bloque pas la réponse). L'API refuse de démarrer si une base est inaccessible et ferme ses connexions à l'arrêt.
- Tests : unitaires sans base (`npm test`) et d'intégration avec les bases Docker (`npm run test:integration`) :
  utilisateur connecté (pas root), droits refusés, modèles alignés, écriture puis annulation (transaction),
  validateur MongoDB, réponse 503 quand une base est arrêtée.

### Issue #62 — Squelette de l'application Next.js (01/12/2026)

- Next.js 16 (App Router, Turbopack), React 19, JavaScript ; Sass en CSS Modules, un fichier de styles par composant.
- Design tokens de `docs/visual-identity.md` traduits en propriétés personnalisées CSS (`src/styles/_tokens.scss`).
  Ajout de tokens pour la police, les graisses et les hauteurs de ligne, afin qu'aucun style ne contienne de valeur
  brute ; la charte (section 8) est mise à jour en conséquence.
- Sass utilisé pour ce que CSS ne permet pas : les points de rupture (une propriété personnalisée ne peut pas servir
  dans une media query) sont une table Sass avec un mixin `from()`.
- Source Sans 3 (400 et 600) chargée avec `next/font/google` : fichiers téléchargés à la construction et servis par
  l'application, aucune requête des visiteurs vers Google.
- Mise en page commune d'après les maquettes : lien d'évitement « Aller au contenu », en-tête (logo, « Comparer »,
  « Connexion »), pied de page (liens légaux, avertissement vétérinaire) toujours en bas de l'écran, page 404 en français.
- Logo de l'en-tête : PNG de 192 px généré à partir du SVG (231 ko, alourdi par ses métadonnées), redimensionné et
  converti par `next/image` (écoconception).
- Chemins des pages en français (`/connexion`, `/comparer`, `/mentions-legales`…), cohérents avec les annotations des
  wireframes ; exemple corrigé dans `docs/architecture.md`.
- Client d'API unique (`src/lib/api-client.js`) : URL de base (relative dans le navigateur, adresse interne côté
  serveur), JSON, erreurs Problem Details transformées en `ApiError` ; 5 tests. En développement, `/api/*` est redirigé
  vers l'API : le navigateur ne voit qu'une origine, comme en production derrière le proxy inverse.
- Option `agentRules: false` : sans elle, `next dev` écrit un fichier `AGENTS.md` (consignes pour assistants de code) dans
  le projet.
- Vérifié : `npm run build` réussit ; rendu comparé aux maquettes E1 à 1440, 393 et 360 px de large, sans défilement
  horizontal.

### Issue #63 — Linting et formatage (02/12/2026)

- Prettier partagé : un seul fichier de configuration à la racine (`.prettierrc.json`), installé dans `api/` et `web/`
  avec la même version. Choix : apostrophes simples, virgules finales, 120 caractères par ligne (le code existant
  dépassait souvent 80 caractères), fins de ligne LF (cohérent avec `.gitattributes` et `.editorconfig`).
- ESLint 10 en configuration « flat » dans les deux dossiers : règles recommandées et règles Node.js pour l'API
  (`eslint-plugin-n`), règles Next.js pour le front (React, hooks, accessibilité `jsx-a11y`, Core Web Vitals).
  `eslint-config-prettier` désactive les règles de mise en forme qui entreraient en conflit avec Prettier.
- ESLint 10 dans le front : la documentation de Next.js indique que `eslint-config-next` le prend en charge depuis la
  version 16.4, mais que certains plugins (React, `jsx-a11y`, `import`) ne le déclarent pas encore dans leurs
  dépendances : npm affiche des avertissements `ERESOLVE overriding peer dependency` à l'installation, attendus.
  Vérifié : les règles s'exécutent sans erreur sur le code du projet.
- Règle JSDoc (`eslint-plugin-jsdoc`) : commentaire obligatoire sur toute fonction, classe ou méthode exportée, noms
  de paramètres vérifiés. La langue (anglais) est contrôlée en relecture.
- Les avertissements comptent comme des erreurs (`--max-warnings 0`) : une règle d'accessibilité en avertissement
  (`jsx-a11y/alt-text`, par exemple) bloque aussi.
- Règles vérifiées sur un fichier de test volontairement fautif (JSDoc manquante, `==`, `var`, image sans `alt`)
  avant d'être appliquées au projet. Le code existant ne présentait aucune erreur ESLint ; Prettier a reformaté
  7 fichiers (longueur des lignes, tableaux Markdown des README).
- Scripts `lint`, `lint:fix`, `format`, `format:check` (ce dernier pour l'intégration continue, #64) ; extensions VS Code
  recommandées (ESLint, Prettier, EditorConfig, Vitest). Conventions décrites dans `CONTRIBUTING.md`.

### Issue #64 — Intégration continue avec GitHub Actions (02/12/2026)

- Workflow `.github/workflows/ci.yml`, déclenché sur chaque pull request vers `main` et sur chaque push sur `main`.
  Trois jobs en parallèle :
  - **API** : `npm ci`, lint, vérification du formatage, tests unitaires ;
  - **Databases** : MySQL et MongoDB démarrés avec le même `docker-compose.yml` qu'en développement, vérifications du
    schéma, des droits MySQL et MongoDB, puis tests d'intégration de l'API ;
  - **Web** : `npm ci`, lint, vérification du formatage, tests unitaires, construction de production.
- Node.js lu depuis `.nvmrc` (même version qu'en local) ; cache npm basé sur chaque `package-lock.json`.
- Sécurité du workflow : jeton en lecture seule (`permissions: contents: read`), identifiants Git non conservés après
  le clonage (`persist-credentials: false`), mots de passe des bases générés aléatoirement à chaque exécution et masqués
  dans les journaux ; aucun secret stocké dans GitHub.
- `run-schema-checks.sh` échoue désormais si le nombre d'erreurs obtenues diffère du nombre d'instructions marquées
  « must fail » : la vérification, auparavant lue à l'œil, est automatisable. Testé dans les deux sens (contrôle valide :
  9 erreurs attendues ; contrôle volontairement faussé : échec).
- Une exécution annulée par un nouveau push sur la même branche libère les ressources (`concurrency`).
- Badge de statut ajouté en tête du README.

### Protection de `main` : intégration continue obligatoire (02/12/2026)

- Suite de l'étape 4.3 : les trois jobs (`API`, `Databases`, `Web`) sont ajoutés comme vérifications obligatoires
  (« Require status checks to pass ») dans le ruleset « Protect main ».
- Conséquence : une pull request dont le lint, un test ou la construction échoue ne peut pas être fusionnée.
- Test (PR #64) : commit volontairement fautif (`==` au lieu de `===`, JSDoc manquante) → job **API** en échec,
  **Databases** et **Web** réussis ; bouton de fusion bloqué (« Required statuses must pass »). Commit annulé avec
  `git revert` → les trois jobs repassent au vert, fusion de nouveau possible. Capture d'écran conservée comme preuve.
- Durées observées : API environ 15 s, Databases environ 50 s (démarrage de MySQL et MongoDB compris), Web environ 25 s.

### Issue #76 — Validation des requêtes et vérification de l'origine (03/12/2026)
- Middleware `validate({ body, params, query })` : schémas Zod appliqués avant le contrôleur ; toutes les erreurs de
  toutes les parties de la requête sont renvoyées en une fois (400 `VALIDATION_ERROR`, liste des champs). Les valeurs
  validées et converties sont placées dans `req.validated` : Express 5 ne permet plus de remplacer `req.query`, et le
  contrôleur ne lit ainsi jamais la requête brute.
- Champs et paramètres inconnus refusés (`z.strictObject`) : un champ `role: "admin"` glissé dans une inscription est
  rejeté au lieu d'être ignoré silencieusement (protection contre l'affectation de masse).
- Middleware `requireSameOrigin` : toute requête `POST`, `PUT`, `PATCH` ou `DELETE` dont l'en-tête `Origin` est absent ou
  différent de l'origine de l'application (`APP_ORIGIN`) reçoit 403 `FORBIDDEN_ORIGIN`. Placé avant la lecture du corps :
  une requête d'un autre site est refusée sans être analysée. Les navigateurs envoient toujours `Origin` sur ces
  méthodes et une page ne peut pas le modifier ; c'est la seconde couche contre le CSRF, après le cookie `SameSite=Lax`.
- `APP_ORIGIN` validée au démarrage : origine http(s) sans chemin, barre oblique finale retirée.
- 17 tests ajoutés (35 tests unitaires au total) : valeurs converties, valeurs par défaut, erreurs multiples, champs
  inconnus, corps absent ; requêtes sans origine, d'un autre site, d'un autre port, pour chaque méthode ; lecture non
  concernée.

### Issue #77 — Sessions serveur et contrôle d'accès (03/12/2026)
- `express-session` avec un stockage MySQL écrit pour le projet (`SessionStore`), à partir du modèle `Session` existant,
  plutôt qu'un paquet tiers : la colonne `user_account_id` permet de fermer toutes les sessions d'un membre en une
  requête (changement ou réinitialisation du mot de passe, suppression du compte).
- Cookie `cc_session` : `HttpOnly`, `SameSite=Lax`, `Secure` en production ; nom neutre (le nom par défaut
  `connect.sid` révèle la technologie). Aucun cookie pour un visiteur anonyme (`saveUninitialized: false`) :
  rien à déclarer au titre des traceurs, et pas de sessions vides en base.
- Expiration après 24 h sans activité (`SESSION_TTL_HOURS`), prolongée à chaque requête (`rolling`) ; sessions expirées
  refusées à la lecture et supprimées toutes les 15 minutes.
- Nouvel identifiant de session à l'ouverture (`regenerate`) contre la fixation de session ; à la fermeture, session
  supprimée en base et cookie effacé.
- `requireAuth` (401) et `requireRole('admin')` (401 ou 403), appliqués par l'API à chaque requête.
- Clé de signature `SESSION_SECRET` (32 caractères minimum, vérifiée au démarrage) ; générée aléatoirement à chaque
  exécution de l'intégration continue. En production, `trust proxy` pour détecter le HTTPS derrière le proxy inverse.
- Choix : rôle conservé dans la session (pas de lecture de la base à chaque requête). Contrepartie : toute modification
  du rôle ou des identifiants ferme les sessions du membre.
- Tests : 10 tests unitaires (accès refusé ou accordé selon le rôle, attributs du cookie, `Secure` derrière un proxy
  HTTPS, identifiant renouvelé à la connexion, accès impossible avec l'ancien cookie après déconnexion) et 7 tests
  d'intégration du stockage MySQL (persistance après redémarrage, remplacement, expiration, prolongation, suppression,
  fermeture de toutes les sessions d'un membre sauf la session en cours, nettoyage).

### Issue #78 — Hachage Argon2id et règle RG-15 (03/12/2026)
- RG-15 arrêtée : 12 à 128 caractères, avec au moins une majuscule, une minuscule, un chiffre et un caractère spécial
  (exemple 1 de la recommandation CNIL n° 2022-100). Alternatives écartées : 14 caractères sans caractère spécial
  obligatoire, phrase de passe de 7 mots (équivalentes en entropie, moins proches des « 12 caractères » déjà écrits).
  Expression des besoins passée en version 1.6.
- Règle écrite une seule fois dans `shared/password-policy.js` (sans dépendance), utilisée par l'API (schéma Zod) et par
  l'application web (vérification immédiate dans les formulaires). Chaque condition a un identifiant, un libellé en
  français pour l'interface et un message en anglais pour les erreurs de l'API. Longueur comptée en caractères, pas
  en octets : une lettre accentuée ou un emoji compte pour un.
- Partage sans outil de monorepo : import par chemin relatif ; `turbopack.root` de Next.js élargi à la racine du dépôt
  (sinon Next.js refuse d'importer un fichier hors de `web/`) ; `shared/` vérifié par le lint, le formatage et les tests
  de l'API (ESLint 10 cherche sa configuration à côté de chaque fichier : `shared/eslint.config.js` reprend celle de
  l'API). Alternative écartée : espaces de travail npm, qui auraient remplacé les deux `package-lock.json` et modifié
  l'intégration continue pour un seul fichier partagé.
- `PasswordService` : Argon2id avec la première configuration recommandée par l'OWASP (19 Mio de mémoire, 2 itérations,
  parallélisme 1), environ 30 ms par hachage ; empreinte au format PHC (algorithme, paramètres et sel aléatoire inclus) ;
  `needsRehash` pour renforcer les paramètres plus tard sans invalider les comptes existants.
- Paquet `argon2` : binaires précompilés inclus (Windows, Linux, macOS), aucun script d'installation nécessaire.
- Deux schémas : nouveau mot de passe (RG-15) et mot de passe saisi à la connexion (simple limite de taille : un ancien
  mot de passe ne respecte pas forcément une règle plus récente).
- Tests : 18 tests de l'API (règle valide et invalide condition par condition, caractères accentués et emojis, format
  des erreurs, empreinte Argon2id, sel aléatoire, vérification, empreinte malformée, détection d'anciens paramètres)
  et 2 tests du web (même règle, libellés en français).

### Issue #81 — Composants de formulaire (03/12/2026)
- Composants de la bibliothèque : `Button` (principal, secondaire, danger ; lien en forme de bouton ; état de
  chargement), `TextField`, `PasswordField`, `Checkbox`, `Alert` ; styles en CSS Modules à partir des tokens, cibles
  de 44 px.
- Accessibilité : libellé visible relié au champ ; aide et erreur reliées par `aria-describedby` ; `aria-invalid` sur
  un champ en erreur ; erreur signalée par une icône et un texte, jamais par la seule couleur ; case à cocher native
  restylée (clavier et lecteurs d'écran conservés).
- `PasswordField` : bouton « Afficher » / « Masquer » (nom accessible « Afficher le mot de passe », qui contient le texte
  visible) ; liste des conditions RG-15 mise à jour pendant la saisie, avec la règle partagée avec l'API ; état de
  chaque condition donné par une icône et un texte masqué (« respecté », « non respecté »).
- `ErrorSummary` ajouté à la bibliothèque : récapitulatif des erreurs en haut du formulaire, qui reçoit le focus à chaque
  envoi ; chaque erreur est un lien qui place le focus dans le champ concerné.
- `toFormErrors` : l'API répond en anglais, l'interface n'affiche que du français. Chaque formulaire fournit ses messages
  par champ et par code d'erreur (`EMAIL_ALREADY_USED` sous le champ e-mail, par exemple) ; une erreur inconnue donne un
  message générique, jamais le texte technique de l'API ; serveur injoignable et trop de tentatives ont leur message.
  7 tests.
- Page de développement `/dev/composants` (404 en production, non indexée) : vérification visuelle et au clavier.
  Contrôlé dans un navigateur : focus sur le récapitulatif après l'envoi, saisies conservées, `aria-invalid` et
  `aria-describedby` présents, lien du récapitulatif qui place le focus dans le champ, bouton « Afficher » fonctionnel.

### Issue #21 — US-09 Créer un compte (03/12/2026)
- API : `POST /api/auth/register` (201, compte renvoyé sans empreinte, en-tête `Location`) et `GET /api/auth/me`.
  Couches : route → `validate(registerSchema)` → `AuthController` → `AuthService` → `UserRepository` ; hachage
  Argon2id ; date d'acceptation de la politique de confidentialité enregistrée ; session ouverte aussitôt (nouvel
  identifiant), le membre est donc connecté dès l'inscription.
- Adresse e-mail enregistrée sans espaces et en minuscules : `Membre@Exemple.fr` et `membre@exemple.fr` désignent le
  même compte. Doublon refusé en 409 `EMAIL_ALREADY_USED`, y compris si deux inscriptions arrivent en même temps :
  l'index unique de la base est le dernier rempart (erreur convertie par le repository).
- Champ inconnu refusé : impossible de s'inscrire avec `role: "admin"` (RG-15).
- Limite assumée : le message « adresse déjà utilisée » révèle qu'un compte existe (énumération), car la maquette
  E5b le prévoit pour aider l'utilisateur. Le risque est réduit par la limitation des tentatives (#79) ; l'alternative
  (toujours répondre « vérifiez vos e-mails ») suppose une confirmation par e-mail, hors du périmètre du MVP.
- Front : page `/inscription` d'après la maquette E5b (fil d'Ariane, confirmation du mot de passe, liste des règles
  RG-15, lien vers la politique de confidentialité signalé « nouvel onglet ») ; vérification avant envoi avec les mêmes
  règles que l'API ; erreurs de l'API traduites en français sous chaque champ ; saisies conservées.
- Page `/mon-compte` minimale (non indexée) : l'API décide si le visiteur est connecté (`GET /api/auth/me`) ; sans
  session, redirection vers `/connexion?retour=/mon-compte` (page créée avec US-10). Favoris et comparaisons : M7.
- Tests : 8 tests d'API avec un repository en mémoire (création, connexion automatique, minuscules, doublon quelle que
  soit la casse, champs invalides, rôle refusé, origine étrangère, `me` sans session et compte supprimé), 2 tests
  d'intégration MySQL (empreinte Argon2id, session enregistrée avec l'identifiant du membre, doublon) et 7 tests de la
  vérification côté web. Parcours complet vérifié dans un navigateur : erreurs, inscription, arrivée sur l'espace
  membre, cookie `HttpOnly` et `SameSite=Lax`, doublon affiché sous le champ, redirection sans session.
- Reste pour US-10 : l'en-tête affiche encore « Connexion » une fois connecté (il dépendra de la session).

### Issue #79 — Limitation des tentatives répétées (04/12/2026)
- `express-rate-limit` 8, encapsulé dans `createRateLimiter` : au-delà de la limite, 429 `TOO_MANY_REQUESTS` au format
  Problem Details, avec l'en-tête `Retry-After` (secondes à attendre) et les en-têtes `RateLimit` du brouillon IETF.
- Limites prêtes pour toutes les routes sensibles (`createRateLimits`), appliquées au fil de leur création :
  inscription 10 par heure ; connexion 10 échecs par 15 minutes, comptés par adresse IP et adresse e-mail saisie
  (une connexion réussie ne compte pas, la casse de l'adresse ne donne pas de tentatives en plus) ; demande de
  réinitialisation 5 par heure ; changement d'identifiants 10 par 15 minutes. Appliquée dès maintenant à
  l'inscription, ce qui limite l'énumération des comptes signalée pour US-09.
- La limite est vérifiée avant la validation : une requête invalide compte aussi, et aucun hachage n'est lancé pour
  une requête bloquée (un hachage Argon2id coûte 19 Mio de mémoire).
- Client identifié par son adresse IP ; une adresse IPv6 par son réseau /56, pour qu'une machine ne puisse pas changer
  d'adresse et recommencer. En production, `trust proxy` donne l'adresse réelle derrière le proxy inverse.
- Choix et limite : compteurs en mémoire, suffisants pour une seule instance de l'API ; ils repartent de zéro au
  redémarrage, et plusieurs instances demanderaient un stockage partagé (Redis), non prévu. Chaque application de test
  a ses propres compteurs.
- Côté web, le message « Trop de tentatives. Patientez quelques minutes avant de réessayer. » existait déjà (#81).
- 5 tests : 429 avec `Retry-After` et format Problem Details, remise à zéro après la fenêtre, comptage des seuls
  échecs, comptage par adresse quelle que soit la casse, 11e inscription refusée dans l'heure.

### Issue #22 — US-10 Se connecter et se déconnecter (04/12/2026)
- API : `POST /api/auth/login` (limite de 10 échecs par 15 minutes, validation, vérification de l'empreinte, nouvelle
  session) et `POST /api/auth/logout` (membre uniquement, session supprimée en base et cookie effacé).
- Message générique : adresse inconnue et mot de passe faux donnent exactement la même réponse (401
  `INVALID_CREDENTIALS`). Une empreinte est aussi vérifiée quand l'adresse est inconnue, pour que le temps de
  réponse ne la révèle pas non plus (attaque temporelle).
- La règle RG-15 ne s'applique pas à la connexion : un mot de passe plus ancien doit rester utilisable. Une empreinte
  créée avec des réglages plus faibles est remplacée au moment de la connexion (`needsRehash`), le seul moment où le
  mot de passe est connu.
- Retour après connexion : paramètre `?retour=`, n'accepte que les chemins du site (`safeReturnPath`). Refusés :
  `https://…`, `//site`, `/\site`, caractères de contrôle (un navigateur ignore la tabulation de `/\t/site`),
  `javascript:` ; à défaut, espace membre. Le lien « Connexion » de l'en-tête transmet la page en cours.
- En-tête : « Mon compte » pour un membre connecté, « Connexion » sinon. État de session partagé par un contexte React
  (`AuthProvider`) alimenté par `GET /api/auth/me`, plutôt que par une lecture du cookie côté serveur, qui aurait rendu
  toutes les pages dynamiques : elles restent générées une seule fois (écoconception). L'API reste seule juge :
  ce contexte n'adapte que l'affichage.
- Espace membre renommé « Mon compte » (maquette E6) : section « Mes informations » et bouton « Se déconnecter ».
  Après déconnexion : retour à l'accueil, en-tête « Connexion », espace membre de nouveau redirigé vers la connexion.
  Pages de connexion et d'inscription redirigées vers l'espace membre si le membre est déjà connecté.
- Tests : 11 tests d'API (connexion, casse de l'adresse, réponse identique adresse inconnue / mot de passe faux,
  empreinte vérifiée dans les deux cas, nouvel identifiant de session, ancien mot de passe accepté, empreinte
  renforcée, champs invalides, 429 après 10 échecs sans compter les réussites, déconnexion puis cookie inutilisable,
  401 et 403), 1 test d'intégration MySQL (session créée puis supprimée) et 19 tests web (`safeReturnPath`,
  `loginPath`, `validateLogin`). Parcours complet vérifié dans un navigateur, y compris une tentative de redirection
  vers `//site-malveillant.example`, ramenée sur l'espace membre.

### Issue #80 — Envoi d'e-mails (04/12/2026)
- Nodemailer 10 avec un transport SMTP configuré par l'environnement (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
  identifiants facultatifs, `MAIL_FROM`). En développement, Mailpit capture tous les e-mails (http://localhost:8025) :
  aucun e-mail réel n'est envoyé. Le fournisseur de production sera choisi au déploiement (M8).
- `EmailService` injecté par constructeur : un échec d'envoi ne remonte jamais à l'utilisateur ; il est journalisé
  sans le destinataire ni le contenu (adresse personnelle, lien secret) et signalé par la valeur de retour.
- Modèle « Réinitialisation de votre mot de passe » en français : version texte et version HTML simple, sans image,
  police ni feuille de style chargée depuis Internet (bloquées par de nombreuses messageries, et moyen de savoir qui
  ouvre l'e-mail). Lien affiché en clair sous le bouton, valeurs insérées échappées.
- Liens construits uniquement à partir de `APP_ORIGIN` (`appLink`), jamais à partir d'un en-tête de la requête : sinon
  un attaquant pourrait faire envoyer à un membre un lien de réinitialisation vers son propre site (injection
  d'en-tête `Host`).
- Commande `npm run mail:test -- adresse` pour vérifier les réglages SMTP ; Mailpit ajouté au job « Databases » de
  l'intégration continue.
- Tests : 9 tests unitaires (envoi avec l'expéditeur configuré, échec journalisé sans données personnelles, liens
  internes uniquement, contenu en français, échappement, aucune ressource externe, réglages SMTP) et 1 test
  d'intégration qui lit l'e-mail reçu par Mailpit avec son API (sujet, expéditeur, lien dans les deux versions).

### Issue #36 — US-25 Réinitialiser son mot de passe (04/12/2026)
- API : `POST /api/auth/password-reset` (5 demandes par heure) et `POST /api/auth/password-reset/confirm` (10 par
  15 minutes), service dédié `PasswordResetService` et `PasswordResetTokenRepository`.
- Demande : réponse 202 immédiate et identique, que l'adresse ait un compte ou non ; le jeton et l'e-mail sont traités
  après la réponse, pour que le temps de réponse ne trahisse rien non plus (énumération des comptes). Un échec d'envoi
  est journalisé, jamais montré.
- Jeton : 256 bits aléatoires (`crypto.randomBytes`), seule son empreinte SHA-256 est enregistrée (hachage rapide
  suffisant pour une valeur aléatoire, cf. dictionnaire de données), valable 1 heure ; une nouvelle demande supprime
  les jetons non utilisés.
- Lien `…/nouveau-mot-de-passe#jeton=…` : le jeton est placé après `#`, partie de l'adresse que le navigateur n'envoie
  jamais au serveur ni dans l'en-tête `Referer` ; il n'apparaît donc dans aucun journal de serveur. La page le lit
  puis le retire de la barre d'adresse et de l'historique ; en-tête `Referrer-Policy: no-referrer` en plus
  (annotation E5d). Page rendue uniquement dans le navigateur, puisque le serveur ne reçoit pas le jeton.
- Confirmation dans une transaction : jeton verrouillé (`SELECT … FOR UPDATE`), marqué comme utilisé, mot de passe
  remplacé, autres jetons supprimés ; puis toutes les sessions du membre sont fermées. Deux utilisations simultanées du
  même lien : une seule réussit (vérifié par un test d'intégration). Le mot de passe est haché avant la transaction,
  pour garder le verrou le moins longtemps possible. Jeton inconnu, expiré, utilisé ou malformé : même réponse
  400 `INVALID_RESET_TOKEN`.
- Front : pages `/mot-de-passe-oublie` (E5c) et `/nouveau-mot-de-passe` (E5d, règles RG-15, double saisie) ; lien
  invalide : « Ce lien n'est plus valable. » et « Faire une nouvelle demande » ; après la réinitialisation,
  redirection vers la connexion avec « Votre mot de passe a été modifié. Vous pouvez vous connecter. ».
- Amélioration décidée pendant les tests : un lien déjà utilisé n'était refusé qu'à l'envoi du formulaire, après que
  le membre l'avait rempli pour rien. Ajout de `POST /api/auth/password-reset/verify` (204 ou 400, le lien n'est pas
  consommé), appelée dès l'ouverture de la page ; le formulaire n'apparaît que pour un lien valable. La vérification à
  l'envoi reste en place (le lien peut expirer entre-temps). POST plutôt que GET : le jeton voyage dans le corps de la
  requête, jamais dans une adresse susceptible d'être journalisée ; même compteur de tentatives que la confirmation.
- Difficulté : la règle `react-hooks/set-state-in-effect` refusait la lecture de l'adresse dans un `useEffect` suivie
  d'un `setState` (rendu en cascade). Solution : formulaire chargé uniquement dans le navigateur (`next/dynamic`,
  `ssr: false`), état initialisé directement à partir de l'adresse.
- Tests : 13 tests d'API avec dépôts en mémoire (lien valable 1 heure et empreinte seule enregistrée, réponse
  identique pour une adresse inconnue, anciens liens invalidés, limite de 5 demandes, mot de passe remplacé et
  sessions fermées, lien expiré, jeton inconnu ou malformé, mot de passe faible sans consommer le lien, déconnexion du
  membre connecté, vérification d'un lien sans le consommer, lien utilisé ou expiré refusé, limite partagée),
  4 tests d'intégration MySQL (empreinte et un seul lien actif, sessions supprimées en base, vérification avant et
  après utilisation, utilisations simultanées) et 9 tests web. Parcours complet vérifié dans un navigateur avec Mailpit.

### Issue #82 — Commande de création d'un administrateur (04/12/2026)
- RG-15 : un administrateur n'est jamais créé par l'inscription publique. Commande `npm run admin:create`, exécutée sur
  le serveur depuis le dossier `api` ; aucune route de l'API ne crée d'administrateur.
- Questions dans le terminal : adresse e-mail, puis mot de passe saisi deux fois sans être affiché. Le mot de passe
  n'est jamais passé en argument : il apparaîtrait dans la liste des processus et dans l'historique du terminal.
  Quand l'entrée n'est pas un terminal (tests, script), les réponses sont lues ligne par ligne.
- Mêmes règles que l'inscription, sans duplication : mêmes schémas Zod (adresse normalisée, RG-15) et même méthode du
  service (`AuthService`, création de compte commune à l'inscription et aux administrateurs, avec le rôle en
  paramètre) ; adresse déjà utilisée, y compris par un membre, refusée sans modifier ce compte.
- Messages explicites et code de sortie 1 en cas d'échec (adresse invalide ou utilisée, mot de passe non conforme,
  mots de passe différents), pour qu'un script de déploiement puisse le détecter.
- Tests : 4 tests unitaires (rôle `admin`, empreinte Argon2id et date d'acceptation, refus d'une adresse de membre,
  lecture des réponses) et 3 tests d'intégration qui lancent réellement la commande contre MySQL (création, doublon,
  mot de passe faible ou différent). Mode interactif vérifié dans un pseudo-terminal : le mot de passe ne s'affiche pas.

### Issue #27 — US-15 Accéder au back-office (04/12/2026)
- API : toutes les routes sous `/api/admin` passent par un routeur qui vérifie le rôle une seule fois, avant toutes
  ses routes (`requireRole('admin')`) : 401 sans session, 403 pour un membre. Une route du back-office ajoutée plus
  tard est protégée sans rien avoir à ajouter. Une adresse inconnue sous `/api/admin` répond aussi 401 ou 403 avant 404 :
  un visiteur ou un membre ne peut pas découvrir la liste des routes.
- Le rôle est lu dans la session stockée sur le serveur, jamais dans la requête : le cookie ne contient que
  l'identifiant signé de la session, un membre ne peut donc pas se déclarer administrateur.
- Interface : deux cadres grâce aux groupes de routes de Next.js. `(site)` (en-tête et pied de page) pour le site
  public et l'espace membre ; `back-office` (barre latérale, écran E7). Les parenthèses n'apparaissent pas dans les
  adresses : `/connexion` reste `/connexion`.
- Mise en page du back-office : un administrateur voit le back-office ; un membre voit la page « Accès refusé », dans
  le cadre du site public, sans rien du back-office ; un visiteur est envoyé vers la connexion, puis ramené au
  back-office. Ce contrôle n'adapte que l'affichage : c'est l'API qui refuse les données.
- Espace membre : lien « Accéder au back-office » pour un administrateur uniquement (E6, annotation 1).
- Barre latérale : section courante annoncée comme page courante (E7, annotation 5) ; « Retour au site » et
  « Se déconnecter ». Pour l'instant, seule la section « Produits » existe ; les autres sections sont ajoutées avec leur
  user story (US-16 à US-20), pour ne jamais proposer un lien vers une page absente.
- Pages non indexées (`noindex`). `/back-office` ouvre la liste des produits.
- Tests : 5 tests unitaires et 1 test d'intégration côté API (visiteur, membre en lecture et en écriture,
  administrateur, après déconnexion, rôle refusé à l'inscription), 5 tests côté web (décision d'accès). Parcours
  vérifié dans un navigateur : visiteur, membre, administrateur, déconnexion, écran mobile.

### Issue #94 — Pagination, tri et filtres des listes de l'API (07/12/2026)
- Démarrage du M4 : 4 tâches techniques créées (#94 à #97) avant les user stories US-16 à US-21. Ordre retenu : #94,
  #95, US-18, US-16, US-17 (en deux pull requests : API puis interface), US-21, US-19, #96, #97, US-20. Collecte des
  données du catalogue (#96) : réalisée par Claude depuis les fiches officielles, échantillon contrôlé par Adrian.
- `listQuerySchema()` : schéma commun de la requête d'une liste (`page`, `pageSize` de 1 à 50, `sort`), complété par
  les filtres propres à chaque liste. Paramètre inconnu, répété ou invalide refusé (400) avec le champ concerné.
- Tri par liste blanche : chaque liste déclare ses champs de tri, et le dépôt de données les traduit en colonnes
  connues. La valeur reçue n'est jamais écrite telle quelle dans la requête SQL.
- Ordre stable : l'identifiant est ajouté en dernier critère de tri, pour qu'un élément ne soit ni répété ni sauté
  d'une page à l'autre quand plusieurs éléments ont la même valeur.
- `findPage()` : lecture d'une page et du total (`findAndCountAll`), réponse `{ data, meta }` du contrat d'API ; une
  page au-delà de la dernière renvoie une liste vide avec les vrais totaux.
- Tests : 19 tests unitaires, 4 tests d'intégration sur la table `ingredient`. Première utilisation dans une route :
  US-18.

### Issue #95 — Composants d'interface du back-office (07/12/2026)
- Nouveaux composants : liste déroulante (`Select`), zone de texte multiligne (`TextArea`), étiquette (`Tag`), tableau de
  liste (`DataTable`), pagination, fenêtre de confirmation (`ConfirmDialog`), message de réussite (`StatusMessage`) et
  en-tête de page du back-office (`PageHeader`), d'après les maquettes E7 et E8.
- `TextField`, `Select` et `TextArea` partagent le même cadre (`Field`) : libellé, message d'erreur, aide et liaison
  `aria-describedby`, écrits une seule fois.
- Tri et pagination par des liens : l'état d'une liste est dans son adresse (`?sort=-name&page=2`), qu'on peut
  partager, mettre en favori ou recharger. Changer le tri ou un filtre ramène à la page 1.
- Tableau : légende, en-têtes `scope`, ordre de tri annoncé (`aria-sort`) et signalé par une flèche, en-tête de ligne
  pour le nom ; sur un petit écran, défilement horizontal dans un cadre atteignable au clavier.
- Fenêtre de confirmation : élément `dialog` natif ouvert avec `showModal()` (le reste de la page devient
  inaccessible), focus initial sur « Annuler » pour qu'un appui trop rapide sur Entrée ne supprime rien, touche Échap,
  focus rendu au bouton d'origine. Une erreur de l'API (élément utilisé) s'affiche dans la fenêtre.
- Message de réussite : la zone `role="status"` est toujours présente dans la page, même vide, car un lecteur d'écran
  n'annonce que les changements dans une zone qui existe déjà.
- Page `/dev/composants` complétée (produits fictifs) ; la page produits du back-office utilise `PageHeader`.
- Vérifié dans un navigateur : ordre de tri et page courante annoncés, focus de la fenêtre (ouverture, Échap,
  confirmation), affichage mobile. 10 tests des fonctions de tri et de pagination.

### Issue #30 — US-18 Gérer les référentiels (08/12/2026)
- API : quatre routes par liste (`GET`, `POST`, `PATCH`, `DELETE` sur `/api/admin/{référentiel}`) pour les six
  référentiels : ingrédients, additifs, constituants analytiques, besoins spécifiques, stades de vie, gabarits. Un
  seul dépôt de données, configuré par table, sert les six listes : pas de code répété.
- Chaque élément indique le nombre de produits qui l'utilisent (`productCount`), lu dans la même requête.
- Suppression d'un élément utilisé : refusée (409 `REFERENCE_IN_USE`) avec le nombre de produits. Deux protections :
  le service vérifie le nombre, et la clé étrangère `ON DELETE RESTRICT` refuse la suppression si un produit utilise
  l'élément entre-temps.
- Constituants protégés : protéines, matières grasses, cellulose, cendres (obligatoires sur toute étiquette, utilisés
  par la RG-10) et humidité (RG-07) ne peuvent pas être supprimés, et leur caractère obligatoire ne peut pas changer
  (409 `REFERENCE_PROTECTED`). Le code d'un constituant ne peut plus changer après sa création : il est utilisé par
  les règles de gestion et les filtres de recherche.
- Doublons : « Maïs » et « MAIS » sont refusés comme le même nom (409 `ALREADY_EXISTS`), grâce à l'interclassement
  insensible à la casse et aux accents choisi au M2. Le message indique le champ concerné (nom ou code d'un
  constituant), d'après le nom de la contrainte d'unicité.
- Recherche : les caractères `%` et `_` sont échappés, pour qu'une recherche « 50% » ne renvoie pas tout.
- Difficulté : la suppression d'un élément utilisé ne renvoyait pas 409 mais 500 dans le test d'intégration. MySQL
  répond `ER_ROW_IS_REFERENCED` (1217) au lieu de `ER_ROW_IS_REFERENCED_2` (1451) quand l'utilisateur n'a pas les
  droits de voir le détail de la contrainte, ce qui est le cas de l'utilisateur applicatif (moindre privilège), et
  Sequelize ne reconnaît que le second. Les deux codes sont maintenant traités. Sans test d'intégration sur la vraie
  base, cette erreur serait passée inaperçue.
- Interface : section « Référentiels » du back-office, une page par liste, avec recherche, tri, pagination, ajout,
  modification et suppression après confirmation. Le titre du formulaire reçoit le focus quand on choisit un élément
  à modifier ; les messages de l'API sont traduits en français.
- Tests : 12 tests unitaires et 8 tests d'intégration côté API, 8 tests côté web ; parcours vérifié dans un
  navigateur (ajout, doublon, recherche, modification, suppression, constituant protégé, écran mobile).

### Issue #28 — US-16 Gérer les marques et les gammes (08/12/2026)
- API : routes des marques (`/api/admin/brands`) et des gammes (`/api/admin/product-lines?brand=3`), plus la lecture
  d'une marque (`GET /api/admin/brands/{id}`), ajoutée au contrat pour le titre de la page de ses gammes.
- Unicité dans le périmètre : une marque est unique ; une gamme est unique au sein de sa marque (« Adulte » peut
  exister dans deux marques). Comme pour les référentiels, « Santé » et « SANTE » sont le même nom.
- Le slug (nom pour les adresses, par exemple `nature-sante`) est fabriqué par l'API à partir du nom : sans accents,
  en minuscules, mots séparés par des tirets. Un nom sans lettre ni chiffre est refusé.
- La marque d'une gamme est choisie à la création et ne change plus : déplacer une gamme changerait la marque de tous
  ses produits sans que l'administrateur le voie.
- Suppression d'une marque sans produit : ses gammes sont supprimées avec elle, dans une seule transaction. Si une
  clé étrangère refuse une gamme, toute la transaction est annulée (vérifié par un test d'intégration). Une marque
  ou une gamme utilisée par un produit reste refusée (409), avec le nombre de produits.
- Interface : section « Marques et gammes » ; chaque marque mène à la page de ses gammes. La gestion de liste de
  la US-18 est devenue générique (`ListManager`, `ItemForm`) : une même mécanique sert les référentiels, les marques
  et les gammes ; seuls les champs, les colonnes et les messages changent. Les messages s'accordent au féminin
  (« Marque ajoutée. »).
- Difficulté : pendant cette généralisation, une variable renommée oubliée faisait planter le formulaire dans le
  navigateur, sans que le lint le signale. La règle ESLint `no-undef` n'était pas active côté web (la configuration
  Next.js la laisse à TypeScript, que le projet n'utilise pas). Elle est maintenant activée, avec les variables
  globales du navigateur et de Node.js (paquet `globals`, en dépendance de développement comme côté API).
- Tests : 11 tests unitaires et 7 tests d'intégration côté API, 3 tests côté web ; parcours vérifié dans un
  navigateur (adresse de site refusée puis acceptée, gammes d'une marque, doublon, suppression avec les gammes,
  marque inexistante) et non-régression des référentiels.

### Issue #29 — US-17 Créer ou modifier un produit, partie API (08/12/2026)
- Découpage décidé au début du M4 : une première pull request pour l'API, une seconde pour l'interface (liste E7 et
  formulaire E8). Les deux ferment la même issue.
- Routes : liste de tous les produits, quel que soit leur statut (filtres statut, marque, recherche), lecture d'un
  produit complet, création (`POST`), remplacement (`PUT`), et `GET /api/admin/products/form-options`, ajoutée au
  contrat : les choix du formulaire (marques et leurs gammes, référentiels) en un seul appel.
- Brouillon incomplet : seuls la gamme, l'espèce, le type d'aliment et le nom sont obligatoires pour enregistrer
  (annotation 3 de E8). Les conditions de publication (RG-10) seront contrôlées au changement de statut (US-21), qui
  ne fait pas partie du produit envoyé.
- Validation : chaque élément cité doit exister (erreur avec le chemin du champ, par exemple
  `ingredients.2.ingredientId`) ; un même ingrédient ne peut pas être cité deux fois ; pourcentages et valeurs
  limités en décimales ; date de consultation d'une source pas dans le futur ; code-barres contrôlé avec sa clé
  (calcul GS1), ce qui détecte presque toutes les fautes de frappe.
- Transaction : le produit et toutes ses parties (cibles, composition, constituants, additifs, formats, sources) sont
  enregistrés ensemble ou pas du tout. Test d'intégration : un code-barres déjà utilisé par un autre produit fait
  échouer l'insertion d'un format, après celle du produit et de ses ingrédients ; rien n'est conservé.
- Modifications concurrentes (RG-18) : verrouillage optimiste. La version est vérifiée et augmentée par la même
  requête (`UPDATE … SET version = version + 1 WHERE … AND version = ?`). Lire la version puis écrire laisserait
  passer deux enregistrements simultanés ; ici MySQL n'en laisse passer qu'un. Test d'intégration : deux
  enregistrements lancés en même temps avec la même version donnent un 200 et un 409.
- Formats : reconnus par leur identifiant, pour garder les relevés de prix d'un format conservé (US-19). Un format
  retiré du formulaire est supprimé avec ses relevés ; un identifiant de format d'un autre produit est refusé.
- Difficulté : le premier test de conflit de version répondait 500. La traduction des erreurs d'unicité lisait la
  liste des champs d'une erreur de conflit qui n'en avait pas ; corrigé, et couvert par le test.
- Tests : 11 tests unitaires (clé GS1, schémas, service) et 9 tests d'intégration (choix du formulaire, création
  complète, élément inexistant, annulation de la transaction, remplacement avec relevés conservés, version
  périmée, enregistrements simultanés, format d'un autre produit, liste).

### Issue #29 — US-17 Créer ou modifier un produit, partie interface (08/12/2026)
- Liste des produits (E7) : tous les statuts, filtres (recherche, statut, marque), tri, pagination ; le nom mène à
  la fiche. Les filtres, le tri et la page sont dans l'adresse, comme pour les autres listes.
- Formulaire complet (E8), en sept sections : identification, cibles, composition, constituants analytiques,
  additifs, formats, sources. Un seul envoi à l'API, donc une seule transaction (partie API).
- Règles d'enchaînement de E8 : la liste des gammes ne propose que celles de la marque choisie (annotation 4) ; le
  slug est proposé à partir de la marque et du nom tant qu'il n'a pas été modifié à la main (annotation 5), et n'est
  plus recalculé pour un produit existant, pour ne pas changer l'adresse de sa fiche publique ; la version lue est
  renvoyée avec le formulaire (annotation 6).
- Même règle des deux côtés : le calcul du slug et la clé des codes-barres sont passés dans `shared/`, utilisés par
  l'API et par le formulaire, comme la règle du mot de passe au M3.
- Saisie française : les décimales s'écrivent avec une virgule (« 1,3 ») ; le formulaire les convertit avant l'envoi.
- Accessibilité des listes de lignes (ingrédients, additifs, formats, sources) : chaque ligne est un groupe nommé
  (« Ingrédient 2 ») ; les boutons d'icône ont un nom (« Monter l'ingrédient 2 ») ; après un ajout, le focus va sur
  le premier champ de la nouvelle ligne ; après un déplacement, il suit la ligne déplacée, et le nouveau rang est
  annoncé ; après une suppression, il revient sur « Ajouter… ».
- Erreurs : contrôlées avant l'envoi, puis celles de l'API traduites en français et rattachées au bon champ, y
  compris pour les constituants (l'API ne reçoit que ceux qui sont renseignés : leur position dans la requête
  redonne leur identifiant). Le récapitulatif en haut du formulaire nomme chaque champ (« Ingrédient 2 : … »).
- Conflit de version (RG-18) : message en haut du formulaire, qui reçoit le focus, et bouton « Recharger la fiche »
  qui relit la version actuelle. Vérifié dans un navigateur avec deux administrateurs sur la même fiche.
- Difficulté : sur grand écran, les lignes de saisie s'affichaient les unes sous les autres. La grille CSS mélangeait
  une colonne de taille automatique et `repeat(auto-fit, …)`, combinaison interdite par la spécification : le
  navigateur ignorait toute la déclaration. Chaque liste a maintenant ses colonnes explicites.
- Tests : 9 tests côté web (état du formulaire, conversions, contrôles, traduction des erreurs, déplacement) ;
  parcours complet dans un navigateur (formulaire vide, slug proposé, ajout et déplacement d'ingrédients,
  code-barres refusé puis corrigé, création, conflit entre deux administrateurs, liste filtrée, écran mobile).

### Issue #33 — US-21 Publier, dépublier, archiver (09/12/2026)
- API : `PATCH /api/admin/products/{id}/status` change le statut ; `DELETE /api/admin/products/{id}` supprime un
  produit. Le produit complet indique maintenant `publication: { ready, missing }`, calculé par l'API à partir de la
  base : l'interface affiche ce que le serveur vérifiera.
- Conditions de la RG-10 contrôlées : au moins un ingrédient, les constituants obligatoires de l'étiquette, au moins
  une source, des données vérifiées, au moins un relevé de prix. Marque, gamme et dénomination sont toujours
  présentes (colonnes obligatoires). Refus : 422 avec la liste de ce qui manque.
- Verrou : le changement de statut verrouille la ligne du produit (`SELECT … FOR UPDATE`) jusqu'à la fin de sa
  transaction. Un enregistrement simultané du produit attend : les conditions sont vérifiées sur les données qui
  seront réellement publiées.
- Un produit publié doit rester publiable : un enregistrement qui retirerait une condition (par exemple la dernière
  source) est annulé, rien n'est conservé (test d'intégration).
- Le changement de statut augmente la version : un formulaire ouvert avant ne peut plus écraser le produit (RG-18).
- Suppression : refusée pour un produit publié (le dépublier ou l'archiver d'abord) et pour un produit gardé par des
  membres en favori ou dans une comparaison (clé étrangère `ON DELETE RESTRICT`) : il faut l'archiver (RG-11). Sinon
  le produit est supprimé avec ses formats, relevés de prix et sources (`ON DELETE CASCADE`).
- Interface : encadré « Statut et publication » sur la fiche du produit. « Publier » n'apparaît que si les conditions
  sont remplies ; sinon l'encadré « Conditions de publication manquantes » les liste (annotations 1 et 2 de E8). Un
  statut s'applique au produit enregistré : avec des modifications non enregistrées, l'administrateur est invité à
  enregistrer d'abord.
- La saisie des relevés de prix arrive avec la US-19 : pour vérifier une publication, un relevé est ajouté à la main
  dans Adminer.
- Tests : 1 test unitaire et 9 tests d'intégration côté API (conditions manquantes, refus 422, publication, mise à
  jour annulée, formulaire périmé, suppression refusée puis archivage, produit en favori, suppression d'un brouillon
  avec ses parties, 404) ; 2 tests côté web ; parcours vérifié dans un navigateur.

### Issue #31 — US-19 Enregistrer un relevé de prix (09/12/2026)
- Enseignes : gérées comme les référentiels (même routes, même interface générique), avec le nombre de relevés qui
  les utilisent ; une enseigne utilisée ne peut pas être supprimée. La liste générique accepte maintenant un autre
  usage que les produits (« utilisée par 2 relevés de prix »).
- Relevés : un relevé n'est jamais modifié ; un nouveau prix est un nouveau relevé, l'historique est conservé. Le
  formulaire de la fiche produit reprend les éléments de la RG-03 (format, enseigne, type de prix, prix TTC, date,
  adresse de la page) et rappelle la règle du prix public standard.
- Prix au kilo (RG-05) : calculé par l'API, jamais saisi, dans une fonction pure testée. Le calcul se fait en
  centimes : en binaire, 1,15 × 10 vaut 11,4999…, et un arrondi direct donnerait 11,49 € au lieu de 11,50 €/kg.
- Ancienneté (RG-06) : seul le dernier relevé d'un format chez une enseigne compte ; il est « à actualiser » après
  90 jours. La page « Relevés de prix » liste ces relevés, les plus anciens d'abord, sans les produits archivés. Les
  dates sont comparées dans le fuseau de la France, pour qu'un relevé ne change pas d'état à 1 h du matin.
- Le dernier relevé de prix d'un produit publié ne peut pas être supprimé (RG-10), avec le même verrou de ligne que
  pour le changement de statut.
- La règle de la RG-04 sur Zooplus (source valable seulement si le produit est vendu dans un autre circuit) a été
  appliquée lors de la sélection des produits (`selection-produits.md`) ; elle n'est pas contrôlée à la saisie.
- Après un nouveau relevé, la fiche relit les conditions de publication : « Publier » apparaît dès que le premier
  relevé est enregistré, sans perdre les modifications en cours du formulaire.
- Tests : 10 tests unitaires et 6 tests d'intégration côté API (prix au kilo, ancienneté, fuseau, validation,
  historique, relevés à actualiser, suppression refusée, enseignes), 3 tests côté web ; parcours vérifié dans un
  navigateur.

### Issue #96 — Fichier de données des 61 produits (09/12/2026)
- Format : un fichier JSON par marque dans `database/catalog/`, avec les champs d'un produit de l'API (US-17) et ses
  relevés de prix (US-19), les références étant données par leur nom (les identifiants n'existent qu'en base). Le
  schéma de validation (`api/src/validation/catalog.js`) réutilise les schémas de l'API ; il servira aussi au script
  d'import (#97). Un test unitaire vérifie à chaque PR les 61 produits, les références (noms présents dans
  `02-reference-data.sql`), les noms d'URL uniques, les formats des relevés et les adresses sans paramètres de suivi.
- Collecte (option A) : lecture automatique des fiches officielles de Royal Canin, Purina, Hill's, Josera et Eukanuba,
  et des fiches Maxi Zoo de Real Nature et Select Gold (44 produits) ; les fiches d'Acana, Ultima, Edgard & Cooper et
  Nature's Variety, chargées par un script, ont été enregistrées en PDF par Adrian puis relevées (17 produits). Chaque
  produit garde l'adresse de sa fiche et la date de la version lue (RG-08).
- Prix : 150 relevés, tous datés. Les pages lisibles (Maxi Zoo, Zooplus, boutique Josera, prix affichés sur les fiches
  Edgard & Cooper et Royal Canin) ont été lues automatiquement quand la version lue avait moins de 15 jours ; les autres
  (Truffaut, Animalis, prix du sac sur le site Royal Canin, pages trop anciennes) ont été relevées par Adrian le
  09/12/2026 dans un tableau pré-rempli, selon les règles de la section 7 de `selection-produits.md`.
- Normalisation : le nom d'un ingrédient est son libellé sans pourcentage ni précision entre parenthèses ; les variantes
  d'orthographe sont regroupées (« huile de poissons » → « Huile de poisson »), les termes différents ne le sont pas.
  Le libellé exact de l'étiquette est conservé pour chaque ingrédient. Les gabarits sont déduits des poids annoncés par
  la marque (Très petit jusqu'à 4 kg, Petit de 5 à 10 kg, Moyen de 11 à 25 kg, Grand de 26 à 44 kg, Géant au-delà).
  Les règles sont décrites dans `database/catalog/README.md`.
- Aucune donnée inventée : une valeur non déclarée reste vide ; un pourcentage qui porte sur une partie de l'ingrédient
  (« poulet 13 % ; total volaille 21 % ») reste dans le libellé ; une valeur affichée sans unité n'est pas reprise.
- Écarts constatés :
  - Royal Canin Medium Ageing 10+ : composition, additifs et constituants publiés en anglais sur la fiche française
    (confirmé par le PDF). Produit conservé : libellé anglais d'origine, ingrédients rattachés aux noms français
    employés sur les autres fiches Royal Canin.
  - Acana : phosphore ou oméga-3 affichés « 1 » sans unité sur 5 fiches, vitamine D3 « 750 » sans unité sur Adult
    Large Breed ; composition d'Acana Senior avec un ingrédient incomplet (« entière fraîche »), conservé tel quel.
  - Ultima Petit Adulte : composition officielle (blé complet 17 %, maïs complet 12 %) différente de celle de la fiche
    Maxi Zoo, constituants identiques ; Ultima Medium-Maxi : composition rédigée par catégories, reprise telle quelle.
  - Formats absents de la fiche officielle, prix non retenus : Royal Canin Medium Adult et Medium Puppy 12 kg chez
    Truffaut (fiche : 4, 10 et 15 kg), Pro Plan Medium Adult 14 kg chez Truffaut (fiche : 3 kg, prix relevé chez
    Zooplus à la place). Sac « 10 + 2 kg offerts » de Nature's Variety sur Zooplus non retenu.
  - Pourcentages à 3 décimales (« glucosamine 0,026 % ») : la colonne n'en accepte que 2 ; la valeur reste dans le
    libellé exact plutôt que d'être arrondie.
- Contrôle d'échantillon (10/12/2026) : un produit par marque (11 produits), choisi parmi ceux qui présentaient un point
  délicat, comparé ligne à ligne par Adrian avec la fiche officielle (composition, additifs, constituants, formats,
  classement) : 466 lignes conformes, aucun écart. Ces 11 produits ont le statut « vérifié » ; les 50 autres restent
  « non vérifié » jusqu'à leur contrôle dans le back-office.

### Issue #97 — Script d'import du catalogue (10/12/2026)
- Commande `npm run catalog:import` (dossier `api`) : lit les fichiers de `database/catalog/`, les vérifie avec le schéma
  du catalogue, puis enregistre chaque produit. Options : `--dry-run` (tout est fait et vérifié, rien n'est enregistré),
  `--publish` (publie les produits qui remplissent la RG-10) ; on peut aussi donner des fichiers précis.
- Décision : passer par les services du back-office → un produit importé respecte exactement les règles d'un produit
  saisi (validation des formulaires, références existantes, RG-10, RG-18) → alternative écartée : insérer directement
  en SQL, plus rapide mais avec des règles écrites une seconde fois → conséquence : les dépôts acceptent la transaction
  de l'appelant.
- Une transaction par produit, avec les éléments qu'il crée (marque, gamme, ingrédients, additifs, enseignes), ses
  parties et ses relevés de prix. Les dépôts ouvraient leur propre transaction ; avec celle de l'import, Sequelize en
  fait un point de sauvegarde (`SAVEPOINT`) à l'intérieur : un produit en erreur n'enregistre rien, pas même
  l'ingrédient créé pour lui, et n'empêche pas les autres.
- Essai à blanc : le même code que l'import réel, la transaction de chaque produit étant annulée à la fin ; le résultat
  affiché est donc celui qu'aurait l'import.
- Rejouable : un produit de même slug est mis à jour (ses formats sont retrouvés par leur poids et gardent leurs
  relevés) ; un relevé de même format, même enseigne et même date n'est pas recréé. Le fichier fait foi : une
  modification faite dans le back-office sur un produit importé est remplacée au prochain import.
- Bilan affiché à la fin (produits créés, mis à jour, en erreur avec la raison, publiés, relevés ajoutés, références
  créées) ; code de sortie 1 en cas d'erreur.
- Résultat sur la base locale : 61 produits créés, 150 relevés, 351 références créées en 8 secondes ; second import :
  61 produits mis à jour, aucun relevé ni aucune référence en plus ; `--publish` publie les 11 produits vérifiés, les
  50 autres restent en brouillon (« The data must be verified. »).
- Tests : 5 tests d'intégration sur un petit fichier d'exemple (essai à blanc sans écriture, création, produit invalide
  refusé sans données partielles, second import sans doublon, nouveau relevé et publication selon la RG-10).

### Issue #32 — US-20 Importer un produit depuis Open Pet Food Facts, partie API (10/12/2026)
- Routes du back-office : `POST /api/admin/imports` (code-barres → proposition pré-remplie), `GET /api/admin/imports/{id}`
  (proposition refaite depuis la réponse stockée, sans rappeler l'API), `PATCH /api/admin/imports/{id}` (abandon), et
  `POST /api/admin/products` avec `importId` pour enregistrer le produit complété.
- Déroulement : contrôle du code-barres (chiffres et clé de contrôle) → refus s'il est déjà utilisé par un format, y
  compris écrit avec ou sans zéros en tête (`052742282107` = `0052742282107`) → appel de l'API → réponse brute stockée
  dans MongoDB (`pending`) → conversion en proposition pour le formulaire produit.
- Décision : version de l'API fixée à v3.5 et appel **sans** `product_type`. Essais faits depuis le poste : sans ce
  paramètre, un code inconnu et un produit d'une autre base (pâte à tartiner) répondent tous deux 404, mais avec un
  `result.id` différent ; avec `product_type=all`, le second cas répond par une redirection 302 vers Open Food Facts.
  → aucune redirection n'est suivie, le serveur n'appelle que le site prévu, et chaque cas a son message.
- Erreurs explicites, rien n'est enregistré : code inconnu (404), pas un aliment pour animaux (422), service
  indisponible (502), trop de requêtes (503), pas de réponse dans les 10 secondes (504). L'API s'impose aussi une
  limite de 10 appels par minute, sous les 15 autorisés par Open Pet Food Facts, pour ne jamais risquer un blocage.
- `User-Agent` identifié avec l'adresse du dépôt GitHub comme contact, plutôt qu'une adresse e-mail personnelle.
- Décision : ne pas importer les constituants analytiques ni les additifs. Sur les produits récupérés, les valeurs
  étaient fausses (2,7 % de protéines pour des croquettes, texte lu automatiquement sur une photo) → la proposition
  ne contient que l'identification (nom, marque reconnue par son slug, poids, code-barres) et la composition, à
  vérifier sur l'étiquette. Un poids absent reste vide : aucune donnée n'est devinée.
- RG-19 : le produit est toujours créé en brouillon « non vérifié », quoi que le formulaire envoie, avec Open Pet Food
  Facts comme source (code-barres, adresse de la fiche, date de consultation) ; l'import passe ensuite à `mapped`.
  MySQL et MongoDB n'ont pas de transaction commune : si le lien échoue, le produit est gardé et l'erreur journalisée.
- Tests : les tests n'appellent jamais l'API ; six réponses réelles enregistrées le 10/12/2026 servent de jeux
  d'essai (produit riche, produit pauvre, aliment humide, code inconnu, autre type de produit). 22 tests unitaires
  (conversion, erreurs, limite d'appels, service, configuration) et 9 tests d'intégration (MySQL et MongoDB réels).
- La page du back-office suit dans une seconde pull request (entrée suivante).

### Issue #32 — US-20 Importer un produit depuis Open Pet Food Facts, partie interface (10/12/2026)
- Écran E9 (`/back-office/imports`, entrée « Imports » de la barre latérale et bouton « Importer par code-barres » de la
  liste des produits) : saisie du code-barres, contrôle de la clé avant tout appel, puis bloc « Produit trouvé » comme
  sur la maquette (indicateurs de qualité, nom, marque reconnue ou non, poids, catégorie, pays, composition,
  constituants non importés, attribution ODbL avec lien vers la fiche).
- Chaque erreur de l'API a son message en français, sous le champ quand elle concerne le code-barres (déjà utilisé,
  inconnu, pas un aliment pour animaux), en haut de page quand le service est en cause (indisponible, trop de
  recherches, délai dépassé).
- « Créer le produit à partir de ces données » ouvre le formulaire E8 à l'adresse `/back-office/imports/{id}` : il est
  rempli avec la proposition (marque, espèce, type, nom, slug proposé, composition, format avec le code-barres, source
  Open Pet Food Facts). Un encadré liste ce qui reste à vérifier ou à compléter (marque non trouvée, type non reconnu,
  poids inconnu) ; la case « Données vérifiées » est désactivée (RG-19).
- Décision : l'adresse contient l'identifiant de l'import → la page peut être rechargée, la proposition étant refaite
  depuis la réponse stockée dans MongoDB, sans nouvel appel à l'API ; un import déjà utilisé ou rejeté affiche un
  message et, s'il a servi, un lien vers le produit créé.
- Simplification : pas de liste des imports ; l'entrée « Imports » ouvre directement l'écran E9.
- Vérification visuelle avec un faux service Open Pet Food Facts local (réponses enregistrées) : recherche, erreurs,
  formulaire pré-rempli, enregistrement (produit en brouillon non vérifié), import déjà utilisé.
- Tests : 8 tests unitaires (contrôle du code-barres, messages d'erreur, indicateurs de qualité, formulaire pré-rempli
  puis complété, notes).

### Issue #17 — US-05 Consulter une fiche produit (10/12/2026)
- Route publique `GET /api/products/{slug}` : seul un produit publié est renvoyé ; un brouillon, un produit archivé,
  un slug inconnu ou mal formé répondent tous 404, pour qu'un produit en préparation ne puisse pas être deviné.
  Le statut et la version ne sont pas renvoyés.
- Prix : pour chaque format, le dernier relevé de chaque enseigne, avec le prix au kilo (RG-05) et le signalement
  « à actualiser » au-delà de 90 jours (RG-06), le moins cher au kilo d'abord. L'historique (US-C3) et la matière
  sèche (US-08) viendront avec leurs user stories.
- Page `/croquettes/{slug}` (écran E3) rendue côté serveur : toute la fiche est dans le HTML envoyé (référencement,
  affichage sans JavaScript). Balises : titre, description, lien canonique (`SITE_URL`), Open Graph et données
  structurées schema.org `Product`, sans note ni avis (RG-12). Une seule requête à l'API sert aux métadonnées et à la
  page (`cache` de React).
- Comme sur les maquettes : prix en cartes sur mobile et en tableau sur ordinateur, constituants avant la composition
  dans le code, humidité toujours affichée (« Non déclarée » si absente, utile pour la RG-07), additifs regroupés par
  catégorie, sources avec leur date, statut de vérification et attribution Open Pet Food Facts (ODbL) quand une
  source en vient (RG-08). L'avertissement vétérinaire (RG-20) figure dans le pied de page de toutes les pages.
- La composition est reconstituée à partir des ingrédients, dans l'ordre de l'étiquette (libellé de l'étiquette),
  quand le texte de composition n'est pas saisi, ce qui est le cas des fichiers du catalogue.
- Fil d'Ariane : « Croquettes » et la marque restent du texte tant que la page de résultats (US-01) n'existe pas ;
  les boutons « Comparer » et « Favori » viendront avec les US-06 et US-11.
- Difficulté : Sequelize écrit dans l'objet `through` qu'il reçoit ; partagé entre trois inclusions, il produisait
  une requête SQL fausse → un objet neuf par inclusion.
- Tests : 2 tests unitaires et 3 tests d'intégration côté API, 6 tests unitaires côté site ; vérification visuelle sur
  ordinateur et sur mobile avec les fiches publiées du catalogue.

### Issues #13 et #16 — US-01 Rechercher un produit, US-04 Trier les résultats (11/12/2026)
- Route publique `GET /api/products` : produits publiés uniquement, recherche `q`, tri, pagination (20 par page,
  50 au plus). Chaque mot doit se trouver dans le nom du produit, de sa gamme ou de sa marque (« royal puppy » trouve
  « Royal Canin Medium Puppy ») ; la collation de la base ignore casse et accents. `%` et `_` sont échappés : un
  utilisateur ne peut pas en faire des jokers de `LIKE`. Moins de 2 caractères → 400 ; vide → tous les produits.
- Tri (US-04) par nom, prix au kilo croissant ou décroissant, taux de protéines : les produits sans valeur restent
  en fin de liste dans les deux sens, puis nom et identifiant gardent un ordre stable d'une page à l'autre.
- Décision : requête SQL écrite à la main pour la recherche (CTE et fonction de fenêtre `ROW_NUMBER`), car le plus
  bas prix au kilo actuel d'un produit (dernier relevé de chaque format chez chaque enseigne, arrondi au centime comme
  la RG-05) doit servir au tri. Le tri ne vient jamais de la requête : c'est une clé d'une liste fermée. Les cartes
  sont ensuite lues avec Sequelize pour les seuls produits de la page.
- Page `/croquettes` (écran E2) rendue côté serveur à partir de son adresse en français (`?q=royal&tri=prix&page=2`) :
  une recherche se partage et fonctionne sans JavaScript ; le formulaire `GET` (`next/form`) change de page sans la
  recharger quand JavaScript est là. Le tri change la page dès qu'on le choisit. La recherche est aussi sur l'accueil
  (E1) et le fil d'Ariane de la fiche renvoie maintenant vers les résultats.
- Cartes comme sur la maquette : nom (lien vers la fiche), marque et gamme, cibles (« Toutes tailles » pour un produit
  adapté aux cinq gabarits), plus bas prix au kilo avec l'enseigne, la date et « À actualiser » au-delà de 90 jours.
  Nombre de résultats dans une zone `role="status"`, annoncé aux lecteurs d'écran ; message et lien vers toutes les
  croquettes quand rien ne correspond (US-01).
- Les filtres (US-02, US-03), la comparaison (US-06) et les favoris (US-11) viendront compléter cette page.
- Tests : 2 tests unitaires et 5 tests d'intégration côté API (mots, casse et accents, `%` littéral, brouillon
  exclu, tris dans les deux sens, pagination, erreurs 400), 7 tests unitaires côté site ; vérification visuelle sur
  ordinateur et sur mobile.

### Issue #14 — US-02 Filtrer les produits, partie API (11/12/2026)
- Filtres de `GET /api/products`, combinés en ET : marque, gamme, stade de vie et gabarit (l'un des choix), besoins
  spécifiques (tous les choix), sans céréales, fourchettes de constituants (`range=protein:25:30&range=fat::15`,
  bornes incluses) et prix au kilo maximum (le plus bas prix actuel ; un produit sans prix est écarté).
- Sécurité : chaque valeur passe par les remplacements de Sequelize ; les tables et colonnes des filtres viennent d'une
  liste fermée, jamais de la requête. Identifiants séparés par des virgules (50 au plus), paramètre répété refusé,
  codes de constituants limités à protéines, matières grasses, cellulose, cendres et humidité.
- Routes des choix des filtres prévues au contrat : marques et gammes des seuls produits publiés (un choix ne mène
  jamais à zéro résultat à cause d'un brouillon), stades de vie, gabarits, besoins spécifiques, constituants.
- Décision : une marque et une gamme cochées ensemble gardent les produits de la gamme (ET, comme tous les filtres) ;
  la liste des gammes est limitée aux marques cochées côté site (E2b, annotation 1).
- Difficulté : une union Zod (texte ou tableau) remplaçait le message précis d'une fourchette invalide par « Invalid
  input » → `preprocess` transforme d'abord le texte en tableau, et le message d'origine est conservé.
- Tests : 1 test unitaire du schéma des filtres et 8 tests d'intégration (chaque filtre, combinaisons, bornes, prix
  sans relevé, erreurs, listes de choix).
- Le panneau des filtres du site (E2, E2b) suit dans une seconde pull request.

### Issue #14 — US-02 Filtrer les produits, partie interface (13/12/2026)
- Ordinateur (E2) : colonne de filtres à gauche des résultats, en sections repliables (`<details>` natif) ; chaque
  case cochée s'applique tout de suite, sans bouton (annotation 11) ; une fourchette ou un prix s'applique quand on
  quitte le champ ou avec Entrée. Les cases restent cochées pendant le chargement des nouveaux résultats.
- Mobile (E2b) : bouton « Filtres (n) » qui ouvre un panneau plein écran (`<dialog>` natif ouvert avec `showModal()` :
  le reste de la page est inaccessible, Échap ferme, le focus revient sur le bouton). Les choix ne s'appliquent
  qu'avec « Afficher n résultats », dont le nombre est recalculé à chaque changement (une requête à l'API, 300 ms
  après le dernier clic, l'ancienne étant annulée) ; « Tout effacer » remet le panneau à zéro.
- Filtres actifs en étiquettes au-dessus des résultats, chacune retirable (« Retirer le filtre Adulte »), plus
  « Tout effacer » ; ce sont des liens, ils marchent sans JavaScript. Le message sans résultat propose alors de
  retirer un filtre (annotation 7).
- Décision : l'état des filtres est dans l'adresse, en français et comme la donne un formulaire `GET`
  (`?stade=2&gabarit=4&proteines-min=25&prix-max=8,5`) → page partageable, bouton Précédent du navigateur, et
  colonne utilisable sans JavaScript (bouton « Appliquer les filtres » dans `<noscript>`). Une valeur invalide dans
  l'adresse est ignorée au lieu de provoquer une erreur ; les nombres acceptent la virgule.
- « Gamme » n'apparaît qu'une fois une marque cochée, avec ses seules gammes ; décocher une marque retire aussi ses
  gammes (E2b, annotation 1).
- Accueil (E1) : accès rapide par stade de vie et par gabarit, valeurs lues dans les référentiels (annotation 2),
  et bloc « Comment ça marche ? » de la maquette. L'accueil est désormais rendu à chaque visite ; sans l'API, il
  reste utilisable sans l'accès rapide.
- Limite : sur mobile sans JavaScript, le panneau des filtres ne s'ouvre pas (la recherche et le tri restent
  utilisables).
- Tests : 7 tests unitaires des filtres (lecture et écriture de l'adresse, valeurs invalides, paramètres de l'API,
  gammes des marques cochées, étiquettes actives) ; vérification dans un navigateur sur ordinateur et sur mobile.

### Issue #15 — US-03 Exclure des ingrédients ou des additifs (13/12/2026)
- API : exclusions de `GET /api/products` sur les listes normalisées du produit (RG-14), pas sur le texte de
  l'étiquette : `excludeIngredients`, `excludeAdditives` (identifiants) et `excludeFunctionalGroups` (groupes
  fonctionnels d'additifs, par exemple `conservateurs`), chacune en `NOT EXISTS`, combinées en ET avec les filtres.
- Routes de suggestions prévues au contrat : `GET /api/ingredients` et `GET /api/additives`, soit une recherche
  (`q`, 2 caractères au moins, noms commençant par le texte en premier, code UE pour les additifs), soit les noms
  d'identifiants (`ids`), pour afficher les éléments exclus d'une adresse partagée. Seuls les éléments présents dans
  un produit publié sont proposés ; 20 au plus.
- Site : section « Composition » avec « Sans céréales », « Sans colorants », « Sans conservateurs », le champ « Exclure
  un ingrédient ou un additif » avec suggestions (modèle « combobox » de WAI-ARIA : flèches, Entrée, Échap qui ferme
  la liste sans fermer le panneau mobile, nombre de suggestions annoncé), les éléments exclus retirables, et
  l'avertissement de la RG-14. L'avertissement est aussi affiché au-dessus des résultats tant qu'une exclusion est
  active, même section repliée.
- Adresse : `?sans-ingredient=8&sans-additif=3&sans-groupe=conservateurs` ; la page lit les noms des éléments exclus
  pour les étiquettes.
- Limite constatée avec le catalogue : la liste normalisée distingue « Poulet frais », « Poulet déshydraté » et
  « Graisse de poulet » ; exclure l'un n'exclut pas les autres, et un même additif peut exister avec et sans code UE.
  Les suggestions les montrent tous, et l'avertissement rappelle les limites du filtre. Piste d'amélioration : des
  familles d'ingrédients (« volaille ») dans le référentiel.
- Difficulté : la règle `react-hooks/set-state-in-effect` refusait de vider la liste dans l'effet de recherche → la
  liste est vidée dans le gestionnaire de saisie, et les éléments déjà exclus sont filtrés à l'affichage.
- Tests : 1 test unitaire du schéma et 6 tests d'intégration côté API (ingrédient et « Graisse de poulet » distincts,
  additif, groupe, erreurs, suggestions, noms par identifiants) ; 3 tests unitaires côté site ; vérification dans un
  navigateur sur ordinateur et sur mobile.

### Issue #37 — US-C3 Consulter l'historique des prix d'un produit (13/12/2026)
- Critères d'acceptation définis avant le développement (la user story complémentaire n'en avait pas) et reportés dans
  l'issue et dans l'expression des besoins (version 1.7).
- API : `GET /api/products/{slug}` donne pour chaque format son `history`, tous les relevés du plus ancien au plus
  récent, avec le prix au kilo calculé (RG-05). Aucune nouvelle route : la fiche est déjà chargée par la page, et un
  relevé n'est jamais modifié, l'historique existe donc depuis US-19.
- Site : section « Historique des prix » sous les prix actuels : choix du format, graphique en courbes (une par
  enseigne) et tableau des relevés.
- Choix d'un graphique SVG écrit à la main plutôt qu'une bibliothèque : peu de points, rendu par le serveur, contrôle
  complet de l'accessibilité. Le graphique est dessiné en pixels à la largeur mesurée (`ResizeObserver`) pour que le
  texte garde sa taille sur un téléphone.
- Neutralité (RG-12) : l'axe des prix part de zéro, pour ne pas grossir une petite variation ; aucun commentaire du type
  « bonne affaire ».
- Accessibilité : une seule étape de la touche Tab pour le graphique, flèches d'un relevé à l'autre (tabindex mobile),
  Début et Fin, Échap pour masquer la bulle ; chaque point a un nom lu par les lecteurs d'écran ; la forme des points
  distingue les enseignes sans la couleur ; le tableau des relevés est l'alternative textuelle. Sans JavaScript, les
  tableaux des autres formats sont affichés dans un `<noscript>`.
- Constat sur les données : chaque format n'a pour l'instant qu'un relevé par enseigne ; la fiche affiche alors
  « Un seul relevé pour ce format pour l'instant. » et le tableau. La courbe apparaîtra avec les prochains relevés.
- Tests : 1 test unitaire et 1 test d'intégration côté API ; 6 tests unitaires côté site (formats, séries, échelle
  depuis zéro, position des points, ordre du clavier, textes) ; vérification dans un navigateur sur ordinateur et
  sur mobile avec des relevés fictifs ajoutés puis supprimés de la base locale.

### Issue #18 — US-06 Constituer une sélection (13/12/2026)
- Sélection gardée dans le `localStorage` du navigateur (identifiant, adresse, nom et marque de chaque produit) : elle
  reste d'une page à l'autre, après un rechargement et dans les autres onglets (événement `storage`). Aucun compte,
  rien n'est envoyé au serveur ; stockage strictement nécessaire au service demandé, sans consentement à recueillir
  (à mentionner dans la politique de confidentialité, US-22).
- Lecture avec `useSyncExternalStore` : le serveur et le premier affichage voient une sélection vide, puis la sélection
  enregistrée, sans erreur d'hydratation. Le contenu enregistré est vérifié à la lecture (produits invalides, doublons
  et produits au-delà de 4 écartés).
- Bouton « Comparer » sur chaque carte de résultat et sur la fiche produit, qui devient « Retirer » ; noms accessibles
  complets (« Comparer SensiPlus », « Retirer SensiPlus de la comparaison »), ajout et retrait annoncés aux lecteurs
  d'écran.
- RG-13 : avec 4 produits, le bouton reste actif et l'ajout est refusé avec le message « Vous comparez déjà 4 produits,
  le maximum. Retirez-en un pour ajouter celui-ci. », sous le bouton et relié à lui (`aria-describedby`).
- « Comparer (n) » de l'en-tête et barre de comparaison en bas de l'écran (E2, annotation 8), qui mènent à
  `/comparer?produits=12,15` ; la barre reste collée au bas de l'écran puis s'arrête au-dessus du pied de page.
- Page `/comparer` dès cette issue, pour qu'aucun lien ne mène à une page vide : liste des produits sélectionnés avec
  « Retirer » (le focus revient sur le titre de la liste), invitation à ajouter des produits sous 2 produits, « Ajouter
  un produit » sous 4. Le tableau comparatif vient avec US-07.
- Tests : 4 tests unitaires (ajout, retrait, refus du cinquième, lecture du stockage, adresse) ; vérification dans un
  navigateur sur ordinateur et sur mobile, y compris la mise à jour d'un autre onglet.

### Issue #19 — US-07 Comparer des produits (13/12/2026)
- API : `GET /api/products/compare?ids=12,15,21`, 2 à 4 produits différents (RG-13). Lecture groupée des fiches
  (`findPublishedByIds`, une requête par partie pour tous les produits, partagée avec la fiche produit), prix au kilo
  le plus bas de chaque produit, et repères ▲ ▼ calculés par l'API (valeur la plus haute, la plus basse de chaque
  ligne, parmi les produits qui la déclarent ; aucun repère si moins de 2 valeurs ou si elles sont égales).
- Choix : un produit qui n'est plus publié ne provoque pas d'erreur 404 mais figure dans `unavailableIds`. Une sélection
  gardée dans le navigateur peut contenir un produit archivé depuis ; les autres restent comparables et la page
  explique ce qui a été retiré. Contrat d'API mis à jour.
- Site : page `/comparer?produits=12,15,21` rendue par le serveur à partir de l'adresse (lien partageable). L'adresse
  décide de ce qui est comparé : ses produits deviennent la sélection du navigateur ; avec moins de 2 produits dans
  l'adresse, la page ouvre la sélection gardée.
- Tableau (E4) : vrai tableau HTML avec en-têtes de lignes et de colonnes, groupes Prix, Constituants analytiques, Pour
  quels chiens, Composition, Sources. Repères en gras, sans couleur, avec une légende et un texte lu par les lecteurs
  d'écran (« valeur la plus haute ») ; aucune note ni classement (RG-12). Valeur non déclarée : « Non déclaré », jamais
  inventée.
- Mobile : la colonne des critères reste en place et les produits défilent dans un cadre accessible au clavier ;
  ordinateur : la ligne des noms reste en haut de l'écran pendant le défilement (`position: sticky`, possible parce que
  le cadre ne défile plus sur grand écran).
- « Retirer » met à jour l'adresse sans recharger la page ; le focus revient sur le titre. « Ajouter un produit »
  sous 4 produits ; sous 2, la liste de la sélection invite à en ajouter.
- Tests : 2 tests unitaires et 2 tests d'intégration côté API (repères, produit non publié, refus de 1 ou 5
  produits) ; 5 tests unitaires côté site ; vérification dans un navigateur sur ordinateur et sur mobile.

### Issue #20 — US-08 Afficher les valeurs sur matière sèche (13/12/2026)
- Règle métier RG-07 dans l'API (`calculators/nutrition.js`) : valeur sur matière sèche = valeur brute × 100 ÷
  (100 − humidité), arrondie à 2 décimales pour un % et à l'unité pour l'énergie. Aucune valeur sans humidité
  déclarée (ni pour une humidité hors de 0 à 99,99 %), aucune pour l'humidité elle-même. Le site affiche les valeurs
  calculées, il ne refait pas le calcul.
- Fiche produit : `dryMatterAmount` pour chaque constituant ; comparateur : `dryMatter` (valeur et repère) pour chaque
  constituant. Sur matière sèche, les repères ▲ ▼ sont recalculés parmi les produits dont l'humidité est déclarée :
  le classement peut changer (un aliment plus humide peut avoir moins de protéines brutes mais plus sur matière
  sèche).
- Site : bascule « Valeurs brutes / Matière sèche » (deux boutons, `aria-pressed`) sur la fiche (E3, annotation 2) et
  dans le comparateur ; « Non calculable » sans humidité déclarée (annotation 3) ; l'humidité garde sa valeur brute,
  base du calcul ; formule rappelée sous le tableau.
- Constat sur les données : une partie des fiches officielles ne déclarent pas l'humidité ; leurs valeurs sur matière
  sèche restent « Non calculable » plutôt qu'une humidité supposée.
- Tests : 3 tests unitaires côté API (calcul, cas sans humidité, repères sur matière sèche) et tests d'intégration
  complétés ; 2 tests unitaires côté site ; vérification dans un navigateur.

### Issue #38 — US-C4 Exporter une comparaison (13/12/2026)
- Critères d'acceptation définis avant le développement et reportés dans l'issue et dans l'expression des besoins
  (version 1.8).
- Trois exports, faits dans le navigateur, sans modification de l'API : fichier CSV, impression (et PDF depuis la
  fenêtre d'impression du navigateur, sans bibliothèque ajoutée), lien copié avec confirmation annoncée.
- CSV pour un tableur français : UTF-8 avec marque d'ordre des octets (accents), point-virgule, fins de ligne CRLF.
  Il reprend le tableau affiché (valeurs brutes ou matière sèche), avec les repères en toutes lettres, la date,
  l'adresse de la comparaison et l'avertissement vétérinaire.
- Sécurité : un texte qui commencerait par `=`, `+`, `-` ou `@` est précédé d'une apostrophe pour qu'un tableur ne
  l'exécute pas comme une formule (injection CSV, OWASP) ; les champs contenant un point-virgule ou un guillemet sont
  entre guillemets.
- Impression : feuille de style `@media print` (en-tête, pied de page, fil d'Ariane, boutons et bascule masqués ;
  tableau complet sans défilement ni cellules collantes ; ligne d'en-tête répétée sur chaque page), avec la date,
  l'adresse, les valeurs affichées et l'avertissement vétérinaire.
- Date et adresse lues seulement dans le navigateur (`useInBrowser`, partagé avec la liste de la sélection), pour
  éviter une différence entre le rendu du serveur et celui du navigateur.
- Tests : 4 tests unitaires (format du fichier, contenu et repères, protection contre les formules, nom et date en
  France) ; vérification dans un navigateur (téléchargement, copie du lien, aperçu PDF).

### Issue #23 — US-11 Gérer mes favoris (13/12/2026)
- API : routeur `/api/me` de l'espace membre, rôle vérifié une seule fois pour toutes ses routes (401 sans session,
  403 pour un administrateur) ; le membre est toujours celui de la session, aucune route ne prend d'identifiant de
  membre (pas d'accès aux favoris d'un autre).
- `GET /api/me/favorites` (du plus récent au plus ancien, cartes avec le prix au kilo le plus bas, réutilisées de la
  recherche via `PublicProductService.cards`), `PUT` idempotent et `DELETE` sur `/api/me/favorites/{productId}`.
- RG-16 garantie par la base : clé primaire (membre, produit) et insertion qui ignore un doublon ; testé avec deux
  ajouts simultanés. Seul un produit publié peut être ajouté (404 sinon).
- RG-11 : un produit archivé depuis l'ajout reste dans la liste, marqué retiré, sans prix ni lien.
- Site : bouton « Favori » sur les cartes et la fiche (bouton bascule, `aria-pressed`, cœur plein et fond teinté,
  pas seulement la couleur), masqué pour un administrateur. Les favoris sont lus une fois après la connexion
  (`FavoritesProvider`), puis après chaque changement ; le bouton suit le clic immédiatement et revient en arrière si
  l'API refuse.
- Visiteur (E2, annotation 10) : « Favori » mène à `/connexion?retour=…&favori=12` ; après la connexion, le produit
  est ajouté avant le retour sur la page. Un échec (produit archivé entre-temps) n'empêche pas la connexion.
- Espace membre (E6) : « Mes favoris », « Retirer des favoris » sans confirmation (action facile à annuler,
  annotation 2), focus ramené sur le titre de la section, liste vide expliquée.
- Tests : 6 tests unitaires (droits, doublon, produit non publié, produit retiré, séparation des membres, CSRF) et
  3 tests d'intégration côté API ; 3 tests unitaires côté site ; parcours vérifié dans un navigateur (clic en
  visiteur, connexion, retour avec le favori ajouté, retrait depuis l'espace membre).

### Issue #24 — US-12 Sauvegarder une comparaison (14/12/2026)
- API : `POST /api/me/comparisons` dans le routeur de l'espace membre (rôle vérifié une fois) : nom de 1 à 100
  caractères, 2 à 4 produits différents (RG-13), dans l'ordre de la comparaison ; champs inconnus refusés (pas de
  `userAccountId` dans le corps : le membre est celui de la session).
- Seuls des produits publiés peuvent être sauvegardés (400 sur `productIds` avec les identifiants concernés). La
  comparaison et ses produits sont enregistrés dans une transaction : tout ou rien.
- Site (E4, annotations 8 et 9) : pour un membre, « Enregistrer la comparaison » ouvre une fenêtre (`<dialog>`
  natif, Échap pour annuler, focus rendu au bouton) qui demande un nom, vérifié avant l'envoi puis par l'API ; une
  confirmation annoncée indique le nom enregistré. Pour un visiteur, « Connectez-vous pour enregistrer cette
  comparaison » mène à la connexion, qui revient sur la même adresse : la sélection est conservée (adresse et
  navigateur). Rien pour un administrateur.
- Anomalie trouvée au test manuel : arrivé sur le comparateur par un lien du site, le visiteur revenait après la
  connexion sur la recherche, pas sur la comparaison. Cause : l'adresse de retour était lue dans
  `window.location` pendant l'affichage, or Next.js affiche la nouvelle page avant de changer l'adresse du
  navigateur. Correction : `useCurrentPath()` (adresse connue de Next.js), utilisé aussi pour la ligne de la version
  imprimée (US-C4), qui avait le même défaut. Les virgules restent lisibles (`produits=12,15`).
- La liste des comparaisons sauvegardées dans l'espace membre vient avec US-13.
- Tests : 4 tests unitaires et 2 tests d'intégration côté API (enregistrement et ordre, validation, produit non publié
  sans rien enregistrer, droits) ; 1 test unitaire côté site ; parcours vérifié dans un navigateur (visiteur, connexion,
  retour, nom vide refusé, enregistrement).

### Issue #25 — US-13 Gérer mes comparaisons (14/12/2026)
- API : `GET /api/me/comparisons` (du plus récent au plus ancien, chaque comparaison avec ses produits dans leur
  ordre, en une seule requête avec jointures) et `DELETE /api/me/comparisons/{id}` (produits supprimés avec elle par
  `ON DELETE CASCADE`). Une comparaison d'un autre membre répond 404 : son existence n'est pas révélée.
- RG-11 : un produit archivé depuis la sauvegarde reste dans la liste avec `withdrawn: true`.
- Choix : la route `GET /api/me/comparisons/{id}` prévue au contrat n'est pas développée. La liste donne tout ce que
  l'espace membre affiche, et « Ouvrir » rouvre la comparaison dans le comparateur avec ses produits, qui lit les
  valeurs du jour. Contrat mis à jour.
- Site (E6) : « Mes comparaisons » avec le nom, la date, les produits (« Produit retiré » le cas échéant), « Ouvrir »
  et « Supprimer » après confirmation (`ConfirmDialog`). Rouverte, une comparaison avec un produit retiré l'indique et
  le retire de la sélection.
- Accessibilité : noms complets des boutons (« Supprimer la comparaison Pour Filou »), message de suppression
  annoncé. `ConfirmDialog` rendait le focus au bouton qui l'avait ouverte, supprimé avec la comparaison : le focus
  partait sur la page. Nouvelle option `fallbackFocusRef` : le focus va alors sur le titre de la section.
- Tests : 2 tests unitaires et 2 tests d'intégration côté API (liste, ordre, produit retiré, suppression, 404 pour
  un autre membre) ; 1 test unitaire côté site ; parcours vérifié dans un navigateur, produit archivé puis republié
  dans la base locale.

### Issue #51 — US-23 Modifier mon adresse e-mail (14/12/2026)
- API : `PUT /api/me/email` (routeur de l'espace membre). Le mot de passe actuel est vérifié en premier (RG-21) :
  sans lui, impossible de savoir si une adresse a un compte. Mauvais mot de passe : 400 `INVALID_CURRENT_PASSWORD`
  plutôt que 401, qui ferait croire au site que la session est finie.
- Nouvelle adresse normalisée (espaces, minuscules) ; même adresse refusée (400) ; adresse d'un autre compte refusée
  quelle que soit la casse (409 `EMAIL_ALREADY_USED`, index unique de la base, sûr même pour deux demandes
  simultanées).
- Limitation : 10 échecs par quart d'heure pour une même adresse IP et un même membre (deviner le mot de passe
  depuis une session volée) ; les réussites ne comptent pas.
- La session est conservée : elle contient l'identifiant et le rôle du compte, pas son adresse.
- Site : page « Mes informations » (E6c, `/mon-compte/informations`, non indexée), atteinte par « Modifier mes
  informations » ; formulaire vérifié avant l'envoi (adresse valide et différente, mot de passe saisi), résumé des
  erreurs, champ du mot de passe vidé après un refus, message de confirmation annoncé, adresse mise à jour partout
  sans nouvelle connexion. Le formulaire du mot de passe (US-24) viendra sur la même page.
- Piste d'amélioration notée : prévenir l'ancienne adresse par e-mail après le changement.
- Tests : 6 tests unitaires (changement, mauvais mot de passe, adresse invalide, identique ou déjà prise, ordre des
  vérifications, limitation, droits et CSRF) et 2 tests d'intégration côté API ; 1 test unitaire côté site ; parcours
  vérifié dans un navigateur.

### Issue #52 — US-24 Modifier mon mot de passe (14/12/2026)
- API : `PUT /api/me/password`. Mot de passe actuel vérifié en premier (RG-21, même erreur explicite que pour
  l'adresse) ; nouveau mot de passe conforme à la RG-15 et différent de l'actuel ; nouvelle empreinte Argon2id.
- Sessions (RG-21) : la session en cours reçoit un nouvel identifiant (`regenerate`, contre la fixation de session),
  puis toutes les autres sessions du membre sont supprimées de la base (`destroyAllForUser` en gardant la session
  en cours) : un autre appareil, ou une session volée, est déconnecté.
- Limitation : le compteur `passwordChange` existant ne comptait que l'adresse IP et toutes les requêtes ; il compte
  désormais les échecs, par adresse IP et membre, comme pour l'adresse e-mail.
- Tests : le magasin de sessions en mémoire d'`express-session` ne sait pas supprimer les sessions d'un membre ;
  `MemorySessionStore` l'étend avec `destroyAllForUser`, utilisé par défaut quand aucun magasin n'est donné (tests).
- Site : second formulaire de « Mes informations » (E6c) : mot de passe actuel, nouveau mot de passe avec les règles
  RG-15 affichées pendant la saisie, confirmation ; message « Votre mot de passe a été modifié. Vos autres sessions
  ont été fermées. » ; le membre reste connecté.
- Tests : 6 tests unitaires (changement, nouvel identifiant de session et autres sessions fermées, mauvais mot de
  passe, RG-15 et mot de passe identique, limitation, droits et CSRF) et 1 test d'intégration côté API (lignes de la
  table `session`) ; 2 tests unitaires côté site ; vérification dans un navigateur avec deux sessions ouvertes.

### Issue #26 — US-14 Supprimer mon compte (15/12/2026)
- API : `DELETE /api/me`, avec le mot de passe dans le corps comme confirmation (RG-17, maquette E6b) : une session
  restée ouverte sur un ordinateur partagé ne suffit pas pour effacer un compte. Mauvais mot de passe : 400
  `INVALID_CURRENT_PASSWORD`, le compte reste.
- Les clés étrangères `ON DELETE CASCADE` du schéma effacent avec le compte ses favoris, ses comparaisons et leurs
  produits, ses sessions et ses jetons de réinitialisation, en une seule instruction ; les produits restent. Puis
  toutes les sessions du membre sont fermées et le cookie supprimé.
- Limitation des échecs comme pour les autres modifications du compte (compteur `accountDeletion`).
- Site : « Supprimer mon compte » en bas de l'espace membre, fenêtre de confirmation E6b (`<dialog>` natif, focus sur
  le mot de passe à l'ouverture, Échap pour annuler, focus rendu au bouton, « Annuler » mis en avant). Après la
  suppression : déconnexion, accueil avec « Votre compte a été supprimé. » (`/?compte=supprime`).
- Environnement : le conteneur de travail a été recréé ; sans image Docker disponible, les tests d'intégration et
  le navigateur ont été lancés avec un MySQL 8 local (même schéma) et une API sans MongoDB, qui n'est pas utilisé par
  ces routes. Les tests complets sont lancés sur le poste de développement avec Docker.
- Tests : 4 tests unitaires (suppression et déconnexion partout, mauvais mot de passe ou absent, limitation, droits et
  CSRF) et 1 test d'intégration (lignes supprimées dans toutes les tables liées, produits conservés) ; parcours vérifié
  dans un navigateur.

### Issue #35 — US-C1 Sauvegarder une recherche (15/12/2026)
- Critères d'acceptation définis avant le développement (expression des besoins 1.9) ; RG-17 complétée : les
  recherches sauvegardées sont supprimées avec le compte.
- Base : nouvelle table `saved_search` (nom, critères, date, membre), clé étrangère `ON DELETE CASCADE` vers le compte ;
  le MCD et le MLD de Looping sont à compléter avec la nouvelle entité (19 entités, 27 tables).
- Choix : seuls les critères sont enregistrés (texte, filtres, exclusions, tri), jamais les résultats ni la page.
  Relancer une recherche donne les produits du jour : un produit archivé depuis n'apparaît plus.
- Choix : les critères sont ceux de `GET /api/products`, dans une colonne JSON. L'API les vérifie avec le schéma Zod de
  la recherche elle-même : une recherche enregistrée peut toujours être relancée, et un nouveau filtre de la recherche
  ne demande aucune modification de la table.
- Limite de 20 recherches par membre (409 `SAVED_SEARCH_LIMIT`). La ligne du compte est verrouillée pendant le comptage
  (`SELECT … FOR UPDATE` dans une transaction) : deux enregistrements simultanés ne peuvent pas dépasser la limite. Le
  test d'intégration envoie 23 enregistrements en même temps ; sans le verrou, il échoue (les 23 passent).
- Site : « Enregistrer cette recherche » sur la page de résultats dès qu'un texte, un filtre ou une exclusion est actif
  (nom demandé dans une fenêtre `<dialog>`, comme pour une comparaison) ; un visiteur est invité à se connecter et
  revient sur la même recherche, dont les critères sont dans l'adresse. Espace membre : « Mes recherches », avec un
  résumé des critères, « Relancer » et « Supprimer » après confirmation. Une valeur que le site ne connaît plus est
  ignorée à la relance, comme dans une adresse saisie à la main.
- Contrat d'API : trois lignes de la conception d'octobre (`POST /api/me/deletion`, `PATCH /api/me/email`, second
  `PUT /api/me/password`), remplacées par les routes construites dans #51, #52 et #26, retirées.
- Tests : 6 tests unitaires API (enregistrement, validation des critères, limite, droits, liste, suppression), 3 tests
  d'intégration (stockage JSON, limite avec envois simultanés, suppression), vérifications du schéma (JSON invalide
  refusé, suppression en cascade) ; 7 tests unitaires du site (critères envoyés, relance, résumé) ; parcours vérifié
  dans un navigateur, sur ordinateur et sur mobile.

### Issue #39 — US-C5 Exporter mes données personnelles (15/12/2026)
- Critères d'acceptation définis avant le développement (expression des besoins 1.10). Le MCD ne change pas : l'export
  lit les données existantes.
- API : `GET /api/me/export` (`PersonalDataService`, `PersonalDataRepository`). Le document est le corps de la
  réponse, sans l'enveloppe `data` des autres routes, avec `Content-Disposition` (nom daté du jour en France) et
  `Cache-Control: no-store`. Les favoris, comparaisons et recherches sont lus par leurs propres dépôts, injectés dans
  le service.
- Choix : un fichier lisible sans la base. Les critères d'une recherche sont écrits avec des noms (« Adulte »,
  « Poulet », « Protéines brutes »), pas avec les identifiants des référentiels ; un produit retiré est signalé, sans
  adresse. Exclus : empreinte du mot de passe, sessions, jetons et identifiants internes (vérifié par un test qui
  parcourt toutes les clés du document).
- Pas de mot de passe demandé, contrairement à la suppression : l'export ne fait que lire des données déjà visibles
  dans l'espace membre. Limite de 10 exports par heure et par membre, car chaque export lit tout le compte.
- Site : carte « Mes données » dans « Mes informations » (E6c), bouton « Télécharger mes données » ; le fichier est
  créé dans le navigateur à partir de la réponse, et le téléchargement est confirmé dans une zone `role="status"`.
- À reprendre dans la politique de confidentialité (US-22) : droit à la portabilité, exercé depuis « Mes informations ».
- Tests : 5 tests unitaires API (contenu complet et en-têtes, aucune donnée sensible ni identifiant, données du seul
  membre de la session, droits, limitation), 1 test d'intégration (lecture réelle et noms des filtres, filtre disparu
  ignoré) ; 2 tests unitaires du site (nom du fichier, JSON indenté) ; parcours vérifié dans un navigateur
  (fichier téléchargé, message, limite atteinte).

### Issue #128 — Accès direct au catalogue (21/12/2026)
- Constat d'Adrian en relisant le site : le catalogue complet n'était accessible depuis l'accueil que par un raccourci
  de stade de vie ou de gabarit, donc toujours filtré, et depuis les autres pages qu'en repassant par l'accueil.
- Ajouts : lien « Catalogue » dans l'en-tête, sur toutes les pages publiques, signalé comme page courante
  (`aria-current="page"`, fond teinté) sur la page des résultats ; bouton « Voir toutes les croquettes » sur l'accueil.
- Décision : sous 900 px, « Catalogue » et « Connexion » / « Mon compte » s'affichent en icône seule, nommée pour les
  lecteurs d'écran, dans une zone de 44 × 44 px. Mesure à 360 px : le logo, « Comparer (0) » et « Connexion »
  occupaient déjà 310 px sur 328 ; avec le nom du site, les trois libellés demandent environ 690 px (à 600 px, le nom
  passait sur deux lignes). « Comparer (n) » garde son texte, car le nombre est une information.
- Conséquence : l'annotation 2 des éléments communs (libellé du compte visible en mobile) est révisée ; écart avec les
  maquettes noté dans les annotations. Alternative écartée : une seconde ligne de navigation sous l'en-tête, qui prend
  de la hauteur sur chaque page.
- Vérifications : aucun défilement horizontal de 320 à 1 280 px, hauteur de l'en-tête constante, noms accessibles des
  liens présents à toutes les largeurs.

### Issue #129 — Humidité masquée sur matière sèche (21/12/2026)
- Constat d'Adrian : en basculant sur matière sèche, la ligne « Humidité » restait affichée avec sa valeur brute,
  alors que la matière sèche est justement le produit sans son eau. Juste sur le plan du calcul (l'humidité en est la
  base), mais source de confusion pour un visiteur.
- Décision : sur matière sèche, la ligne « Humidité » n'est plus affichée, sur la fiche produit, dans le comparateur,
  l'export CSV et l'impression. La note sous le tableau dit ce qui a été retiré : sur la fiche, « humidité de 8 %
  retirée (valeur brute × 100 ÷ 92) » ; dans le comparateur, où chaque produit a sa propre humidité, un renvoi aux
  valeurs brutes. Le fichier CSV reprend la note du comparateur.
- Alternative écartée : garder la ligne grisée avec « retirée du calcul », l'œil lisant quand même un chiffre.
- Inchangé : en valeurs brutes, l'humidité est toujours affichée (« Non déclarée » si elle manque) ; sans humidité,
  les valeurs restent « Non calculable » avec la note de la RG-07.
- Expression des besoins 1.11 : critère ajouté à US-08 ; annotations E3 (7) et E4 (10).
- Tests : tests unitaires de la fiche produit, du tableau comparatif et de l'export CSV mis à jour (lignes affichées,
  note avec l'humidité, arrondi de 100 − 8,3) ; fiche vérifiée dans un navigateur.

### Issue #130 — Barre latérale du back-office fixe au défilement (21/12/2026)
- Constat d'Adrian : sur une page longue, comme le formulaire d'ajout d'un produit, la barre latérale disparaissait en
  descendant ; il fallait remonter en haut de la page pour changer de section.
- Correction CSS dans `BackOfficeShell.module.scss`, à partir de 900 px : `position: sticky` en haut de l'écran,
  hauteur de l'écran (`100dvh`, avec `100vh` pour les navigateurs plus anciens), défilement propre (`overflow-y: auto`)
  si la fenêtre est moins haute que la navigation. Sous 900 px, rien ne change : la navigation reste au-dessus du
  contenu.
- Vérification dans un navigateur : après 2 571 px de défilement, la barre est toujours en haut de l'écran, sur toute
  sa hauteur ; dans une fenêtre de 380 px de haut, elle défile seule ; à 600 px, elle reste au-dessus du contenu.

### Issue #134 — Purge des comptes inactifs depuis 3 ans (22/12/2026)
- Origine : en préparant la politique de confidentialité (US-22), la durée de conservation des comptes n'était pas
  définie ; la CNIL demande une durée limitée. Décision d'Adrian : un compte membre sans connexion depuis 3 ans est
  supprimé avec ses données (ENF-02, expression des besoins 1.12).
- Base : nouvelle colonne `user_account.last_login_at` (nullable), remplie à l'inscription (le membre est connecté
  d'emblée) et à chaque connexion réussie, jamais après un échec. Un compte sans cette date compte depuis sa création.
  MCD et MLD de Looping à compléter avec l'attribut.
- Commande `npm run accounts:purge` (`AccountPurgeService`) : suppression des comptes membres sans connexion depuis
  la même date, 3 ans plus tôt ; option `--dry-run` qui compte sans supprimer ; seuls des nombres sont affichés, aucune
  adresse e-mail, pour que la sortie puisse rester dans les journaux d'une exécution planifiée. Les comptes
  administrateurs ne sont jamais supprimés. Exécution planifiée en production à mettre en place en M8.
- L'export des données (US-C5) contient désormais aussi la date de dernière connexion.
- Tests : 4 tests unitaires (date limite, y compris le 29 février ; suppression ; simulation ; date enregistrée à la
  connexion réussie seulement), test de l'inscription complété ; 3 tests d'intégration (dates enregistrées, simulation
  par la commande elle-même sans adresse dans la sortie, suppression en cascade avec administrateur et compte récent
  épargnés). Le test d'intégration utilise une date limite de l'an 2000 : il ne peut supprimer que ses propres comptes.

### Issue #34 — US-22 Informations légales (22/12/2026)
- Critères d'acceptation détaillés avant le développement (expression des besoins 1.13).
- Décisions d'Adrian :
  - éditeur nommé dans les deux pages. L'anonymat permis par la LCEN à un particulier non professionnel ne vaut pas
    pour la politique de confidentialité : le RGPD (article 13) impose d'identifier le responsable du traitement dès
    que le site gère des comptes ;
  - adresse de contact dédiée au projet, gratuite (Proton Mail), l'adresse personnelle restant privée ; un nom de
    domaine payant a été écarté pour l'instant ;
  - durée de conservation limitée à 3 ans sans connexion, mise en place avant cette issue (#134).
- Pages `/mentions-legales`, `/confidentialite` et `/sources-des-donnees`, dans un gabarit commun (`LegalPage`) :
  texte seul, colonne de lecture de 44 rem, un seul `h1`, indexables. Pas de maquette pour ces pages de texte.
- Tous les faits viennent de `web/src/lib/legal.js` : éditeur, contact, durées (les mêmes que l'API). L'hébergeur et
  le service d'envoi des e-mails valent `null` tant que le déploiement n'est pas fait ; les pages l'annoncent. **À
  compléter en M8, avant la mise en ligne.**
- Politique de confidentialité : vérifiée contre le code (limiteurs de tentatives et leurs durées, sessions fermées
  au changement ou à la réinitialisation du mot de passe, seul cookie `cc_session`, police servie par le site).
- Typographie : espaces insécables avant `:`, `;`, `»` et après `«`, pour qu'aucun signe ne commence une ligne sur
  mobile.
- Tests : 3 tests unitaires du site (une page pour chaque lien du pied de page, date écrite en toutes lettres avec
  « 1er », adresse de contact) ; pages vérifiées dans un navigateur à 320 et 1 280 px, et bloc des prestataires vérifié
  avec des valeurs fictives.

### Issue #137 — Mention de copyright (28/12/2026)
- Question d'Adrian : faut-il un copyright dans le pied de page ? Non obligatoire : le droit d'auteur naît de la seule
  création de l'œuvre (article L111-1 du Code de la propriété intellectuelle), sans dépôt ni mention. Ajouté quand même :
  c'est l'usage, et il identifie l'auteur du site.
- « © 2026 Adrian Pogneau » en dernière ligne du pied de page, même style que l'avertissement vétérinaire ; nom et année
  dans `lib/legal.js` (`PUBLISHER`, `COPYRIGHT_YEAR`). Année fixe, celle de la création, plutôt que l'année en cours :
  la mention date l'œuvre. Elle couvre le site (code, textes, logo), pas les données des produits, attribuées sur la
  page des sources.
- Test unitaire de la mention (espace insécable entre « © » et l'année).

### Jalon M8 — Choix de l'hébergement (28/12/2026)
- Contrainte d'Adrian : aucune solution payante pour l'instant.
- Écartés : GitHub Pages, qui ne sert que des fichiers statiques (ni API ni base de données) ; l'offre MySQL
  gratuite d'Aiven, retirée.
- Retenu : une machine virtuelle « Always Free » d'Oracle Cloud (processeur Arm Ampere A1), avec toute la pile en
  conteneurs Docker, un sous-domaine gratuit DuckDNS et un certificat Let's Encrypt (Caddy), et l'offre SMTP gratuite
  de Brevo pour les e-mails. Découpage en 9 issues (#139 à #147), validé par Adrian.
- Vérifié à la création du compte : depuis juin 2026, l'offre gratuite est limitée à 2 OCPU et 12 Go de mémoire au
  total, et Oracle arrête les instances dont le processeur, le réseau et la mémoire restent sous 20 % pendant 7 jours.
  Instance prévue : 1 OCPU et 6 Go, pour que la mémoire utilisée dépasse ce seuil.

### Issue #140 — Images Docker de production (28/12/2026)
- Commencée pendant que la création du serveur (#139) attend de la place chez Oracle : elle se teste entièrement en
  local avec Docker Desktop.
- `api/Dockerfile` et `web/Dockerfile`, construits depuis la racine du dépôt (les deux applications importent
  `shared/`, l'import du catalogue lit `database/catalog/`). Deux étapes chacun ; dans l'image finale, ni `.env`, ni
  tests, ni dépendances de développement ; utilisateur `node`, fichiers appartenant à `root` (le code ne peut pas être
  modifié par l'application).
- Site : sortie `standalone` de Next.js (un serveur qui ne contient que les fichiers nécessaires). L'adresse publique
  (`SITE_URL`) est aussi lue au build, pour les adresses absolues des pages construites à l'avance : l'image doit
  être reconstruite si l'adresse change.
- Fichiers envoyés au build listés en liste blanche (`Dockerfile.dockerignore` de chaque image) : tout est exclu, puis
  seul le nécessaire est autorisé, pour qu'un nouveau fichier secret ne parte jamais dans une image par oubli.
- `docker-compose.prod.yml` : deux réseaux. Les bases de données sont sur un réseau interne, sans port publié ni accès
  à internet ; l'API est sur les deux. Chaque service ne reçoit que ses variables : l'API ne connaît pas les mots de
  passe `root` des bases.
- Images construites sur la machine qui les fait tourner (Arm64 sur le serveur, x86-64 sur le PC) : les modules natifs
  (argon2, sharp) correspondent toujours au processeur, sans compilation croisée.
- Limite du test local en HTTP : la connexion ne fonctionne pas, car le cookie de session est `Secure` en production
  et l'API ne l'envoie qu'en HTTPS. Comportement voulu, sans réglage pour le désactiver ; la connexion sera testée avec
  HTTPS (#141).
- Correction dans l'API : une variable facultative vide (`SMTP_USER=`), telle que Docker Compose la transmet, compte
  désormais comme absente au lieu de faire refuser la configuration (test unitaire ajouté).
- Nouveau job de CI « Production images » : construit les deux images, démarre toute la pile avec des secrets
  aléatoires, puis vérifie les health checks, l'utilisateur sans privilèges, l'absence de `.env`, de tests et
  d'outils de développement dans les images, la réponse du site et de l'API, et l'absence de port publié pour les
  bases de données.
- Documentation : `docs/deployment.md` (architecture de production et pile de production), complétée par les issues
  suivantes du jalon.

### Issue #141 — HTTPS et reverse proxy avec Caddy, partie locale (28/12/2026)
- Préparée en local, le serveur Oracle n'étant toujours pas disponible (« Out of host capacity »). Le sous-domaine
  DuckDNS et le certificat Let's Encrypt seront faits et vérifiés au premier déploiement ; l'issue reste ouverte
  jusque-là.
- Caddy devient le seul service publié (ports 80 et 443) : `/api/*` vers l'API, le reste vers Next.js, HTTP redirigé
  vers HTTPS. Le port 3000 du site n'est plus publié.
- Test sur le PC avec `comparateur.localhost` plutôt que `localhost` : les navigateurs envoient tout `*.localhost`
  vers l'ordinateur, et un nom à part évite que la règle HSTS reçue pendant le test force ensuite HTTPS sur
  `http://localhost:3000`, utilisé en développement.
- En-têtes de sécurité ajoutés par Caddy seulement s'ils manquent : l'API garde les siens (helmet), plus stricts.
  Politique de sécurité du contenu testée dans Chrome : sans `'unsafe-inline'`, Next.js ne fonctionne plus (données
  des pages dans des scripts en ligne) ; avec, aucune violation sur les pages principales, comparateur compris. Les
  nonces auraient rendu toutes les pages dynamiques : écartés.
- Adresse du visiteur : l'API fait confiance à un seul proxy (`trust proxy` à 1). Deux tests unitaires : chaque
  visiteur est compté par sa propre adresse, et une adresse ajoutée par le visiteur dans `X-Forwarded-For` est
  ignorée.
- Durcissement : Caddy garde seulement le droit d'ouvrir les ports 80 et 443 ; `no-new-privileges` pour Caddy,
  l'API et le site. HTTP/3 désactivé : il demanderait d'ouvrir le port UDP 443 sur le serveur.
- CI : la pile passe désormais par Caddy. Contrôles ajoutés : redirection HTTP vers HTTPS, en-têtes de sécurité,
  cookie de session `Secure` et `HttpOnly` obtenu à l'inscription et qui ouvre la session, seul Caddy publié.

### Issue #144 — Tâches planifiées : sauvegardes et purge (29/12/2026)
- Préparée sans le serveur : les scripts `ops/` se testent sur la pile de production locale ; seule l'installation de
  la table `cron` attend le serveur.
- Sauvegarde quotidienne : `mysqldump --single-transaction` (copie cohérente sans arrêter le site) avec l'utilisateur
  d'administration de la base du projet plutôt que `root` (moindre privilège ; `--no-tablespaces` évite le droit
  global `PROCESS`, `--skip-masking-policies` la lecture du schéma `mysql`), et `mongodump --archive`. Fichiers compressés et horodatés, vérifiés avant d'être gardés (dump
  terminé, archive non vide), écrits d'abord en `.part` : une sauvegarde interrompue ne remplace jamais une bonne.
  Historique de 7 jours, supprimé seulement après deux sauvegardes réussies.
- Données personnelles : dossier en `700` et fichiers en `600`. Les mots de passe restent dans l'environnement des
  conteneurs, jamais sur la ligne de commande du serveur.
- Restauration testée sur une copie : `ops/restore-test.sh` sauvegarde la production, démarre une copie des deux bases
  dans un projet Compose à part, y restaure les sauvegardes et compare le nombre de lignes de chaque table et de
  documents de chaque collection. Lancé par la CI à chaque pull request.
- Purge mensuelle (#134) lancée dans le conteneur de l'API, sans passer par npm : le journal ne contient qu'un nombre
  et une date.
- Tests en local avec une doublure de `docker` (MySQL réel, MongoDB simulé) : sauvegarde, historique, échec de
  connexion (rien n'est supprimé, ligne `ERROR`), confirmation de restauration, différence détectée. `shellcheck`
  ajouté à la CI.
- Limite documentée : les sauvegardes restent sur le serveur ; amélioration, une copie hors serveur.

### Issue #146 — Contrôles qualité, campagne avant le serveur (29/12/2026)
- Mesures sur le build de production du site avec les en-têtes de Caddy, en attendant le serveur ; la campagne de
  production sera ajoutée après le premier déploiement. Résultats datés dans `docs/quality-audit.md`.
- Lighthouse (5 pages, mobile et ordinateur) : accessibilité 100 partout, performance de 90 à 100, SEO 100 sauf le
  comparateur (66, volontairement `noindex`), bonnes pratiques 96 à cause de la réponse 401 de `GET /api/auth/me`
  pour un visiteur. Cette réponse est celle du contrat d'API : conservée et justifiée plutôt que de changer le contrat.
- axe (WCAG 2.2 AA, téléphone et ordinateur, 12 pages) : 0 violation ; deux vérifications du comparateur laissées à
  l'examen manuel, justifiées. Parcours au clavier : lien d'évitement en premier, ordre de lecture, focus visible.
- `npm audit` : 0 vulnérabilité pour l'API et le site. La CI bloque désormais une PR en cas de vulnérabilité élevée ou
  critique dans les dépendances de production.
- Ajout de `robots.txt` (zones privées exclues, adresse du sitemap) et de `sitemap.xml` (pages publiques et fiches
  publiées, construit à chaque requête, car l'API n'est pas joignable pendant la construction de l'image). Vérifiés par
  la CI à travers Caddy.

## 6. Tests

## 7. Difficultés rencontrées et solutions

### Difficulté : guillemets imbriqués dans une commande `gh` sous PowerShell (24/09/2026)

- Problème : `gh api ... --jq ".[] | \"\(.number) - \(.title)\""` échoue avec
  « Le terme .number n'est pas reconnu comme nom d'applet de commande ».
- Cause : PowerShell n'utilise pas la barre oblique inverse comme caractère d'échappement (c'est la syntaxe de Bash) ;
  la chaîne se termine trop tôt et la suite est interprétée comme une commande.
- Solution : expression jq sans guillemets imbriqués (`--jq ".[].title"`).
- Enseignement : vérifier la compatibilité d'une commande avec le shell utilisé (PowerShell sous Windows, Bash sous Linux).

### Difficulté : `node -v` affiche l'ancienne version après installation (27/11/2026)

- Problème : après l'installation de Node.js 26 depuis nodejs.org, `node -v` affichait toujours la version 24.10.
- Cause : nvm-windows était déjà installé (`C:\nvm4w`) ; son dossier passe avant `C:\Program Files\nodejs`
  dans le PATH, donc Windows utilisait la version active de nvm.
- Diagnostic : `Get-Command node -All` liste tous les `node.exe` trouvés, dans l'ordre de priorité.
- Solution : installation de Node 26 avec nvm (`nvm install`, puis `nvm use`), désinstallation du doublon de nodejs.org.
- Enseignement : un gestionnaire de versions installé devient le seul point d'entrée pour changer de version ;
  nvm-windows ne lit pas `.nvmrc`, qui sert de référence au projet et à l'intégration continue.

### Difficulté : connexion MySQL refusée après un redémarrage du serveur (01/12/2026)

- Problème : l'API se connectait à MySQL, puis échouait après un redémarrage du conteneur avec le message
  « Server requested authentication using caching_sha2_password, which needs the server's RSA public key ».
- Cause : la méthode d'authentification par défaut de MySQL (`caching_sha2_password`) garde en cache les connexions
  réussies. Après un redémarrage, le cache est vide et le mot de passe doit être transmis au serveur ; sur une connexion
  non chiffrée, le pilote `mysql2` refuse désormais de le faire (risque d'interception).
- Solution : connexion chiffrée (TLS). MySQL génère un certificat auto-signé au premier démarrage ; en développement,
  il est utilisé sans vérification. En production, la variable `MYSQL_SSL_CA` permet de vérifier le certificat du serveur.
- Enseignement : un test qui passe peut dépendre d'un état caché (ici le cache d'authentification) ; tester aussi
  après un redémarrage.

### Difficulté : collecte automatique des fiches produits (09/12/2026)

- Problème : une partie des pages ne pouvait pas être lue par l'outil de lecture automatique : sites qui refusent les
  robots (Truffaut, Animalis), fiches dont la composition est chargée par un script (Acana, Ultima, Edgard & Cooper,
  Nature's Variety), prix du sac affiché seulement après le choix d'un format (Royal Canin). L'outil n'ouvrait pas non
  plus les adresses transmises dans une pièce jointe.
- Solution : test d'une page par source avant la collecte, puis répartition du travail : lecture automatique quand
  c'est possible, PDF des fiches (avec l'adresse et la date imprimées) et tableau pré-rempli pour le reste. Les pages
  lues dans une version ancienne ont été relevées à nouveau pour les prix.
- Enseignement : tester la faisabilité sur un échantillon avant de lancer une collecte de masse ; garder pour chaque
  valeur sa source et sa date, quelle que soit la façon dont elle a été lue.

### Difficulté : module natif d'argon2 bloqué par Windows (28/12/2026)

- Problème : `npm run dev` de l'API échoue avec « Une stratégie de contrôle d'application a bloqué ce fichier » sur
  `argon2.node`, alors que tout fonctionnait la semaine précédente ; les tests de l'API sont bloqués de la même façon.
- Cause : le Contrôle intelligent des applications (Smart App Control) de Windows 11 est passé seul du mode
  évaluation au mode actif. Il bloque alors tout code non signé, y compris les modules compilés que charge Node.js.
  `Unblock-File` est sans effet : le fichier n'est pas marqué comme téléchargé, il est seulement non signé.
- Solution : désactivation du Contrôle intelligent des applications, recommandée par Microsoft pour un poste de
  développement (l'antivirus Microsoft Defender reste actif). Choix sans retour : revenir au mode évaluation demande
  de réinitialiser Windows. Alternative écartée : développer l'API uniquement dans un conteneur Linux.
- Enseignement : un changement de l'environnement, et non du code, peut casser un projet qui fonctionnait ; lire le
  chemin du fichier bloqué dans l'erreur oriente vers la cause.

### Difficulté : `mysqldump` 9.7 et les politiques de masquage (29/12/2026)

- Problème : au premier test de `ops/backup.sh` avec la vraie image MySQL 9.7, `mysqldump` affiche « SELECT command
  denied to user 'cc_admin' for table 'column_masking_policy' when trying to dump masking policies ». La sauvegarde
  est pourtant complète (code de sortie 0, fichier terminé par `-- Dump completed`).
- Cause : depuis MySQL 9, `mysqldump` sauvegarde aussi les politiques de masquage des données (fonction de MySQL
  Enterprise), stockées dans le schéma `mysql`. L'utilisateur d'administration n'a de droits que sur la base du projet.
- Solution : option `--skip-masking-policies` (trouvée avec `mysqldump --help`), plutôt que d'ajouter des droits sur le
  schéma `mysql` : le moindre privilège est conservé et le journal ne contient plus de fausse erreur.
- Enseignement : la doublure de `docker` utilisée pour tester les scripts avait un client MySQL 8, qui ne connaît pas
  cette fonction ; seul le test avec l'image réelle l'a montré. La CI le rejoue désormais à chaque pull request.

## 8. Veille technologique et sécurité

### Vulnérabilité signalée par `npm audit` dans une dépendance de Sequelize (01/12/2026)

- Constat : 2 vulnérabilités de gravité modérée (GHSA-w5hq-g745-h8pq) dans `uuid` (versions antérieures à 11.1.1),
  utilisé par Sequelize 6. `npm audit fix --force` proposait de revenir à Sequelize 3 (changement majeur, version
  obsolète).
- Analyse : Sequelize n'utilise que `uuid.v1()` et `uuid.v4()`, dont l'interface n'a pas changé ; le projet n'utilise pas
  de colonnes UUID.
- Décision : champ `overrides` du `package.json` qui impose `uuid` 11.1.1 ou supérieur ; 0 vulnérabilité, tous les tests
  passent. À retirer quand Sequelize mettra sa dépendance à jour.

### Failles de Next.js corrigées en 16.5.2, non signalées par `npm audit` (30/12/2026)

- Constat : en préparant la partie « veille » du dossier, lecture de l'annonce de sécurité de Next.js du 15/12/2026
  (blog officiel de Next.js) : 8 failles corrigées en 16.5.2, toutes présentes de la version 16.0.0 à 16.5.1. Le site
  utilisait la 16.4.6. `npm audit` affichait pourtant 0 vulnérabilité, la veille comme le jour même.
- Analyse de l'exposition :
  - concerné : le téléchargement des polices par Turbopack pendant le build (`next/font/google`, Source Sans 3) pouvait
    accepter un certificat d'une autorité compromise ; une personne capable d'intercepter la connexion aurait pu
    remplacer la police téléchargée (gravité moyenne) ;
  - lien `Link` dont l'adresse est influencée par un attaquant (XSS) : risque limité, la seule adresse de ce type
    (`?retour=` de la connexion) n'accepte que les chemins internes au site (`lib/safe-return-path.js`) ;
  - non concernés : autorisation dans un middleware (le projet n'en a pas, l'API vérifie tout), hébergement Vercel,
    images envoyées par les utilisateurs ou hôtes distants pour l'optimiseur d'images, dossier de build dans `public/`.
- Décision : mise à jour de `next` et `eslint-config-next` en 16.5.3 (dernière version, qui contient les correctifs),
  plus `npm audit fix` pour une vulnérabilité modérée de `minimatch` apparue avec la mise à jour (outils de développement
  uniquement). Lint, tests et build passent.
- Enseignement : `npm audit` dépend de la base d'alertes au moment de l'exécution et peut avoir du retard ; la veille
  doit aussi suivre les annonces de sécurité des frameworks utilisés (Next.js publie désormais ses correctifs à dates
  annoncées à l'avance).

## 9. Compétences du référentiel mobilisées

## 10. Évolutions futures

- Extension aux autres aliments, friandises, chats et autres animaux.
- Questionnaire de présélection (race, poids, allergies, stérilisation, activité) proposant 2-3 produits selon différents budgets.
  Point de vigilance : rester un filtrage factuel, pas une recommandation médicale.
- Coût journalier (ration × prix au kilo).
- Alertes de prix.
- Extension à la grande distribution (sources de prix et marques associées).
