FROM node:20-alpine AS builder

WORKDIR /app/backend

COPY backend/package.json backend/package-lock.json ./
RUN npm ci

COPY backend/ ./
RUN npm run build


FROM heroiclabs/nakama:3.22.0

COPY backend/render.yml /nakama/data/render.yml
COPY --from=builder /app/backend/build /nakama/data/modules/build

ENTRYPOINT ["/bin/sh", "-ec"]
CMD ["DATABASE_ADDRESS=\"${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}\" && /nakama/nakama migrate up --database.address \"$DATABASE_ADDRESS\" && exec /nakama/nakama --config /nakama/data/render.yml --database.address \"$DATABASE_ADDRESS\" --socket.port ${PORT:-10000}"]
