# Guide des étapes — Mini Projet 3
## Déploiement de serveurs web via conteneurs Docker
### Portfolio « AI Agent Creator » — Younes MOUSTAHSINE

---

## 0. Objectifs du mini-projet (rappel de l'énoncé)

| Objectif de l'énoncé | Comment ce projet y répond |
|---|---|
| Utiliser Docker pour la virtualisation légère via conteneurs | 3 conteneurs (Nginx, Node.js, PostgreSQL) au lieu de 3 VM |
| Déployer et gérer plusieurs services web de manière isolée | 1 service = 1 conteneur, 2 réseaux séparés (`front-net`, `back-net` interne) |
| … et portable | Tout le projet démarre avec **une seule commande** sur Linux, Windows ou macOS |
| Technos : Docker / Docker Compose | `docker-compose.yml` + `api/Dockerfile` |
| Serveurs web : Apache, Nginx ou Node.js | **Nginx** (serveur web + reverse proxy) **et Node.js** (API) |
| Base de données MySQL ou PostgreSQL (optionnelle) | **PostgreSQL 16** avec volume persistant |

---

## 1. Prérequis

### Option A — Linux (Ubuntu / Debian)
```bash
# Installer Docker Engine + plugin Compose
sudo apt update
sudo apt install -y ca-certificates curl
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER      # utiliser docker sans sudo
newgrp docker                      # (ou se déconnecter / reconnecter)

# Vérifier
docker --version
docker compose version
docker run --rm hello-world
```

### Option B — Windows / macOS
1. Télécharger et installer **Docker Desktop** : https://www.docker.com/products/docker-desktop/
2. Sous Windows, activer **WSL 2** quand l'installeur le demande.
3. Lancer Docker Desktop, puis dans un terminal (PowerShell) : `docker --version` et `docker compose version`.

### Clé API Groq (gratuite)
1. Aller sur https://console.groq.com → se connecter.
2. Menu **API Keys** → **Create API Key** → copier la clé (`gsk_…`).
3. Vérifier le nom du modèle Llama disponible dans **Docs → Models** (par défaut le projet utilise `llama-3.3-70b-versatile`, modifiable dans `.env`).

---

## 2. Structure du projet

```
portfolio-ai-agents/
├── docker-compose.yml        # Orchestration des 3 services (+ adminer optionnel)
├── .env.example              # Modèle de variables d'environnement (secrets)
├── nginx/
│   └── nginx.conf            # Serveur web + reverse proxy /api → api:3000
├── frontend/                 # Site statique servi par Nginx
│   ├── index.html            # Portfolio + Agent Studio + Contact + Assistant
│   ├── espace.html           # Espace privé : demandes, conversations, briefing
│   ├── css/style.css
│   ├── js/scene.js           # Scène 3D WebGL (Three.js)
│   ├── js/main.js | sectors.js | studio.js | assistant.js | espace.js
│   ├── vendor/three/         # Bibliothèque Three.js incluse (aucun CDN)
│   └── assets/younes.jpg
├── api/                      # API Node.js (Express)
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── server.js         # Routes : assistant, agents, contact, espace privé
│       ├── auth.js           # Connexion à l'espace (session signée)
│       ├── groq.js           # Client Groq (Llama) + function calling
│       ├── db.js             # Connexion PostgreSQL (avec attente au démarrage)
│       └── profile.js        # Infos de Younes utilisées par l'assistant
├── db/
│   └── init.sql              # Tables agents + requests et données de démo
├── scripts/
│   ├── deploy.sh             # Déploiement en une commande
│   └── backup-db.sh          # Sauvegarde de la base
└── docs/
    ├── GUIDE-ETAPES.md       # Ce guide
    └── screenshots/
```

---

## 2 bis. Tester d'abord sans Docker

Si Docker pose problème, le site fonctionne avec Node.js seul (base PostgreSQL embarquée PGlite, site servi par Express) :

```bash
cp .env.example .env     # mettre GROQ_API_KEY, OWNER_EMAIL et OWNER_PASSWORD
cd api && npm install && npm start
```
Ouvrir http://localhost:3000. Sous Windows : double-clic sur `scripts\start-local.bat`.

## 3. Étapes d'exécution (avec Docker)

### Étape 1 — Récupérer le projet
Décompresser l'archive puis ouvrir un terminal dans le dossier :
```bash
cd portfolio-ai-agents
```

### Étape 2 — Configurer les variables d'environnement
```bash
cp .env.example .env          # Windows PowerShell : copy .env.example .env
```
Éditer `.env` :
```env
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxx
GROQ_MODEL=llama-3.3-70b-versatile
POSTGRES_PASSWORD=UnMotDePasseFort!
OWNER_EMAIL=votre@email.com
OWNER_PASSWORD=UnMotDePasseFort
SESSION_SECRET=une-longue-valeur-aleatoire
WEB_PORT=8080
```
> 💡 Générer une valeur aléatoire : `openssl rand -hex 32`
> ⚠️ Ne jamais publier le fichier `.env` (il est ignoré par `.gitignore`).

### Étape 3 — Construire et démarrer les conteneurs
```bash
docker compose up -d --build
```
Ce que fait Docker :
1. Crée les réseaux `front-net` et `back-net` (interne).
2. Crée le volume `pgdata`.
3. Démarre **db** (PostgreSQL) et exécute `init.sql` au premier lancement.
4. Construit l'image **api** depuis `api/Dockerfile` puis la démarre quand la BD est *healthy*.
5. Démarre **web** (Nginx) quand l'API est *healthy*.

### Étape 4 — Vérifier le déploiement
```bash
docker compose ps                 # les 3 services doivent être "running (healthy)"
docker compose logs -f api        # voir "✅ Connecté à PostgreSQL" et "🚀 API prête"
curl http://localhost:8080/api/health
# {"status":"ok","db":"up","ai":"groq"}
```

### Étape 5 — Tester le site
| URL | Ce qu'on teste |
|---|---|
| http://localhost:8080 | Portfolio. L'assistant IA s'ouvre automatiquement après ~4 s |
| Section **Agent Studio** | Créer un agent (ou choisir un modèle), puis discuter avec lui |
| Assistant IA | Demander « Je veux planifier un meeting » → donner nom + e-mail → la demande est enregistrée |
| Section **Contact** | Envoyer le formulaire |
| http://localhost:8080/espace.html | Se connecter → demandes, conversations, briefing de l'agent |

### Étape 6 — Démontrer l'isolation et la gestion des conteneurs
```bash
# Les conteneurs et leurs IP
docker network inspect younes-ai-portfolio_back-net

# La BD n'est PAS accessible depuis le web (isolation réseau)
docker compose exec web ping -c 1 db        # échoue : web n'est pas sur back-net
docker compose exec api wget -qO- http://web/healthz   # fonctionne : api est sur front-net

# Entrer dans la base de données
docker compose exec db psql -U younes -d agents_db -c "SELECT id,name,role,runs FROM agents;"
docker compose exec db psql -U younes -d agents_db -c "SELECT name,type,priority,status FROM requests;"

# Ressources utilisées par chaque conteneur
docker stats --no-stream

# Redémarrer un seul service sans toucher aux autres
docker compose restart api

# Scalabilité : montrer que le service est indépendant
docker compose stop web && docker compose start web
```

### Étape 7 — (Optionnel) Interface Adminer pour la base
```bash
docker compose --profile tools up -d adminer
```
Ouvrir http://localhost:8081 → Système : PostgreSQL, Serveur : `db`, Utilisateur/Mot de passe/BD : ceux du `.env`.

### Étape 8 — Persistance des données
```bash
docker compose down          # supprime les conteneurs…
docker compose up -d         # …mais les agents et demandes sont toujours là (volume pgdata)
```
Sauvegarde :
```bash
./scripts/backup-db.sh       # crée backups/agents_db_AAAAMMJJ_HHMM.sql
```

### Étape 9 — Mise à jour du site
- Modifier un fichier dans `frontend/` → rafraîchir le navigateur (volume monté, pas de rebuild).
- Modifier l'API dans `api/src/` → `docker compose up -d --build api`.
- Modifier les infos de l'assistant → `api/src/profile.js` puis rebuild de `api`.

### Étape 10 — Arrêt et nettoyage
```bash
docker compose down          # arrêter (garde les données)
docker compose down -v       # arrêter ET supprimer les données
docker image prune -f        # nettoyer les images inutilisées
```

---

## 4. Mise en ligne (bonus)
1. Louer un VPS Ubuntu (ou une VM AWS / Azure / GCP).
2. Installer Docker (Étape 1), copier le projet (`scp` ou `git clone`).
3. `WEB_PORT=80` dans `.env`, puis `docker compose up -d --build`.
4. Pointer le nom de domaine vers l'IP du serveur.
5. Ajouter HTTPS (ex. Certbot ou un proxy comme Caddy/Traefik devant Nginx).

---

## 5. Fonctionnement de l'assistant IA (Groq + Llama)
1. Le visiteur écrit → `POST /api/assistant` avec l'historique.
2. L'API envoie à Groq : *prompt système* (profil de Younes) + historique + **outil** `create_contact_request`.
3. Si le visiteur veut un meeting/projet, Llama collecte nom + e-mail puis **appelle l'outil**.
4. L'API exécute l'outil → `INSERT` dans la table `requests` (priorité, date souhaitée…).
5. Llama confirme au visiteur ; Younes voit la demande et la conversation dans `espace.html`.
6. Ce que dit l'assistant dépend du **briefing** que Younes règle dans son espace (table `assistant_brief`).

---

## 6. Sécurité mise en place
- Secrets dans `.env` (jamais dans le code ni dans l'image).
- PostgreSQL sur un réseau **interne** sans port exposé.
- API exécutée en utilisateur **non-root** dans le conteneur.
- En-têtes de sécurité (Helmet + Nginx), limitation de débit (rate-limit) sur l'IA et les formulaires.
- Requêtes SQL paramétrées (anti-injection), échappement HTML (anti-XSS).
- Tableau de bord protégé par jeton.

---

## 7. Dépannage
| Problème | Solution |
|---|---|
| `port is already allocated` | Changer `WEB_PORT` dans `.env` (ex. 8090) |
| L'assistant dit « clé Groq manquante » | Vérifier `GROQ_API_KEY` dans `.env` puis `docker compose up -d api` |
| Erreur `Groq 400 … model` | Le modèle a changé : mettre un modèle valide de console.groq.com dans `GROQ_MODEL` |
| « Espace non configuré » | Renseigner OWNER_EMAIL et OWNER_PASSWORD (8 caractères min.) dans `.env` |
| Tables absentes | `init.sql` ne s'exécute qu'au 1er démarrage : `docker compose down -v` puis `up -d` |
| Voir les erreurs | `docker compose logs api` / `docker compose logs web` |
