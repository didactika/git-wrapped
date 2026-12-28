# Imagen para autoalojar git-wrapped: compila el sitio a partir de un archivo de configuración.
#   docker build -t git-wrapped .
#   docker run --rm -e GITHUB_TOKEN -v "$PWD:/work" git-wrapped build --config /work/config/wrapped.yml --out /work/dist
FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json tsconfig.json ./
COPY packages ./packages
RUN npm ci --no-audit --no-fund && npm run build

FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
# Tarea programada para despliegues autoalojados (Docker Compose, Kubernetes): docker build --target sync .
FROM base AS sync
COPY --from=build /app/packages/cli/dist /opt/git-wrapped
COPY deploy/sync.sh /usr/local/bin/wrapped-sync
RUN chmod 755 /usr/local/bin/wrapped-sync && mkdir -p /site /config && chown node:node /site
USER node
WORKDIR /tmp
ENTRYPOINT ["/usr/local/bin/wrapped-sync"]

# Imagen de la línea de órdenes (la que se construye por defecto)
FROM base
COPY --from=build /app/packages/cli/dist /opt/git-wrapped
WORKDIR /work
ENTRYPOINT ["node", "/opt/git-wrapped/cli.js"]