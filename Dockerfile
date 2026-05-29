# Dev image for the SAM Tachograph Manager (Next.js 16 + Prisma).
# Debian slim avoids musl pitfalls with Next/Turbopack/lightningcss native binaries.
FROM node:24-bookworm-slim

# Prisma engines need OpenSSL at runtime.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable
WORKDIR /app

# Install dependencies against the lockfile (cached unless manifests change).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack prepare pnpm@10.33.2 --activate \
  && pnpm install --frozen-lockfile

# Generate the Prisma client (only needs the schema).
COPY prisma ./prisma
RUN pnpm prisma generate

# App source is bind-mounted in compose for dev; this COPY is the fallback
# for running the image standalone.
COPY . .

EXPOSE 3000
CMD ["pnpm", "dev", "--hostname", "0.0.0.0", "--port", "3000"]
