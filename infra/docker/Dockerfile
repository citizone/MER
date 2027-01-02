# syntax=docker/dockerfile:1
# MER monorepo images (ARCH-11) — two targets sharing the deps layers:
#   runtime-api  migrate/api/worker (tsx runs the TS sources directly, so
#                no compile step is needed to ship a backend change)
#   runtime-web  the @mer/web storefront (tsc gate + Next build)
# Splitting the targets means a backend-only change no longer pays for
# the tsc typecheck + web Next build, and vice versa.
#
# Stages: base -> deps (pnpm store fetched from the lockfile only, cacheable;
#         install runs on workspace manifests BEFORE sources are copied, so
#         source-only changes do not re-run it — see docs/deployment.md §12)
#         -> build (typecheck + web build, web target only).
#
# The runtime targets extend deps/build directly instead of COPYing the
# whole tree into a fresh image: that copy re-exported the full
# node_modules (~470 MB) as a new layer on EVERY rebuild.
#
# NOTE (production runtime): the api/worker entry points still execute the
# TypeScript sources through `tsx` (see root package.json scripts dev:api /
# dev:worker) and the web app is served by `next start`, so the images
# intentionally ship the full workspace (sources + node_modules + .next).
# Do NOT prune devDependencies until the entry points are compiled to plain
# JS; see docs/runbooks/deployment-docker-ssl.md, section "Known limits".

FROM node:22.22.0-bookworm-slim AS base
WORKDIR /srv
RUN --mount=type=cache,target=/root/.npm \
    npm install -g pnpm@10.28.2

FROM base AS deps
# Fetch the pnpm store from the lockfile alone so this layer is reused
# unless dependencies actually change. The BuildKit cache mount keeps the
# store across builds even when a layer is invalidated, so a lockfile
# change downloads only the delta instead of the full store.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm fetch --frozen-lockfile
# Install from the workspace MANIFESTS only, before any source is copied.
# pnpm links the workspace from these manifests; the `COPY . .` below then
# lands the real sources over them. This keeps the (comparatively slow)
# install layer valid across source-only changes — previously ANY file
# change in the context re-ran the install.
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
ENV NEXT_TELEMETRY_DISABLED=1
# Canonical public URL for SEO metadata (primary domain mercms.com).
ARG NEXT_PUBLIC_SITE_URL=https://mercms.com
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
# GA4 measurement ID inlined into @mer/web at build time; empty keeps
# the default property in apps/web/components/site/analytics.ts.
ARG NEXT_PUBLIC_GA_MEASUREMENT_ID=
ENV NEXT_PUBLIC_GA_MEASUREMENT_ID=${NEXT_PUBLIC_GA_MEASUREMENT_ID}
ARG NEXT_PUBLIC_GTM_ID=
ENV NEXT_PUBLIC_GTM_ID=${NEXT_PUBLIC_GTM_ID}
# Search Console / Bing ownership verification meta (build-time, static
# metadata in apps/web/app/layout.tsx); empty = no verification meta.
ARG GOOGLE_SITE_VERIFICATION=
ENV GOOGLE_SITE_VERIFICATION=${GOOGLE_SITE_VERIFICATION}
ARG BING_SITE_VERIFICATION=
ENV BING_SITE_VERIFICATION=${BING_SITE_VERIFICATION}
# Incremental tsc: the .tsbuildinfo lives in a BuildKit cache mount, so a
# repeat typecheck re-checks only what changed (~4 s vs ~30 s cold here).
# Production config only: the root tsconfig.json also typechecks tests/,
# whose frontend-api/contract suites import frontend/src — a tree this
# image's build context deliberately excludes (.dockerignore), so using
# it here fails the build with TS2307 for every frontend module. Tests
# stay typechecked locally/CI through the root config.
# Explicit heap for the build steps only (not ENV: runtime-web inherits
# this stage and its container cap is far smaller). The VPS has 11 GiB;
# a 3 GiB build heap avoids "Reached heap limit" on cold tsc/Next builds
# while leaving room for the always-on services during `manage.sh update`.
RUN --mount=type=cache,target=/root/.cache/mer-tsc \
    NODE_OPTIONS=--max-old-space-size=3072 \
    ./node_modules/.bin/tsc -p tsconfig.build.json --incremental \
      --tsBuildInfoFile /root/.cache/mer-tsc/tsconfig.build.tsbuildinfo
# Cache mount keeps the @mer/web Next build cache across rebuilds, so a
# source-only change recompiles only what changed instead of cold-building.
# ISR/prerender regeneration at runtime rewrites files under
# .next/server/app (index.html/.meta/.rsc per route) plus .next/cache,
# so the whole .next tree must belong to the runtime `node` user —
# chowning only .next/cache left server/app root-owned and every ISR
# revalidation died with EACCES (2026-12-23 VPS log, once a minute).
# The chown runs in the SAME layer as the build: a later chown layer
# would copy-up the entire .next tree and bloat every image. The cache
# mount is pruned out (its contents never enter the image; the runtime
# stage re-creates that one directory node-owned). No volume is mounted
# over .next, so upgrading from an old root-owned image cannot carry a
# stale root-owned cache forward — the new image is self-contained and
# the container still never runs as root.
RUN --mount=type=cache,target=/srv/apps/web/.next/cache \
    NODE_OPTIONS=--max-old-space-size=3072 \
    pnpm --filter @mer/web build \
 && find apps/web/.next -path apps/web/.next/cache -prune \
      -o -exec chown node:node {} +

# Backend runtime: deps + sources, no compile step, no whole-tree copy.
FROM deps AS runtime-api
ENV NODE_ENV=production
# Never run as root (ARCH-11).
USER node
HEALTHCHECK --interval=15s --timeout=10s --start-period=60s --retries=12 \
  CMD node -e "fetch(process.env.HEALTHCHECK_URL || 'http://127.0.0.1:3001/api/v1/health', { signal: AbortSignal.timeout(8000) }).then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"
CMD ["pnpm", "dev:api"]

# Storefront runtime: the build stage itself (sources + node_modules +
# .next), again with no whole-tree copy layer.
FROM build AS runtime-web
ENV NODE_ENV=production
# .next (incl. server/app prerender output) is already node-owned from
# the build layer above; only the cache-mount directory needs creating
# here because the mount masked it during the build. Everything outside
# .next stays root-owned and read-only for the node user.
RUN mkdir -p apps/web/.next/cache apps/web/.next/server/app \
 && chown node:node apps/web/.next/cache apps/web/.next/server/app
USER node
HEALTHCHECK --interval=15s --timeout=10s --start-period=60s --retries=12 \
  CMD node -e "fetch(process.env.HEALTHCHECK_URL || 'http://127.0.0.1:3000/', { signal: AbortSignal.timeout(8000) }).then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"
CMD ["pnpm", "--filter", "@mer/web", "start"]
