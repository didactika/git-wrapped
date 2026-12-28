# Quick start

Pick one of three ways. All of them produce the same static site.

## 1. GitHub Action and Pages (recommended)

1. Create a repository for your instance and add `config/wrapped.yml`:

   ```yaml
   title: My team
   languages: [en, es]
   timezone: Europe/Madrid
   period: { mode: calendar-year }
   publish_on: "12-01"
   visibility: public
   sources:
     - type: github
       org: my-organization
   ```

2. Add `.github/workflows/wrapped.yml`:

   ```yaml
   name: Wrapped
   on:
     schedule: [{ cron: "0 5 * * 1" }]   # every Monday. Use "0 5 1 * *" for monthly.
     workflow_dispatch: {}
   permissions: { contents: read, pages: write, id-token: write }
   concurrency: { group: pages, cancel-in-progress: true }
   jobs:
     build:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
           with: { persist-credentials: false }
         - uses: didactika/git-wrapped@main
           with:
             app-client-id: ${{ vars.WRAPPED_APP_CLIENT_ID }}
             app-private-key: ${{ secrets.WRAPPED_APP_PRIVATE_KEY }}
         - uses: actions/upload-pages-artifact@v3
           with: { path: dist }
     deploy:
       needs: build
       runs-on: ubuntu-latest
       environment: github-pages
       steps:
         - uses: actions/deploy-pages@v4
   ```

3. Create a GitHub App with read-only permissions and store its Client ID as the variable `WRAPPED_APP_CLIENT_ID` and its private key as the secret `WRAPPED_APP_PRIVATE_KEY` (see [Credentials](credentials.md)). For a public instance that reads public repositories only, you can use `env: { GITHUB_TOKEN: "${{ secrets.GITHUB_TOKEN }}" }` instead. In Settings, Pages, choose "GitHub Actions" as the source.

The data are computed during the build and published as part of the Pages artifact. They are never committed to the repository.

## 2. Command line with Docker

```sh
docker build -t git-wrapped https://github.com/didactika/git-wrapped.git
docker run --rm --user "$(id -u):$(id -g)" -e GITHUB_TOKEN -v "$PWD:/work" git-wrapped build --config config/wrapped.yml --out dist
```

Serve the `dist` folder with any static server.

## 3. A local repository, no network

```yaml
sources:
  - type: git
    path: /path/to/repo
```

This reads `git log` directly, so it works with any host. Line counts per language are exact in this mode.

## Try it without data

```sh
git-wrapped demo --out dist
```

builds a site with a fictional person and a fictional organization.