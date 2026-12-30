# Image for self-hosting git-wrapped: builds the site from a configuration file.
#   docker build -t git-wrapped .
#   docker run --rm --user "$(id -u):$(id -g)" -e GITHUB_TOKEN -v "$PWD:/work" git-wrapped build --config /work/config/wrapped.yml --out /work/dist
#
# The base image is pinned by digest (node:22-bookworm-slim); Dependabot proposes new digests weekly.
# The container runs as the unprivileged user "node" (1000). Pass --user "$(id -u):$(id -g)" so that files written
# to the mounted folder belong to you and git accepts a repository that you own. No secret is ever copied into
# the image: tokens are read from environment variables at run time.
FROM node:22-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
COPY packages ./packages
# Lifecycle scripts of the dependencies are not needed to build and are not run.
RUN npm ci --ignore-scripts --no-audit --no-fund && npm run build
# esbuild compiles the modules of a configuration at run time. Only it and the binary of this platform go into the images.
RUN mkdir -p /runtime/node_modules/@esbuild && cp -r node_modules/esbuild /runtime/node_modules/ && cp -r node_modules/@esbuild/linux-* /runtime/node_modules/@esbuild/

FROM node:22-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS base
LABEL org.opencontainers.image.source="https://github.com/didactika/git-wrapped" \
      org.opencontainers.image.licenses="Apache-2.0" \
      org.opencontainers.image.title="git-wrapped"
RUN apt-get update && apt-get install -y --no-install-recommends git openssh-client ca-certificates && rm -rf /var/lib/apt/lists/*

# Scheduled task for self-hosted deployments (Docker Compose, Kubernetes): docker build --target sync .
FROM base AS sync
COPY --from=build /app/packages/cli/dist /opt/git-wrapped
COPY --from=build /runtime/node_modules /opt/git-wrapped/node_modules
COPY deploy/sync.sh /usr/local/bin/wrapped-sync
# /keys receives the keys of an encrypted instance and /archive the closed years: a new volume inherits its owner and permissions.
# /settings holds the settings of the administration: the sign-in service (user 65532) writes it in a local store.
RUN chmod 755 /usr/local/bin/wrapped-sync && mkdir -p /site /config /keys /archive /settings && chown node:node /site /keys /archive && chmod 700 /keys /archive && chown 65532:65532 /settings && chmod 2770 /settings
# “node”, as a number: Kubernetes only then knows that it is not root.
USER 1000:1000
WORKDIR /tmp
ENTRYPOINT ["/usr/local/bin/wrapped-sync"]

# Command line image (the one built by default)
FROM base
COPY --from=build /app/packages/cli/dist /opt/git-wrapped
COPY --from=build /runtime/node_modules /opt/git-wrapped/node_modules
RUN mkdir /work && chown node:node /work
WORKDIR /work
# “node”, as a number: Kubernetes only then knows that it is not root.
USER 1000:1000
ENV NODE_ENV=production
ENTRYPOINT ["node", "/opt/git-wrapped/cli.js"]
