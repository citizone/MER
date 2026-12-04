# syntax=docker/dockerfile:1
# MER frontend admin (FED-01) — Velzon Next.js template in template_admin/.
#
# Multi-stage: deps (npm ci from the template's own package-lock.json)
#   -> build (next build) -> runtime (next start, non-root, port 3000).
#
# NEXT_PUBLIC_* values are inlined into the client bundle at BUILD time,
# so they are build args, not runtime env: rebuild the image to change
# the API URL, the base path or the default org id.
#   docker build --build-arg NEXT_PUBLIC_BASE_PATH=/admin \
#                --build-arg NEXT_PUBLIC_MER_API_URL=https://<DOMAIN>/api/v1 \
#                -f template_admin/Dockerfile template_admin/
# (compose.prod.yaml passes these automatically.)

FROM node:22.22.0-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund

FROM deps AS build
ARG NEXT_PUBLIC_MER_API_URL=http://localhost:3001/api/v1
ARG NEXT_PUBLIC_USE_MOCK=false
ARG NEXT_PUBLIC_MER_ORG_ID=
ARG NEXT_PUBLIC_BASE_PATH=
ENV NEXT_PUBLIC_MER_API_URL=${NEXT_PUBLIC_MER_API_URL} \
    NEXT_PUBLIC_USE_MOCK=${NEXT_PUBLIC_USE_MOCK} \
    NEXT_PUBLIC_MER_ORG_ID=${NEXT_PUBLIC_MER_ORG_ID} \
    NEXT_PUBLIC_BASE_PATH=${NEXT_PUBLIC_BASE_PATH} \
    NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN npm run build

FROM node:22.22.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HEALTHCHECK_URL=http://127.0.0.1:3000/
COPY --from=build --chown=node:node /app ./
# Never run as root.
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch(process.env.HEALTHCHECK_URL || 'http://127.0.0.1:3000/').then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"
CMD ["npm", "run", "start"]
