#!/usr/bin/env bash
# Sauvegarde de la base PostgreSQL du conteneur yai-db
set -euo pipefail
cd "$(dirname "$0")/.."
source .env
mkdir -p backups
FILE="backups/${POSTGRES_DB:-agents_db}_$(date +%Y%m%d_%H%M).sql"
docker compose exec -T db pg_dump -U "${POSTGRES_USER:-younes}" "${POSTGRES_DB:-agents_db}" > "$FILE"
echo "✅ Sauvegarde : $FILE"
# Restauration : docker compose exec -T db psql -U younes -d agents_db < backups/fichier.sql
