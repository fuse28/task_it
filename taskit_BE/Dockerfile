# syntax=docker/dockerfile:1
#
# TaskIt backend (NestJS + Prisma). Build context: this folder (taskit_BE).
#   docker build -t taskit-api .
#   docker run --env-file .env -p 5000:5000 taskit-api
#
# The repo has TWO package.json files: the root one (Prisma + shared libs) and task_it/ (the Nest app).
# Both need their dependencies installed, and the generated Prisma client lives in ./generated/prisma.

# ---------- build: full dependencies, compile TypeScript, generate the Prisma client ----------
FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci
COPY task_it/package.json task_it/package-lock.json ./task_it/
RUN cd task_it && npm ci

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json ./
COPY task_it ./task_it
RUN cd task_it && npx nest build

# ---------- runtime: production dependencies only ----------
FROM node:22-bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates tini \
    && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY task_it/package.json task_it/package-lock.json ./task_it/
RUN cd task_it && npm ci --omit=dev

# Compiled app + generated Prisma client + schema/migrations (needed by `prisma migrate deploy`).
COPY --from=build /app/task_it/dist ./task_it/dist
COPY --from=build /app/generated ./generated
COPY prisma ./prisma

# Download the local embedding model NOW so the first request does not have to fetch ~25MB
# (and so the container works without outbound access to huggingface.co at runtime).
RUN cd task_it && node -e "require('@huggingface/transformers').pipeline('feature-extraction','Xenova/all-MiniLM-L6-v2',{dtype:'q8'}).then(()=>console.log('embedding model cached'))"

COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh && chown -R node:node /app
USER node

ENV PORT=5000
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||5000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# tini = proper signal handling, so the platform's stop/redeploy shuts Nest down cleanly.
ENTRYPOINT ["/usr/bin/tini", "--", "./docker-entrypoint.sh"]
