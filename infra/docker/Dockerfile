# syntax=docker/dockerfile:1
# MER monorepo image (ARCH-11) — one image, four roles (migrate/api/worker/web).
# The role is chosen by the compose `command:`; this Dockerfile only builds.
#
# Stages: base -> deps (pnpm store fetched from the lockfile only, cacheable;
#         install runs on workspace manifests BEFORE sources are copied, so
#         source-only changes do not re-run it — see docs/deployment.md §12)
#         -> build (typecheck + web build) -> runtime (fresh slim image).
#
# NOTE (production runtime): the api/worker entry points still execute the
# TypeScript sources through `tsx` (see root package.json scripts dev:api /
# dev:worker) and the web app is served by `next start`, so the runtime image
# intentionally ships the full workspace (sources + node_modules + .next).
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
# Cache mount keeps the @mer/web Next build cache across rebuilds, so a
# source-only change recompiles only what changed instead of cold-building.
RUN --mount=type=cache,target=/srv/apps/web/.next/cache pnpm build

FROM node:22.22.0-bookworm-slim AS runtime
WORKDIR /srv
ENV NODE_ENV=production
RUN --mount=type=cache,target=/root/.npm \
    npm install -g pnpm@10.28.2
COPY --from=build --chown=node:node /srv ./
# Never run as root (ARCH-11).
USER node
# Default probe targets the API; compose overrides HEALTHCHECK_URL for web.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch(process.env.HEALTHCHECK_URL || 'http://127.0.0.1:3001/api/v1/health').then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"
CMD ["pnpm", "dev:api"]
