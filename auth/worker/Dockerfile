# Servicio de autenticación de git-wrapped como contenedor pequeño.
#   docker build -t git-wrapped-auth auth/worker
#   docker run --rm -p 8080:8080 --read-only --cap-drop ALL -e ALLOWED_ORIGINS=https://wrapped.example.org git-wrapped-auth
FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS build
WORKDIR /src
# esbuild se instala desde package-lock.json (versión y huella fijas), sin ejecutar scripts de instalación.
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY src ./src
RUN ./node_modules/.bin/esbuild src/server.ts --bundle --platform=node --format=esm --target=node22 --minify --outfile=/out/server.mjs

# Sin shell ni gestor de paquetes, usuario sin privilegios (uid 65532).
FROM gcr.io/distroless/nodejs22-debian12@sha256:8a3e96fe3345b5d83ecec2066e7c498139a02a6d1214e4f6c39f9ce359f3f5bc
COPY --from=build /out/server.mjs /app/server.mjs
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
USER nonroot
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["/nodejs/bin/node", "/app/server.mjs", "--healthcheck"]
CMD ["/app/server.mjs"]
