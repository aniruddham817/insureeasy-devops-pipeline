# syntax=docker/dockerfile:1
FROM node:20-alpine

ENV NODE_ENV=production PORT=3000
WORKDIR /app

# The app has zero runtime dependencies, so there is no npm install layer.
COPY package.json ./
COPY src ./src
COPY public ./public

# Run as the unprivileged user that ships with the Node image.
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node", "src/server.js"]
