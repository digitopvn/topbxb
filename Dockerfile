FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN npm install -g pnpm@10.27.0
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY scripts ./scripts
COPY src ./src
RUN node scripts/build.mjs && CI=true pnpm prune --prod --ignore-scripts
FROM node:24-bookworm-slim
WORKDIR /app
ENV HOST=0.0.0.0 PORT=8787 DATA_DIR=/data NODE_ENV=production
RUN mkdir -p /data && chown node:node /data
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist/server.mjs ./dist/server.mjs
COPY migrations ./migrations
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:8787/health').then(r=>process.exit(r.ok?0:1))"
CMD ["node","dist/server.mjs"]
