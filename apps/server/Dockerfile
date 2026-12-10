# Build from the repository root: docker build -f apps/server/Dockerfile .
FROM node:24-slim
RUN corepack enable
WORKDIR /app
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY packages/core ./packages/core
COPY apps/server ./apps/server
RUN pnpm install --frozen-lockfile --filter @marginalia/server...
ENV NODE_ENV=production
RUN useradd --system --create-home app && chown -R app /app
USER app
WORKDIR /app/apps/server
EXPOSE 8787
CMD ["node", "--import", "tsx", "src/index.ts"]
