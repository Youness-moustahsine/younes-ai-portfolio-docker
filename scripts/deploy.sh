#!/usr/bin/env bash
# Déploiement en une commande du portfolio AI Agent Creator
set -euo pipefail
cd "$(dirname "$0")/.."

command -v docker >/dev/null || { echo "❌ Docker n'est pas installé"; exit 1; }

if [ ! -f .env ]; then
  cp .env.example .env
  echo "⚠️  Fichier .env créé. Renseignez GROQ_API_KEY, POSTGRES_PASSWORD, OWNER_EMAIL et OWNER_PASSWORD puis relancez."
  exit 1
fi

echo "🐳 Construction et démarrage des conteneurs…"
docker compose up -d --build

echo "⏳ Attente de l'API…"
PORT=$(grep -E '^WEB_PORT=' .env | cut -d= -f2); PORT=${PORT:-8080}
for i in $(seq 1 30); do
  if curl -fs "http://localhost:${PORT}/api/health" >/dev/null 2>&1; then
    echo "✅ Site en ligne : http://localhost:${PORT}"
    echo "🔐 Mon espace   : http://localhost:${PORT}/espace.html"
    docker compose ps
    exit 0
  fi
  sleep 2
done
echo "❌ L'API ne répond pas. Logs :"; docker compose logs --tail=50 api; exit 1
