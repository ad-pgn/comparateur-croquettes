# Production image of the API (issue #140).
#
# Build context: the root of the repository, because the API also uses `shared/` and the catalogue
# data files of `database/catalog/` (npm run catalog:import). What is sent to the build is listed in
# api/Dockerfile.dockerignore.
#   docker build --file api/Dockerfile --tag comparateur-croquettes-api .
#
# The image is built on the machine that runs it (Arm64 on the server, x86-64 on a PC), so the native
# module of argon2 always matches the processor.

ARG NODE_VERSION=26

# --- Stage 1: production dependencies only, without the npm cache ---
FROM node:${NODE_VERSION}-slim AS dependencies
WORKDIR /app/api
COPY api/package.json api/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# --- Stage 2: the image that runs ---
FROM node:${NODE_VERSION}-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app/api

# Same layout as the repository: the relative imports of `shared/` and of `database/catalog/` work
# unchanged. The files belong to root and the API runs as `node`: it can read its code, not change it.
COPY --from=dependencies /app/api/node_modules ./node_modules
COPY api/package.json ./
COPY api/src ./src
COPY api/scripts ./scripts
COPY shared /app/shared
COPY database/catalog /app/database/catalog

USER node
EXPOSE 3001

# Healthy when the API answers and reaches both databases (GET /api/health answers 503 otherwise).
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3001/api/health').then((response) => process.exit(response.ok ? 0 : 1), () => process.exit(1))"]

# Node is started directly (not through npm): it receives the stop signal of Docker and closes the
# connections cleanly (src/server.js).
CMD ["node", "src/server.js"]
