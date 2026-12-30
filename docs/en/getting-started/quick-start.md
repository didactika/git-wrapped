---
title: "Quick start"
summary: "Publish your first Wrapped with a GitHub Action and GitHub Pages, with Docker, or from a local repository, and try the tool with fictional data."
order: 30
---

Pick one of three ways. All of them produce the same static site.

## 1. GitHub Action and Pages (recommended)

1. Create a repository for your instance and add `config/wrapped.yml`:

   ```yaml
   title: My team
   languages: [en, es]
   timezone: Europe/Madrid
   period: { mode: calendar-year }
   publish_on: "12-01"
   # Earlier years stay hidden until you list them in "open"; from "automatic_from" on, each one opens on its generation day.
   years: { open: [], automatic_from: 2027 }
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
         - uses: didactika/git-wrapped@v1.0.0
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

3. Create a GitHub App with read-only permissions and store its Client ID as the variable `WRAPPED_APP_CLIENT_ID` and its private key as the secret `WRAPPED_APP_PRIVATE_KEY` (see [Credentials](page:guides/developers/credentials)). For a public instance that reads public repositories only, you can use `env: { GITHUB_TOKEN: "${{ secrets.GITHUB_TOKEN }}" }` instead. In Settings, Pages, choose "GitHub Actions" as the source.

The data are computed during the build and published as part of the Pages artifact. They are never committed to the repository.

To let people sign in, add the `auth` and `admins` blocks of the configuration and run the sign-in service (see [Sign-in configuration](page:reference/sign-in-configuration)). You can create the YAML from the administration area of the site and apply it as a pull request (see [Apply the changes](page:guides/administrators/apply-the-changes)).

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

The package is not published on npm, so build the image first (as in way 2):

```sh
docker build -t git-wrapped https://github.com/didactika/git-wrapped.git
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped demo --out dist
```

This builds a site with a fictional person and a fictional organization, with the two demo roles on its sign-in screen.

## Next

- [Configuration reference](page:reference/configuration)
- [Self-hosted deployment](page:guides/developers/self-hosted-deployment)
- [Roles and demo](page:concepts/roles-and-demo)
