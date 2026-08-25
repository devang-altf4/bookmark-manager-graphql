FROM oven/bun:1.1.26-alpine AS base
WORKDIR /app

# Install dependencies
FROM base AS dependencies
COPY package.json ./
RUN bun install --frozen-lockfile || bun install

# Generate Prisma Client
FROM base AS build
COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY prisma ./prisma
RUN bunx prisma generate
COPY src ./src

# Production runner
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/src ./src
COPY --from=build /app/package.json ./package.json

EXPOSE 4000

USER bun
CMD ["bun", "src/index.ts"]
