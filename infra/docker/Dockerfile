# syntax=docker/dockerfile:1
# MER monorepo image (ARCH-11) — one image, four roles (migrate/api/worker/web).
# The role is chosen by the compose `command:`; this Dockerfile only builds.
#
# Stages: base -> deps (pnpm store fetched from the lockfile only, cacheable)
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
RUN npm install -g pnpm@10.28.2

FROM base AS deps
# Fetch the pnpm store from the lockfile alone so this layer is reused
# unless dependencies actually change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch --frozen-lockfile
COPY . .
RUN pnpm install --frozen-lockfile --offline

FROM deps AS build
RUN pnpm build

FROM node:22.22.0-bookworm-slim AS runtime
WORKDIR /srv
ENV NODE_ENV=production
RUN npm install -g pnpm@10.28.2
COPY --from=build --chown=node:node /srv ./
# Never run as root (ARCH-11).
USER node
# Default probe targets the API; compose overrides HEALTHCHECK_URL for web.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch(process.env.HEALTHCHECK_URL || 'http://127.0.0.1:3001/api/v1/health').then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"
CMD ["pnpm", "dev:api"]
