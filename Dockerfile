# Imagen para autoalojar git-wrapped: compila el sitio a partir de un archivo de configuración.
#   docker build -t git-wrapped .
#   docker run --rm -e GITHUB_TOKEN -v "$PWD:/work" git-wrapped build --config /work/config/wrapped.yml --out /work/dist
FROM node:26-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json tsconfig.json ./
COPY packages ./packages
RUN npm ci --no-audit --no-fund && npm run build

FROM node:26-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/packages/cli/dist /opt/git-wrapped
WORKDIR /work
ENTRYPOINT ["node", "/opt/git-wrapped/cli.js"]