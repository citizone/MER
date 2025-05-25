# 1. Base image for Node.js
FROM node:18-alpine AS base

# Install openssl for Prisma and other dependencies
# This helps resolve prisma:warn about libssl/openssl
RUN apk add --no-cache openssl

# 2. Set working directory
WORKDIR /usr/src/app

# 3. Install pnpm
RUN npm install -g pnpm

# 4. Development stage
FROM base AS development
ENV NODE_ENV development

# Copy all application code FIRST
# This ensures that when "pnpm install" runs (and triggers postinstall scripts like "prisma generate"),
# all necessary files (e.g., src/prisma/schema.prisma) are available.
COPY . .

# Install dependencies
# The postinstall script "prisma generate && npm run build:icons" will now find the schema
RUN pnpm install --frozen-lockfile

# Expose the Next.js port (default is 3000)
EXPOSE 3002

# Default command (will be overridden by docker-compose)
CMD ["pnpm", "run", "dev"]

# 5. Production build stage (Optional, but good practice - ensure it also copies files correctly before build)
FROM base AS builder
ENV NODE_ENV production
WORKDIR /usr/src/app

# Similar to development, copy all files first if build scripts need them
COPY . . # Copy everything for the builder stage as well

# If you only want to copy specific files for dependency installation:
# COPY package.json pnpm-lock.yaml* ./
# COPY src/prisma/schema.prisma ./src/prisma/schema.prisma # Ensure correct path
# COPY tsconfig.json ./ # If needed by prisma generate or build scripts
# COPY src/assets/iconify-icons/bundle-icons-css.ts ./src/assets/iconify-icons/bundle-icons-css.ts # For build:icons

RUN pnpm install --prod --frozen-lockfile # Or 'pnpm install --frozen-lockfile' if devDeps are needed for build

# If your build:icons script needs devDependencies, you might need 'pnpm install' instead of '--prod'
# and ensure all source files are present.
RUN pnpm run build

FROM base AS production
ENV NODE_ENV production
WORKDIR /usr/src/app

# Copy necessary artifacts from the builder stage
COPY --from=builder /usr/src/app/public ./public
# For Next.js standalone output (requires output: 'standalone' in next.config.js)
COPY --from=builder /usr/src/app/.next/standalone ./
COPY --from=builder /usr/src/app/.next/static ./.next/static
COPY --from=builder /usr/src/app/package.json ./package.json
# If not using standalone, you'd copy the full .next folder and node_modules
# COPY --from=builder /usr/src/app/.next ./.next
# COPY --from=builder /usr/src/app/node_modules ./node_modules

EXPOSE 3002
ENV PORT 3002

# Adjust CMD for standalone output if needed (e.g., "node server.js")
# For non-standalone, it might be ["pnpm", "run", "start"] or similar
CMD ["node", "server.js"]
