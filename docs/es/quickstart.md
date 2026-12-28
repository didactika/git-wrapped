# Inicio rápido

Elija una de las tres formas. Todas generan el mismo sitio estático.

## 1. GitHub Action y Pages (recomendada)

1. Cree un repositorio para su instancia y añada `config/wrapped.yml`:

   ```yaml
   title: Mi equipo
   languages: [es, en]
   timezone: Europe/Madrid
   period: { mode: calendar-year }
   publish_on: "12-01"
   visibility: public
   sources:
     - type: github
       org: mi-organizacion
   ```

2. Añada `.github/workflows/wrapped.yml`:

   ```yaml
   name: Wrapped
   on:
     schedule: [{ cron: "0 5 * * 1" }]   # cada lunes. Use "0 5 1 * *" para una vez al mes.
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

3. Cree una GitHub App con permisos de solo lectura y guarde su Client ID como variable `WRAPPED_APP_CLIENT_ID` y su clave privada como secreto `WRAPPED_APP_PRIVATE_KEY` (véase [Credenciales](credentials.md)). Para una instancia pública que lea solo repositorios públicos, puede usar en su lugar `env: { GITHUB_TOKEN: "${{ secrets.GITHUB_TOKEN }}" }`. En Settings, Pages, elija «GitHub Actions» como origen.

Los datos se calculan durante la compilación y se publican dentro del artefacto de Pages. Nunca se guardan en el repositorio.

## 2. Línea de comandos con Docker

```sh
docker build -t git-wrapped https://github.com/didactika/git-wrapped.git
docker run --rm --user "$(id -u):$(id -g)" -e GITHUB_TOKEN -v "$PWD:/work" git-wrapped build --config config/wrapped.yml --out dist
```

Sirva la carpeta `dist` con cualquier servidor estático.

## 3. Un repositorio local, sin red

```yaml
sources:
  - type: git
    path: /ruta/al/repositorio
```

Lee `git log` directamente, así que funciona con cualquier alojamiento. En este modo las líneas por lenguaje son exactas.

## Probarlo sin datos

```sh
git-wrapped demo --out dist
```

genera un sitio con una persona ficticia y una organización ficticia.