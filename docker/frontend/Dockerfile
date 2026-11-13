# ==============================================================================
# MER FRONTEND DOCKERFILE (NUXT 3 SSR + PNPM 100%)
# ==============================================================================
FROM node:22-alpine AS base

WORKDIR /app

# Enable Corepack for pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate && apk add --no-cache curl bash

# Dependencies
FROM base AS dependencies
WORKDIR /app
ARG APP_DIR=main
COPY frontend/${APP_DIR}/package.json ./
RUN pnpm install --frozen-lockfile || pnpm install

# Builder
FROM base AS builder
WORKDIR /app
ARG APP_DIR=main
COPY --from=dependencies /app/node_modules ./node_modules
COPY frontend/${APP_DIR} ./

ARG NUXT_PUBLIC_API_BASE=https://api.mercms.shop/api/v1
ARG NUXT_PUBLIC_ADMIN_URL=https://admin.mercms.shop
ARG NUXT_PUBLIC_SITE_URL=https://mercms.shop
ARG NUXT_PUBLIC_SITE_NAME="MER CMS"
ARG KEY_API=mer_api_key_2026_secret_mercms_shop

ENV NUXT_PUBLIC_API_BASE=${NUXT_PUBLIC_API_BASE}
ENV NUXT_PUBLIC_ADMIN_URL=${NUXT_PUBLIC_ADMIN_URL}
ENV NUXT_PUBLIC_SITE_URL=${NUXT_PUBLIC_SITE_URL}
ENV NUXT_PUBLIC_SITE_NAME=${NUXT_PUBLIC_SITE_NAME}
ENV KEY_API=${KEY_API}
ENV NODE_ENV=production

RUN pnpm build

# Production Runner
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

COPY --from=builder /app/.output ./.output

EXPOSE 3000

CMD ["node", ".output/server/index.mjs"]

