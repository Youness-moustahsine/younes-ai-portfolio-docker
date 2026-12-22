#!/usr/bin/env bash
# Lancer le projet SANS Docker (Node.js seulement)
set -e
cd "$(dirname "$0")/.."
command -v node >/dev/null || { echo "❌ Installez Node.js 20+ : https://nodejs.org"; exit 1; }
[ -f .env ] || cp .env.example .env
cd api
npm install
npm start
