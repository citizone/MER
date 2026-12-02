FROM node:22.22.0-bookworm-slim AS build
WORKDIR /srv
RUN npm install -g pnpm@10.28.2
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build
FROM build AS runtime
ENV NODE_ENV=production
USER node
CMD ["pnpm","dev:api"]
