FROM node:26-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS base
RUN npm install --global corepack@0.37.0 && corepack enable pnpm
WORKDIR /app

# ---- Dependencies ----
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/shared/package.json ./packages/shared/package.json
RUN pnpm install --frozen-lockfile --filter api --filter shared --prod=false

# ---- Production dependencies ----
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/package.json
COPY packages/shared/package.json ./packages/shared/package.json
RUN pnpm install --frozen-lockfile --filter api --filter shared --prod

# ---- Build ----
FROM base AS builder
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY apps/api/package.json ./apps/api/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY apps/api ./apps/api
COPY packages/shared ./packages/shared
WORKDIR /app/apps/api
RUN ./node_modules/.bin/prisma generate
RUN pnpm build

# ---- Runner ----
FROM base AS runner
ENV NODE_ENV=production
# The pinned digest lags behind Alpine security updates, so refresh its packages
RUN apk upgrade --no-cache
# Every npm release bundles a vulnerable brace-expansion; nothing here needs npm,
# nor Corepack or pnpm, so drop them and call the Prisma CLI straight from node_modules/.bin
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/pnpm /usr/local/bin/pnpx
WORKDIR /app/apps/api
COPY --from=builder /app/apps/api/dist ./dist
COPY --from=prod-deps /app/apps/api/node_modules ./node_modules
COPY --from=prod-deps /app/node_modules /app/node_modules
COPY --from=builder /app/apps/api/prisma ./prisma
COPY --from=builder /app/apps/api/prisma.config.ts ./prisma.config.ts
RUN ./node_modules/.bin/prisma generate
# Ensure node user can write to prisma engines
RUN chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "dist/apps/api/src/main"]
