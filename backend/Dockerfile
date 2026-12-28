FROM node:22-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

FROM base AS build
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build

# Aplica as migrações e termina. Precisa do Prisma completo, que a API não leva.
FROM build AS migrate
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

FROM build AS production-modules
RUN npm prune --omit=dev

# A mesma imagem serve à API e ao worker: só o comando muda.
FROM base AS app
ENV NODE_ENV=production
COPY --from=production-modules /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3001
CMD ["node", "dist/src/main.js"]
