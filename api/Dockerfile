# Image légère Node.js
FROM node:20-alpine

WORKDIR /app

# Installer d'abord les dépendances (meilleur cache Docker)
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

# Copier le code
COPY src ./src

# Exécuter avec un utilisateur non-root
USER node

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "src/server.js"]
