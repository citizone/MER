# syntax=docker/dockerfile:1
# MER frontend admin — the dedicated admin console in frontend/.
# Scaffolded from the Velzon Next.js template in template_admin/ (the
# UI/UX standard for this project); layout, components and responsive
# behaviour are the template's, unchanged.
#
# Multi-stage: deps (npm ci from this directory's package-lock.json)
#   -> build (next build) -> runtime (the build stage itself: copying
#   the whole tree into a fresh image re-exported ~2.7 GB of
#   node_modules as a new layer on every rebuild).
#
# NEXT_PUBLIC_* values are inlined into the client bundle at BUILD time,
# so they are build args, not runtime env: rebuild the image to change
# the API URL, the base path or the default org id.
#   docker build --build-arg NEXT_PUBLIC_MER_API_URL=https://<DOMAIN>/api/v1 \
#                -f frontend/Dockerfile frontend/
# (compose.prod.yaml passes these automatically.)
#
# Before building on a fresh clone, run scripts/sync-template-assets.sh
# once: the template's binary assets (fonts, images) are not duplicated
# into this directory in git; the script copies them from template_admin/.

FROM node:22.22.0-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# The BuildKit cache mount persists the npm download cache across builds,
# so a lockfile change re-downloads only the delta instead of all
# ~1300 packages (docs/deployment.md §12).
RUN --mount=type=cache,target=/root/.npm \
    npm ci --legacy-peer-deps --no-audit --no-fund

FROM deps AS build
ARG NEXT_PUBLIC_MER_API_URL=http://localhost:3001/api/v1
ARG NEXT_PUBLIC_MER_ORG_ID=
ARG NEXT_PUBLIC_MER_DEMO_ORG_ID=
ARG NEXT_PUBLIC_MER_DEMO_EMAIL=
ARG NEXT_PUBLIC_BASE_PATH=
ARG NEXT_PUBLIC_GA_MEASUREMENT_ID=
ENV NEXT_PUBLIC_MER_API_URL=${NEXT_PUBLIC_MER_API_URL} \
    NEXT_PUBLIC_MER_ORG_ID=${NEXT_PUBLIC_MER_ORG_ID} \
    NEXT_PUBLIC_MER_DEMO_ORG_ID=${NEXT_PUBLIC_MER_DEMO_ORG_ID} \
    NEXT_PUBLIC_MER_DEMO_EMAIL=${NEXT_PUBLIC_MER_DEMO_EMAIL} \
    NEXT_PUBLIC_BASE_PATH=${NEXT_PUBLIC_BASE_PATH} \
    NEXT_PUBLIC_GA_MEASUREMENT_ID=${NEXT_PUBLIC_GA_MEASUREMENT_ID} \
    NEXT_TELEMETRY_DISABLED=1
COPY . .
# Cache mount keeps the Next build cache across rebuilds (source-only
# changes then recompile incrementally instead of cold-building).
# Same ISR/prerender ownership rule as the storefront image
# (infra/docker/Dockerfile): next start rewrites .next/server/app
# prerender files at runtime, so .next must belong to the runtime
# `node` user, chowned in the build layer itself to avoid a copy-up
# layer duplicating the tree. No volume over .next: an upgrade never
# inherits a root-owned cache from the old image.
RUN --mount=type=cache,target=/app/.next/cache \
    npm run build \
 && find .next -path .next/cache -prune -o -exec chown node:node {} +

FROM build AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    HEALTHCHECK_URL=http://127.0.0.1:3000/login
# .next is already node-owned from the build layer; only the
# cache-mount directory needs creating here (the mount masked it).
RUN mkdir -p .next/cache .next/server/app \
 && chown node:node .next/cache .next/server/app
# Never run as root.
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=10s --start-period=90s --retries=12 \
  CMD node -e "fetch(process.env.HEALTHCHECK_URL || 'http://127.0.0.1:3000/login', { signal: AbortSignal.timeout(8000) }).then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"
CMD ["npm", "run", "start"]
