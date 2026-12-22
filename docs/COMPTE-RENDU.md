# Compte rendu — Mini Projet 3 : Déploiement de serveurs web via conteneurs Docker

21 décembre 2026 · Younes MOUSTAHSINE

Ce mini-projet déploie un site web complet, mon portfolio « Younes Moustahsine, agents IA pour les entreprises », dans trois conteneurs Docker isolés (Nginx, Node.js, PostgreSQL), lancés avec une seule commande.

| Élément | Détail |
| --- | --- |
| Mini-projet | N° 3 — Déploiement de serveurs web via conteneurs Docker |
| Réalisé par | Younes MOUSTAHSINE, AI Agentic Engineer & Entrepreneur |
| Technologies | Docker, Docker Compose, Nginx 1.27, Node.js 20 (Express), PostgreSQL 16, API Groq (Llama) |
| Dépôt GitHub | À compléter : https://github.com/&#60;utilisateur>/younes-ai-portfolio-docker |

## Contexte

Les applications web modernes ne tiennent plus sur un seul serveur : un site public, une API, une base de données et parfois un service d’intelligence artificielle doivent fonctionner ensemble. Les machines virtuelles classiques isolent bien ces services, mais elles sont lourdes : chaque VM embarque un système d’exploitation complet, démarre lentement et consomme beaucoup de mémoire.

La virtualisation légère par conteneurs répond à ce besoin. Un conteneur Docker partage le noyau de l’hôte, démarre en quelques secondes et emporte avec lui tout ce dont l’application a besoin. Docker Compose décrit plusieurs conteneurs, leurs réseaux et leurs volumes dans un seul fichier.

Pour rendre l’exercice concret, j’ai appliqué le mini-projet à un cas réel : mon site portfolio d’AI Agentic Engineer. Il présente mon profil, propose une plateforme de création d’agents IA (« Agent Studio ») et intègre un assistant IA qui répond aux visiteurs et enregistre leurs demandes de rendez-vous.

## Problématique

Comment déployer plusieurs services web (serveur web, API, base de données) de manière isolée, sécurisée et portable, pour qu’ils fonctionnent ensemble et démarrent avec une seule commande sur n’importe quelle machine ?

Cette question en soulève plusieurs autres :

- **Isolation** : comment empêcher qu’un service exposé à Internet accède directement à la base de données ?
- **Communication** : comment les conteneurs se trouvent-ils et se parlent-ils sans adresses IP fixes ?
- **Ordre de démarrage** : comment s’assurer que l’API attend que la base soit prête ?
- **Persistance** : comment garder les données quand les conteneurs sont supprimés ?
- **Sécurité** : où stocker les secrets (clé d’API, mots de passe) sans les mettre dans le code ?

## Objectifs

**Objectifs pédagogiques (énoncé du mini-projet)**

1. Utiliser Docker pour la virtualisation légère via conteneurs.
2. Déployer et gérer plusieurs services web de manière isolée et portable.
3. Mettre en œuvre Docker Compose, un serveur web (Nginx et Node.js) et une base de données (PostgreSQL).

**Objectifs fonctionnels du site**

1. Présenter mes expertises et mes offres d’agents IA par secteur (banque, industrie, logistique, commerce, santé, immobilier, ressources humaines, services publics), avec une identité visuelle professionnelle.
2. Offrir une plateforme où chaque visiteur crée et teste son propre agent IA.
3. Intégrer un assistant IA (Llama via Groq) qui répond aux clients et transmet les demandes importantes : rendez-vous, projets, partenariats.
4. Me donner un espace privé avec connexion pour recevoir ces demandes, relire les conversations de l’assistant et lui dire quoi répondre.

## Solution proposée

La solution repose sur trois conteneurs orchestrés par Docker Compose et répartis sur deux réseaux : seul Nginx est exposé, la base de données reste sur un réseau interne sans accès Internet.

![Architecture Docker : 3 conteneurs, 2 réseaux](screenshots/04-architecture.png)

front-net (bridge)\
back-net (interne, sans Internet)\
SQL\
HTTPS\
Visiteur · navigateur\
web · Nginx · port 8080 publié\
api · Node.js · reçoit /api/\
db · PostgreSQL · volume pgdata\
API Groq (Llama)

L’API est le seul service présent sur les deux réseaux : elle reçoit les requêtes de Nginx, interroge PostgreSQL et appelle l’API Groq pour l’intelligence artificielle.

### Les services

| Service | Image | Rôle | Réseaux | Port |
| --- | --- | --- | --- | --- |
| web | nginx:1.27-alpine | Sert le site statique et redirige /api/ vers l’API (reverse proxy) | front-net | 8080 → 80 (publié) |
| api | image construite depuis node:20-alpine | API REST : assistant IA, Agent Studio, formulaire, espace privé | front-net, back-net | 3000 (interne) |
| db | postgres:16-alpine | Stocke les agents créés et les demandes des clients | back-net | 5432 (privé) |
| adminer (optionnel) | adminer:4 | Interface web pour consulter la base | front-net, back-net | 8081 (local) |

### Mécanismes Docker utilisés

- **Réseaux** : front-net relie Nginx et l’API ; back-net, déclaré internal, relie l’API et PostgreSQL. Les conteneurs se trouvent par leur nom de service (api, db) grâce au DNS de Docker.
- **Healthchecks et depends\_on** : la base démarre d’abord, l’API attend qu’elle soit « healthy », puis Nginx attend l’API.
- **Volume pgdata** : les données survivent à docker compose down.
- **Fichier .env** : clé Groq, mot de passe de la base et identifiants de l’espace privé restent hors du code et de l’image.
- **Dockerfile de l’API** : image Alpine légère, dépendances installées avant le code pour profiter du cache, exécution avec l’utilisateur non-root node.

### Fonctionnalités du site

- **Site public** : une scène 3D temps réel (WebGL avec Three.js, inclus dans le projet) montre le noyau d'un agent relié aux systèmes de l'entreprise : ERP, CRM, e-mail, WhatsApp, documents, base de données et validation humaine. Au défilement, la caméra et les flux de données suivent les cinq étapes du travail d'un agent. Le site présente aussi un simulateur où un agent traite un cas réel dans huit secteurs, mes expertises, mes principes de production, ma méthode et un formulaire de contact.
- **Agent Studio** : le visiteur définit un agent (nom, rôle, consignes, ton, créativité) à partir de zéro ou d’un modèle. L’agent est enregistré dans PostgreSQL et on peut lui parler immédiatement.
- **Assistant IA** : il se présente après quelques secondes de visite. Grâce au function calling de Llama, il collecte le nom et l’e-mail du visiteur puis transmet la demande (rendez-vous, projet, partenariat) avec une priorité. Chaque conversation est enregistrée.
- **Espace privé /espace.html** : connexion par e-mail et mot de passe. On y trouve la boîte de réception des demandes (priorité, statut, réponse par e-mail), l’historique des conversations de l’assistant, et le briefing de l’agent.
- **Briefing de l’agent** : message d’accueil, présentation, offres, disponibilités, tarifs, questions fréquentes et consignes. L’assistant s’en sert pour répondre aux clients. On peut le tester avant de l’enregistrer, et mettre l’assistant en pause.

### Sécurité

| Risque | Mesure |
| --- | --- |
| Accès direct à la base | PostgreSQL sur un réseau interne, aucun port publié |
| Fuite de secrets | Variables dans .env, exclu de Git et de l’image |
| Prise de contrôle du conteneur | API exécutée en utilisateur non-root |
| Abus de l’IA ou spam | Limitation de débit : 20 requêtes/min sur l’IA, 5/min sur les formulaires |
| Injection SQL, XSS | Requêtes paramétrées, affichage par textContent, en-têtes Helmet et Nginx |
| Accès à l’espace privé | Connexion par e-mail et mot de passe, session signée dans un cookie protégé, tentatives limitées |

### Captures

![Fonctionnement en 3D](screenshots/10-fonctionnement-3d.png)

![Simulateur : un agent au travail](screenshots/06-secteurs.png)

![Espace privé : demandes](screenshots/05-espace-demandes.png)

![Briefing de l'agent](screenshots/09-espace-briefing.png)

## Installation et exécution

Le projet ne demande que Docker et une clé API Groq gratuite ; le guide complet est dans docs/GUIDE-ETAPES.md du dépôt.

1. Installer Docker : Docker Engine sous Linux (`curl -fsSL https://get.docker.com | sh`) ou Docker Desktop sous Windows et macOS.
2. Créer une clé API sur console.groq.com (menu API Keys).
3. Cloner le dépôt : `git clone https://github.com/<utilisateur>/younes-ai-portfolio-docker.git` puis `cd younes-ai-portfolio-docker`.
4. Créer le fichier de configuration : `cp .env.example .env`, puis renseigner GROQ\_API\_KEY, POSTGRES\_PASSWORD, OWNER\_EMAIL et OWNER\_PASSWORD.
5. Construire et lancer les conteneurs : `docker compose up -d --build` (ou `./scripts/deploy.sh`).
6. Vérifier : `docker compose ps` affiche les trois services « healthy » et `curl http://localhost:8080/api/health` renvoie `{"status":"ok"}`.
7. Ouvrir http://localhost:8080 pour le site et http://localhost:8080/espace.html pour l’espace privé.

### Commandes de gestion

| Commande | Effet |
| --- | --- |
| `docker compose logs -f api` | Suivre les journaux de l’API |
| `docker stats --no-stream` | Voir le CPU et la mémoire de chaque conteneur |
| `docker compose exec db psql -U younes -d agents_db` | Ouvrir la base de données |
| `docker compose exec web ping db` | Échoue : preuve que le web n’atteint pas la base |
| `docker compose restart api` | Redémarrer un seul service |
| `./scripts/backup-db.sh` | Sauvegarder la base dans backups/ |
| `docker compose down` / `down -v` | Arrêter en gardant / en effaçant les données |

## Résultats et perspectives

Le projet répond à tous les objectifs de l’énoncé : trois services web isolés tournent dans des conteneurs, communiquent par des réseaux Docker et se déploient avec une seule commande.

**Tests réalisés**

- Base de données initialisée par init.sql, avec trois agents de démonstration.
- Création d’agents, formulaire de contact et tableau de bord vérifiés de bout en bout à travers l’API.
- Enregistrement d’une demande de rendez-vous par l’assistant validé avec une réponse simulée du modèle ; le test avec la clé Groq réelle reste à faire.

**Difficultés rencontrées**

- Ordre de démarrage : l’API plantait si PostgreSQL n’était pas prêt. Résolu par les healthchecks et une boucle d’attente dans db.js.
- Un réseau interne ne peut pas publier de port : Adminer a été placé aussi sur front-net.
- init.sql ne s’exécute qu’au premier démarrage : modifier le schéma demande `docker compose down -v`.

**Perspectives**

- Mise en ligne sur un VPS ou un cloud (AWS, Azure, GCP) avec un nom de domaine.
- HTTPS avec Let’s Encrypt.
- Notification par e-mail à chaque demande prioritaire.
- Agents dotés d’outils et de mémoire (RAG).
- Intégration et déploiement continus (CI/CD) avec GitHub Actions.

## Conclusion

Ce mini-projet m’a permis de maîtriser la conteneurisation : construction d’images, orchestration multi-services, réseaux, volumes, healthchecks et gestion des secrets. Il prouve que Docker rend une application composée de plusieurs serveurs isolée, portable et reproductible, tout en servant de base réelle à mon activité d’AI Agentic Engineer.
