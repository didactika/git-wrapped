# Servicio de autenticación de git-wrapped como contenedor pequeño.
#   docker build -t git-wrapped-auth auth/worker
#   docker run --rm -p 8080:8080 --read-only --cap-drop ALL -e ALLOWED_ORIGINS=https://wrapped.example.org git-wrapped-auth
FROM node:22-alpine AS build
WORKDIR /src
COPY src ./src
RUN npx --yes esbuild@0.25.0 src/server.ts --bundle --platform=node --format=esm --target=node22 --minify --outfile=/out/server.mjs

# Sin shell ni gestor de paquetes, usuario sin privilegios (uid 65532).
FROM gcr.io/distroless/nodejs22-debian12:nonroot
COPY --from=build /out/server.mjs /app/server.mjs
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
USER nonroot
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["/nodejs/bin/node", "/app/server.mjs", "--healthcheck"]
CMD ["/app/server.mjs"]
