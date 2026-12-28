# Production image of the web application (issue #140).
#
# Build context: the root of the repository, because the application also imports `shared/`. What is
# sent to the build is listed in web/Dockerfile.dockerignore.
#   docker build --file web/Dockerfile --build-arg SITE_URL=https://example.org --tag comparateur-croquettes-web .
#
# The build downloads the Source Sans 3 font files (internet access required).

ARG NODE_VERSION=26

# --- Stage 1: build, with the development dependencies (Sass, ESLint configuration) ---
FROM node:${NODE_VERSION}-slim AS build
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY shared /app/shared
COPY web ./

# Read by the build: the address of the API is written into the forwarding of /api/* (next.config.js),
# and the public address of the site into the absolute addresses of the pages built in advance.
ARG API_INTERNAL_URL=http://api:3001
ARG SITE_URL=http://localhost:3000
ENV API_INTERNAL_URL=${API_INTERNAL_URL} SITE_URL=${SITE_URL}
RUN npm run build

# --- Stage 2: the standalone server only (.next/standalone), without node_modules of development ---
FROM node:${NODE_VERSION}-slim AS runtime
ARG API_INTERNAL_URL=http://api:3001
ARG SITE_URL=http://localhost:3000
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 \
  API_INTERNAL_URL=${API_INTERNAL_URL} SITE_URL=${SITE_URL}
WORKDIR /app

# The standalone output keeps the layout of the repository (web/server.js), because the build root is
# the repository (outputFileTracingRoot). The static files and public/ are not part of it.
COPY --from=build /app/web/.next/standalone ./
COPY --from=build /app/web/.next/static ./web/.next/static
COPY --from=build /app/web/public ./web/public

# The files belong to root; only the cache of Next.js (optimised images) can be written by `node`.
RUN mkdir -p /app/web/.next/cache && chown node:node /app/web/.next/cache

USER node
WORKDIR /app/web
EXPOSE 3000

# A static page: the check does not depend on the API, which has its own.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/mentions-legales').then((response) => process.exit(response.ok ? 0 : 1), () => process.exit(1))"]

CMD ["node", "server.js"]
