# ---------------------------------------------------------------------
# AccessHub - production image
# ---------------------------------------------------------------------
FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

# 1. Install ONLY production dependencies (this layer is cached until package files change)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# 2. Copy the application code, owned by the unprivileged "node" user
COPY --chown=node:node . .

# 3. Never run as root inside the container
USER node

EXPOSE 3000

# 4. Docker marks the container healthy only when /api/health answers 200
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# 5. Start Node directly (not via npm) so it receives SIGTERM for graceful shutdown
CMD ["node", "server.js"]