FROM node:26-alpine@sha256:86e5f875d14818ce8131f24a3e8936c20694140045b8f03b645e60534852424e AS base
RUN npm install --global corepack@0.37.0 && corepack enable pnpm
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
FROM quay.io/nginx/nginx-unprivileged:1.30-alpine-slim@sha256:169b069632fc542f6cee7a4bc7df2c50c27364faa26df14a0fbff44ea2092607 AS runner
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
