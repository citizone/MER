# === Development Stage ===
FROM node:19-alpine as development

WORKDIR /usr/src/app

# Install pnpm globally
RUN npm install -g pnpm

# Copy only package files
COPY package.json pnpm-lock.yaml ./

# Install dependencies (including dev)
RUN pnpm install

# Copy the rest of the source code
COPY . .

# Build the project
RUN pnpm build

# Default command for development
CMD [ "pnpm", "start:dev" ]

# === Production Stage ===
FROM node:19-alpine as production

ARG NODE_ENV=production
ENV NODE_ENV=${NODE_ENV}

WORKDIR /usr/src/app

# Install pnpm globally
RUN npm install -g pnpm

# Copy package files
COPY package.json pnpm-lock.yaml ./

# Install only production dependencies
RUN pnpm install --prod

# Copy source files (optional if you don’t need them all at runtime)
COPY . .

# Copy built assets from development stage
COPY --from=development /usr/src/app/dist ./dist

# Start the app
CMD [ "node", "dist/main" ]
