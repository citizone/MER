# syntax=docker/dockerfile:1
# MER storefront (Nuxt, @mer/storefront) — OPT-IN image for the
# "nuxt" Compose profile in compose.prod.yaml. The Next.js web app
# (apps/web, infra/docker/Dockerfile target runtime-web) remains the
# production storefront until the owner picks Next or Nuxt as the
# official frontend; this image exists so the Nuxt storefront can be
# built and run side by side without touching that routing.
#
# Build context is the REPO ROOT (like infra/docker/Dockerfile):
# @mer/storefront is a pnpm-workspace package and the only lockfile
# is the root pnpm-lock.yaml, so a standalone context here could not
# install reproducibly.
#   docker build -f apps/storefront/Dockerfile .
#
# Stages mirror infra/docker/Dockerfile: base -> deps (pnpm store
# fetched from the lockfile, install from workspace manifests before
# sources land) -> build (nuxt build -> apps/storefront/.output)
# -> runtime (the build stage itself; copying the tree into a fresh
# image would re-export node_modules as a new layer every rebuild).

FROM node:22.22.0-bookworm-slim AS base
WORKDIR /srv
RUN --mount=type=cache,target=/root/.npm \
    npm install -g pnpm@10.28.2

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm fetch --frozen-lockfile
COPY apps/api/package.json ./apps/api/package.json
COPY apps/storefront/package.json ./apps/storefront/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY apps/worker/package.json ./apps/worker/package.json
COPY packages/api-client/package.json ./packages/api-client/package.json
COPY packages/backend-modules/package.json ./packages/backend-modules/package.json
COPY packages/backend-platform/package.json ./packages/backend-platform/package.json
COPY packages/contracts/package.json ./packages/contracts/package.json
COPY packages/i18n/package.json ./packages/i18n/package.json
COPY packages/tooling/package.json ./packages/tooling/package.json
COPY packages/ui/package.json ./packages/ui/package.json
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --offline
COPY . .

FROM deps AS build
# Public runtime config is also read at build time by nuxt.config.ts
# (runtimeConfig.public.apiBase/siteUrl/siteKey); Nitro re-reads the
# same NUXT_PUBLIC_* names at container start, so the compose
# environment can still override what was baked here.
ARG NUXT_PUBLIC_API_BASE=https://api.mercms.shop/api/v1
ARG NUXT_PUBLIC_SITE_URL=https://mercms.shop
ARG NUXT_PUBLIC_SITE_KEY=mercms
ENV NUXT_PUBLIC_API_BASE=${NUXT_PUBLIC_API_BASE} \
    NUXT_PUBLIC_SITE_URL=${NUXT_PUBLIC_SITE_URL} \
    NUXT_PUBLIC_SITE_KEY=${NUXT_PUBLIC_SITE_KEY}
# Explicit heap for the build step only (not ENV: the runtime
# container cap is far smaller), same rationale as the web build.
# .output is chowned to the runtime `node` user in the SAME layer
# as the build so no later chown layer copies the tree up; Nitro's
# SWR route rules cache under .output at runtime.
RUN NODE_OPTIONS=--max-old-space-size=3072 \
    pnpm --filter @mer/storefront build \
 && chown -R node:node apps/storefront/.output

FROM build AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    HEALTHCHECK_URL=http://127.0.0.1:3000/
# Never run as root (ARCH-11).
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=10s --start-period=60s --retries=12 \
  CMD node -e "fetch(process.env.HEALTHCHECK_URL || 'http://127.0.0.1:3000/', { signal: AbortSignal.timeout(8000) }).then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"
CMD ["node", "apps/storefront/.output/server/index.mjs"]
