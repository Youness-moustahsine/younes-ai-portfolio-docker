# Younes Moustahsine â€” Agents IA pour les entreprises

### Mini Projet 3 : DÃ©ploiement de serveurs web via conteneurs Docker

**RÃ©alisÃ© par : Younes MOUSTAHSINE**, ingÃ©nieur en IA agentique et entrepreneur

![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-1.27-009639?logo=nginx&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Groq](https://img.shields.io/badge/IA-Llama%20via%20Groq-5546D6)

![Accueil du site](docs/screenshots/01-accueil.png)

---

## Sommaire
1. [Contexte](#1-contexte)
2. [ProblÃ©matique](#2-problÃ©matique)
3. [Objectifs](#3-objectifs)
4. [Solution proposÃ©e](#4-solution-proposÃ©e)
5. [Installation](#5-installation)
6. [ExÃ©cution et utilisation](#6-exÃ©cution-et-utilisation)
7. [Structure du projet](#7-structure-du-projet)
8. [API](#8-api)
9. [RÃ©sultats et perspectives](#9-rÃ©sultats-et-perspectives)

---

## 1. Contexte

Les applications web modernes combinent plusieurs serveurs : un site public, une API, une base de donnÃ©es et parfois un service d'intelligence artificielle. Les machines virtuelles classiques les isolent bien, mais elles sont lourdes : chaque VM embarque un systÃ¨me complet, dÃ©marre lentement et consomme beaucoup de mÃ©moire.

La **virtualisation lÃ©gÃ¨re par conteneurs** rÃ©pond Ã  ce besoin : un conteneur Docker partage le noyau de l'hÃ´te, dÃ©marre en quelques secondes et emporte tout ce dont l'application a besoin. **Docker Compose** dÃ©crit plusieurs conteneurs, leurs rÃ©seaux et leurs volumes dans un seul fichier.

J'ai appliquÃ© ce mini-projet Ã  un cas rÃ©el : **mon portfolio d'AI Agentic Engineer**, avec une plateforme de crÃ©ation d'agents IA et un assistant IA qui gÃ¨re les demandes des visiteurs.

## 2. ProblÃ©matique

> Comment dÃ©ployer plusieurs services web (serveur web, API, base de donnÃ©es) de maniÃ¨re **isolÃ©e**, **sÃ©curisÃ©e** et **portable**, pour qu'ils fonctionnent ensemble et dÃ©marrent avec **une seule commande** sur n'importe quelle machine ?

- **Isolation** : empÃªcher un service exposÃ© Ã  Internet d'accÃ©der directement Ã  la base de donnÃ©es.
- **Communication** : permettre aux conteneurs de se trouver sans adresses IP fixes.
- **Ordre de dÃ©marrage** : faire attendre l'API tant que la base n'est pas prÃªte.
- **Persistance** : garder les donnÃ©es quand les conteneurs sont supprimÃ©s.
- **SÃ©curitÃ©** : stocker les secrets (clÃ© d'API, mots de passe) hors du code.

## 3. Objectifs

**Objectifs pÃ©dagogiques (Ã©noncÃ©)**
1. Utiliser Docker pour la virtualisation lÃ©gÃ¨re via conteneurs.
2. DÃ©ployer et gÃ©rer plusieurs services web de maniÃ¨re isolÃ©e et portable.
3. Mettre en Å“uvre Docker Compose, un serveur web (Nginx et Node.js) et une base de donnÃ©es (PostgreSQL).

**Objectifs fonctionnels du site**
1. PrÃ©senter mes expertises et mes offres d'agents IA par secteur (banque, industrie, logistique, commerce, santÃ©, immobilier, RH, services publics).
2. Offrir une plateforme (Agent Studio) oÃ¹ chaque visiteur crÃ©e et teste son propre agent IA.
3. IntÃ©grer un assistant IA (Llama via Groq) qui rÃ©pond aux clients et transmet les demandes importantes (rendez-vous, projets, partenariats).
4. Me donner un **espace privÃ© avec connexion** : boÃ®te de rÃ©ception des demandes, historique des conversations de l'assistant, et **briefing de l'agent** pour lui dire quoi rÃ©pondre.

## 4. Solution proposÃ©e

### Architecture

```
                                   â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
                                   â”‚ API Groq (Llama) â”‚
                                   â””â”€â”€â”€â”€â”€â”€â”€â”€â–²â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                                            â”‚ HTTPS
 Navigateur â”€â”€:8080â”€â”€â–¶ â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â” /api â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  SQL  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
                       â”‚ web Â· Nginx â”‚â”€â”€â”€â”€â”€â–¶â”‚ api Â· Node.jsâ”‚â”€â”€â”€â”€â”€â”€â–¶â”‚ db Â· PostgreSQL  â”‚
                       â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜      â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜       â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                       â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ front-net â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                                            â””â”€â”€â”€â”€â”€â”€â”€â”€ back-net (interne) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

| Service | Image | RÃ´le | RÃ©seaux | Port |
|---|---|---|---|---|
| `web` | nginx:1.27-alpine | Site statique + reverse proxy `/api/` | front-net | 8080 â†’ 80 (publiÃ©) |
| `api` | construite depuis node:20-alpine | API REST : assistant IA, Agent Studio, contact, admin | front-net, back-net | 3000 (interne) |
| `db` | postgres:16-alpine | Agents crÃ©Ã©s et demandes des clients | back-net | 5432 (privÃ©) |
| `adminer` *(optionnel)* | adminer:4 | Interface web de la base | front-net, back-net | 8081 (local) |

### MÃ©canismes Docker
- **RÃ©seaux** : `back-net` est `internal` â€” PostgreSQL n'a ni port publiÃ© ni accÃ¨s Internet.
- **Healthchecks + depends_on** : db â†’ api â†’ web dÃ©marrent dans l'ordre.
- **Volume `pgdata`** : les donnÃ©es survivent Ã  `docker compose down`.
- **Fichier `.env`** : secrets hors du code et de l'image.
- **Dockerfile** : image Alpine, cache des dÃ©pendances, utilisateur non-root.

### FonctionnalitÃ©s

**Site public** : une scÃ¨ne 3D temps rÃ©el (WebGL, Three.js) montre le Â« noyau Â» d'un agent reliÃ© aux systÃ¨mes de l'entreprise (ERP, CRM, e-mail, WhatsApp, documents, base de donnÃ©es, validation humaine). En faisant dÃ©filer la page, la camÃ©ra et les flux de donnÃ©es suivent les 5 Ã©tapes du travail d'un agent. Typographie Geist, design sombre et technique.

![Fonctionnement en 3D](docs/screenshots/10-fonctionnement-3d.png)

| Un agent au travail | Assistant IA |
|---|---|
| ![Secteurs](docs/screenshots/06-secteurs.png) | ![Assistant](docs/screenshots/02-assistant.png) |
| Simulateur : un agent traite un cas rÃ©el par secteur (8 secteurs), Ã©tape par Ã©tape, avec l'outil utilisÃ© et la validation humaine | S'ouvre aprÃ¨s quelques secondes, rÃ©pond et transmet les demandes par *function calling* |

**Espace privÃ©** (`/espace.html`, connexion par e-mail et mot de passe)

| Demandes | Conversations | Briefing de l'agent |
|---|---|---|
| ![Demandes](docs/screenshots/05-espace-demandes.png) | ![Conversations](docs/screenshots/08-espace-conversations.png) | ![Briefing](docs/screenshots/09-espace-briefing.png) |
| Toutes les demandes (formulaire + assistant), prioritÃ©, statut, rÃ©ponse par e-mail | Chaque Ã©change entre un visiteur et l'assistant, liÃ© Ã  la demande transmise | Accueil, prÃ©sentation, offres, disponibilitÃ©s, tarifs, FAQ, consignes ; test avant enregistrement ; assistant activable ou en pause |

### SÃ©curitÃ©
| Risque | Mesure |
|---|---|
| AccÃ¨s direct Ã  la base | RÃ©seau interne, aucun port publiÃ© |
| Fuite de secrets | `.env` exclu de Git et de l'image |
| Prise de contrÃ´le du conteneur | API en utilisateur non-root |
| Abus de l'IA / spam | Rate limiting (20 req/min IA, 5 req/min formulaires) |
| Injection SQL / XSS | RequÃªtes paramÃ©trÃ©es, `textContent`, en-tÃªtes Helmet + Nginx |
| AccÃ¨s Ã  l'espace privÃ© | Connexion par e-mail + mot de passe, session signÃ©e (HMAC) dans un cookie HttpOnly / SameSite=Strict, 10 essais par 15 min |

## 5. Installation

### PrÃ©requis
- **Docker** et **Docker Compose v2**
  - Linux : `curl -fsSL https://get.docker.com | sudo sh` puis `sudo usermod -aG docker $USER`
  - Windows / macOS : [Docker Desktop](https://www.docker.com/products/docker-desktop/) (WSL 2 sous Windows)
- **Git**
- Une **clÃ© API Groq** gratuite : [console.groq.com](https://console.groq.com) â†’ *API Keys*

VÃ©rifier :
```bash
docker --version
docker compose version
```

### Ã‰tapes
```bash
# 1. Cloner le dÃ©pÃ´t
git clone https://github.com/Youness-moustahsine/younes-ai-portfolio-docker.git
cd younes-ai-portfolio-docker

# 2. CrÃ©er le fichier de configuration
cp .env.example .env          # Windows PowerShell : copy .env.example .env
```

Ã‰diter `.env` :
```env
GROQ_API_KEY=gsk_votre_cle
GROQ_MODEL=llama-3.3-70b-versatile
POSTGRES_PASSWORD=UnMotDePasseFort
OWNER_EMAIL=votre@email.com            # identifiant de votre espace
OWNER_PASSWORD=UnMotDePasseFort         # 8 caractÃ¨res minimum
SESSION_SECRET=une-longue-valeur        # ex. : openssl rand -hex 32
WEB_PORT=8080
```
> Si Groq refuse le modÃ¨le, choisir un modÃ¨le Llama disponible sur [console.groq.com/docs/models](https://console.groq.com/docs/models).

## 6. ExÃ©cution et utilisation

### Option A â€” Sans Docker (test rapide, Node.js 20+ seulement)

L'API dÃ©tecte l'absence de `DATABASE_URL` et utilise une base PostgreSQL embarquÃ©e ([PGlite](https://pglite.dev)) enregistrÃ©e dans `api/local-data/`. Express sert aussi le site : pas besoin de Nginx.

```bash
cp .env.example .env      # puis mettre GROQ_API_KEY, OWNER_EMAIL et OWNER_PASSWORD
cd api
npm install
npm start
```
Site : http://localhost:3000 Â· Mon espace : http://localhost:3000/espace.html

Raccourcis : `./scripts/start-local.sh` (Linux / macOS) ou double-clic sur `scripts\start-local.bat` (Windows).

### Option B â€” Avec Docker (dÃ©ploiement du mini-projet)

```bash
docker compose up -d --build     # ou : ./scripts/deploy.sh
```

VÃ©rifier :
```bash
docker compose ps                          # 3 services "healthy"
curl http://localhost:8080/api/health      # {"status":"ok","db":"up","ai":"groq"}
```

| URL | Contenu |
|---|---|
| http://localhost:8080 | Portfolio, Agent Studio, assistant IA, contact |
| http://localhost:8080/espace.html | Mon espace (OWNER_EMAIL + OWNER_PASSWORD) |
| http://localhost:8081 | Adminer, aprÃ¨s `docker compose --profile tools up -d adminer` |

### Commandes utiles
| Commande | Effet |
|---|---|
| `docker compose logs -f api` | Journaux de l'API |
| `docker stats --no-stream` | CPU / mÃ©moire par conteneur |
| `docker compose exec db psql -U younes -d agents_db` | Ouvrir la base |
| `docker compose exec web ping db` | Ã‰choue : preuve de l'isolation rÃ©seau |
| `docker compose restart api` | RedÃ©marrer un seul service |
| `./scripts/backup-db.sh` | Sauvegarder la base |
| `docker compose down` / `down -v` | ArrÃªter (garder / effacer les donnÃ©es) |

### DÃ©pannage
| ProblÃ¨me | Solution |
|---|---|
| `port is already allocated` | Changer `WEB_PORT` dans `.env` |
| Â« clÃ© Groq manquante Â» | Renseigner `GROQ_API_KEY` puis `docker compose up -d api` |
| Â« Espace non configurÃ© Â» | Renseigner OWNER_EMAIL et OWNER_PASSWORD (8 caractÃ¨res min.) dans `.env`, puis relancer |
| Tables absentes | `docker compose down -v` puis `docker compose up -d` |

ðŸ“˜ Guide dÃ©taillÃ© : [docs/GUIDE-ETAPES.md](docs/GUIDE-ETAPES.md) Â· ðŸ“„ Compte rendu : [docs/COMPTE-RENDU.md](docs/COMPTE-RENDU.md) Â· ðŸŽžï¸ PrÃ©sentation : [docs/Presentation-MiniProjet3-Younes-MOUSTAHSINE.pptx](docs/Presentation-MiniProjet3-Younes-MOUSTAHSINE.pptx)

## 7. Structure du projet

```
â”œâ”€â”€ docker-compose.yml      # Orchestration des services
â”œâ”€â”€ .env.example            # ModÃ¨le de configuration
â”œâ”€â”€ nginx/nginx.conf        # Serveur web + reverse proxy
â”œâ”€â”€ frontend/               # Site (index.html, espace.html, css, js, assets)
â”œâ”€â”€ api/                    # API Node.js (Dockerfile, src/server.js, groq.js, db.js, profile.js)
â”œâ”€â”€ db/init.sql             # SchÃ©ma + agents de dÃ©monstration
â”œâ”€â”€ scripts/                # deploy.sh, backup-db.sh
â””â”€â”€ docs/                   # Guide, compte rendu, prÃ©sentation, captures
```

## 8. API

| MÃ©thode | Route | Description |
|---|---|---|
| GET | `/api/health` | Ã‰tat de l'API et de la base |
| GET | `/api/assistant/config` | Message d'accueil et Ã©tat de l'assistant |
| POST | `/api/assistant` | Assistant IA (Groq + outil `create_contact_request`), conversation enregistrÃ©e |
| POST | `/api/contact` | Formulaire de contact |
| GET / POST | `/api/agents` | Lister / crÃ©er des agents (Agent Studio) |
| POST | `/api/agents/:id/chat` | Discuter avec un agent |
| POST | `/api/auth/login` Â· `/api/auth/logout` | Connexion / dÃ©connexion de l'espace |
| GET | `/api/owner/overview` | Compteurs de l'espace *(connectÃ©)* |
| GET / PATCH | `/api/owner/requests[/:id]` | Demandes, changement de statut *(connectÃ©)* |
| GET | `/api/owner/conversations[/:id]` | Conversations de l'assistant *(connectÃ©)* |
| GET / PUT | `/api/owner/brief` | Briefing de l'agent *(connectÃ©)* |
| POST | `/api/owner/brief/test` | Tester le briefing sans l'enregistrer *(connectÃ©)* |
| GET / DELETE | `/api/owner/agents[/:id]` | GÃ©rer les agents crÃ©Ã©s *(connectÃ©)* |

## 9. RÃ©sultats et perspectives

âœ… Trois services web isolÃ©s, communiquant par des rÃ©seaux Docker, dÃ©ployÃ©s avec une seule commande.

**Perspectives** : mise en ligne sur un VPS ou un cloud, HTTPS (Let's Encrypt), notification e-mail des demandes prioritaires, agents avec outils et mÃ©moire (RAG), CI/CD avec GitHub Actions.

---

Personnalisation : ce que dit l'assistant se rÃ¨gle dans **Mon espace â†’ Briefing de l'agent** ; expertises dans `api/src/profile.js`, scÃ©narios du simulateur dans `frontend/js/sectors.js`, scÃ¨ne 3D dans `frontend/js/scene.js` ; couleurs en haut de `frontend/css/style.css`.

**Licence** : MIT â€” Â© 2026 Younes MOUSTAHSINE
