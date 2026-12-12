# ==========================================
# PRODUCTION-READY DOCKERFILE
# NEXT.JS + BUN + PRISMA
# ==========================================

# ==========================================
# Stage 1: Dependencies
# ==========================================
FROM oven/bun:latest AS deps

WORKDIR /app

COPY package.json bun.lock* ./

RUN bun install --frozen-lockfile


# ==========================================
# Stage 2: Builder
# ==========================================
FROM oven/bun:latest AS builder

WORKDIR /app

# NEXT_PUBLIC_* di-inline saat build: harus diterima sebagai build arg.
ARG NEXT_PUBLIC_CLIENT_NAME
ARG NEXT_PUBLIC_FILESERVER_URL
ARG NEXT_PUBLIC_MIDTRANS_CLIENT_KEY
ARG NEXT_PUBLIC_MIDTRANS_SERVER_KEY
ARG NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION
ARG NEXT_PUBLIC_MIDTRANS_SNAP_URL
ARG NEXT_PUBLIC_EVO_URL
ARG NEXT_PUBLIC_EVO_APIKEY
ARG NEXT_PUBLIC_EVO_INSTANCE
ARG CLIENT_FAVICON
ARG CLIENT_APPLE_ICON

COPY --from=deps /app/node_modules ./node_modules

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production \
    SKIP_ENV_VALIDATION=1 \
    NEXT_PUBLIC_CLIENT_NAME=$NEXT_PUBLIC_CLIENT_NAME \
    NEXT_PUBLIC_FILESERVER_URL=$NEXT_PUBLIC_FILESERVER_URL \
    NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=$NEXT_PUBLIC_MIDTRANS_CLIENT_KEY \
    NEXT_PUBLIC_MIDTRANS_SERVER_KEY=$NEXT_PUBLIC_MIDTRANS_SERVER_KEY \
    NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION=$NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION \
    NEXT_PUBLIC_MIDTRANS_SNAP_URL=$NEXT_PUBLIC_MIDTRANS_SNAP_URL \
    NEXT_PUBLIC_EVO_URL=$NEXT_PUBLIC_EVO_URL \
    NEXT_PUBLIC_EVO_APIKEY=$NEXT_PUBLIC_EVO_APIKEY \
    NEXT_PUBLIC_EVO_INSTANCE=$NEXT_PUBLIC_EVO_INSTANCE \
    CLIENT_FAVICON=$CLIENT_FAVICON \
    CLIENT_APPLE_ICON=$CLIENT_APPLE_ICON

RUN bunx prisma generate && \
    bun run build:turbopack && \
    rm -rf /tmp/* .next/cache node_modules/.cache


# ==========================================
# Stage 3: Production Runner
# ==========================================
FROM oven/bun:latest AS runner

WORKDIR /app

ARG PORT=3000

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=$PORT \
    HOSTNAME=0.0.0.0

# curl untuk healthcheck
RUN apt-get update && \
    apt-get install -y --no-install-recommends curl && \
    rm -rf /var/lib/apt/lists/*

# Non-root user
RUN groupadd --system --gid 1001 nodejs && \
    useradd --system --uid 1001 --gid 1001 nextjs

# Public assets
COPY --from=builder /app/public ./public

# Package
COPY --from=builder /app/package.json ./package.json

# Next.js standalone
COPY --from=builder --chown=nextjs:nodejs \
    /app/.next/standalone ./

# Static assets
COPY --from=builder --chown=nextjs:nodejs \
    /app/.next/static ./.next/static

USER nextjs

EXPOSE $PORT

HEALTHCHECK \
    --interval=30s \
    --timeout=10s \
    --start-period=40s \
    --retries=3 \
    CMD curl -f http://localhost:$PORT/api/health || exit 1

CMD ["bun", "server.js"]