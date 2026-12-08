FROM node:22-alpine@sha256:16e22a550f3863206a3f701448c45f7912c6896a62de43add43bb9c86130c3e2 AS base
RUN corepack enable pnpm
WORKDIR /app

# ---- Dependencies ----
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY packages/shared/package.json ./packages/shared/package.json
RUN pnpm install --frozen-lockfile --filter web --filter api --filter shared

# ---- Build ----
FROM base AS builder
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY apps/web/package.json ./apps/web/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY apps/web ./apps/web
COPY apps/api/test/postgres.ts ./apps/api/test/postgres.ts
COPY packages/shared ./packages/shared
WORKDIR /app/apps/web
# VITE_ variables are injected at build time
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm build

# ---- Runner (Nginx, unprivileged) ----
FROM quay.io/nginx/nginx-unprivileged:1.30-alpine-slim@sha256:b0e2380aaf8e6e64528e8e3bd2ca580c358b510388395d65aead739a0eb56b7b AS runner
USER root
# The pinned digest lags behind Alpine security updates, so refresh its packages
RUN apk upgrade --no-cache
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY apps/web/security-headers.conf /etc/nginx/conf.d/security-headers.conf
COPY apps/web/proxy-hide-headers.conf /etc/nginx/conf.d/proxy-hide-headers.conf
USER 101
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
