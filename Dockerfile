FROM node:26-alpine AS build-backend
WORKDIR /app
ARG VERSION=dev
ARG COMMIT=unknown
ARG BUILD_DATE=unknown
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src/ src/
COPY scripts/ scripts/
RUN VERSION=${VERSION} COMMIT=${COMMIT} BUILD_DATE=${BUILD_DATE} sh scripts/version.sh && npx tsc && cp src/version.json dist/version.json

FROM node:26-alpine AS build-ui
WORKDIR /app/ui
COPY ui/package.json ui/package-lock.json ./
RUN npm ci
COPY ui/ .
RUN npm run build

FROM node:26-alpine
WORKDIR /app

RUN apk add --no-cache su-exec

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=build-backend /app/dist/ dist/

COPY --from=build-ui /app/ui/dist/ ui/dist/

COPY clients/ clients/

RUN mkdir -p /data/clients /data/torrents
COPY clients/ /data/clients/
VOLUME /data

COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENV NODE_ENV=production
ENV DATA_DIR=/data
ENV WEB_PORT=8080

EXPOSE 8080
EXPOSE 49152

ENTRYPOINT ["/entrypoint.sh"]
CMD ["node", "dist/index.js"]
