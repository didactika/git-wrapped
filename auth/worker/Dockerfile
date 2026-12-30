# git-wrapped sign-in service as a small container.
#   docker build -f auth/worker/Dockerfile -t git-wrapped-auth .
#   docker run --rm -p 8080:8080 --read-only --cap-drop ALL -e ALLOWED_ORIGINS=https://wrapped.example.org git-wrapped-auth
FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS build
WORKDIR /src
# The service checks what it saves with the same code as the build (packages/core) and reaches a database of settings with the drivers
# of the export (packages/analytics): their libraries are installed from the lock file of the repository, and esbuild from that of
# the service (fixed versions and hashes), without running install scripts.
COPY package.json package-lock.json ./
COPY packages/analytics/package.json packages/analytics/
COPY packages/cli/package.json packages/cli/
COPY packages/collect/package.json packages/collect/
COPY packages/core/package.json packages/core/
COPY packages/module-api/package.json packages/module-api/
COPY packages/web/package.json packages/web/
RUN npm ci --ignore-scripts --no-audit --no-fund --omit=dev --workspace=@git-wrapped/core --workspace=@git-wrapped/analytics
COPY auth/worker/package.json auth/worker/package-lock.json auth/worker/
RUN npm ci --prefix auth/worker --ignore-scripts --no-audit --no-fund
COPY packages/core/src packages/core/src
COPY packages/analytics/src packages/analytics/src
COPY auth/worker/src auth/worker/src
RUN ./auth/worker/node_modules/.bin/esbuild auth/worker/src/server.ts --bundle --platform=node --format=esm --target=node22 --minify --outfile=/out/server.mjs \
  --external:pg-native --external:cloudflare:sockets --external:kerberos --external:@mongodb-js/zstd --external:snappy --external:socks --external:aws4 \
  --external:gcp-metadata --external:mongodb-client-encryption --external:@aws-sdk/credential-providers --external:@mongodb-js/saslprep-native \
  --banner:js="import{createRequire}from'node:module';const require=createRequire(import.meta.url);"

# The folder of a local store of settings, for a volume: the service writes it and the group reads it.
RUN mkdir -p /volume/settings && chmod 2770 /volume/settings

# No shell or package manager, unprivileged user. A number, not a name: Kubernetes only then knows that it is not root.
FROM gcr.io/distroless/nodejs22-debian12@sha256:8a3e96fe3345b5d83ecec2066e7c498139a02a6d1214e4f6c39f9ce359f3f5bc
COPY --from=build /out/server.mjs /app/server.mjs
COPY --from=build --chown=65532:65532 /volume/ /
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
USER 65532:65532
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["/nodejs/bin/node", "/app/server.mjs", "--healthcheck"]
CMD ["/app/server.mjs"]
