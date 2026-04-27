# Backend
FROM node:20-alpine AS server
WORKDIR /app
COPY server/package.json server/package-lock.json* server/pnpm-lock.yaml* server/yarn.lock* ./
RUN npm install --production --ignore-scripts || true
COPY server ./server
WORKDIR /app/server
RUN npm run build || true

# Frontend
FROM node:20-alpine AS client
WORKDIR /app
COPY client/package.json client/package-lock.json* client/pnpm-lock.yaml* client/yarn.lock* ./
RUN npm install --production --ignore-scripts || true
COPY client ./client
WORKDIR /app/client
RUN npm run build || true

# Runner
FROM node:20-alpine
WORKDIR /app
COPY --from=server /app/server/dist ./server/dist
COPY --from=server /app/server/package.json ./server/package.json
RUN cd server && npm install --production --ignore-scripts
COPY --from=client /app/client/dist ./client/dist
RUN npm install -g serve
ENV PORT=4000
EXPOSE 4000
CMD ["node", "server/dist/index.js"]
