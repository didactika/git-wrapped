---
title: "Inicio rápido"
summary: "Publique su primer Wrapped con una GitHub Action y GitHub Pages, con Docker o desde un repositorio local, y pruebe la herramienta con datos ficticios."
order: 30
---

Elija una de las tres formas. Todas producen el mismo sitio estático.

## 1. GitHub Action y Pages (recomendada)

1. Cree un repositorio para su instancia y añada `config/wrapped.yml`:

   ```yaml
   title: Mi equipo
   languages: [es, en]
   timezone: Europe/Madrid
   period: { mode: calendar-year }
   publish_on: "12-01"
   # Los años anteriores siguen ocultos hasta indicarlos en "open"; desde "automatic_from", cada uno se abre en su día de generación.
   years: { open: [], automatic_from: 2027 }
   visibility: public
   sources:
     - type: github
       org: mi-organizacion
   ```

2. Añada `.github/workflows/wrapped.yml`:

   ```yaml
   name: Wrapped
   on:
     schedule: [{ cron: "0 5 * * 1" }]   # cada lunes. Use "0 5 1 * *" para cada mes.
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

3. Cree una GitHub App con permisos de solo lectura y guarde su Client ID como la variable `WRAPPED_APP_CLIENT_ID` y su clave privada como el secreto `WRAPPED_APP_PRIVATE_KEY` (véase [Credenciales](page:guides/developers/credentials)). Para una instancia pública que lee solo repositorios públicos puede usar en su lugar `env: { GITHUB_TOKEN: "${{ secrets.GITHUB_TOKEN }}" }`. En Settings, Pages, elija «GitHub Actions» como origen.

Los datos se calculan durante la compilación y se publican como parte del artefacto de Pages. Nunca se guardan en el repositorio.

Para que las personas puedan iniciar sesión, añada los bloques `auth` y `admins` de la configuración y ejecute el servicio de inicio de sesión (véase [Configuración del inicio de sesión](page:reference/sign-in-configuration)). Puede crear el YAML desde el área de administración del sitio y aplicarlo como una solicitud de cambios (véase [Aplicar los cambios](page:guides/administrators/apply-the-changes)).

## 2. Línea de órdenes con Docker

```sh
docker build -t git-wrapped https://github.com/didactika/git-wrapped.git
docker run --rm --user "$(id -u):$(id -g)" -e GITHUB_TOKEN -v "$PWD:/work" git-wrapped build --config config/wrapped.yml --out dist
```

Sirva la carpeta `dist` con cualquier servidor estático.

## 3. Un repositorio local, sin red

```yaml
sources:
  - type: git
    path: /ruta/al/repo
```

Esto lee `git log` directamente, de modo que funciona con cualquier alojamiento. En este modo el recuento de líneas por lenguaje es exacto.

## Pruébelo sin datos

El paquete no está publicado en npm, así que construya primero la imagen (como en la forma 2):

```sh
docker build -t git-wrapped https://github.com/didactika/git-wrapped.git
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/work" git-wrapped demo --out dist
```

Con ello se crea un sitio con una persona ficticia y una organización ficticia, con los dos roles de demostración en su pantalla de acceso.

## Siguiente

- [Referencia de configuración](page:reference/configuration)
- [Despliegue autoalojado](page:guides/developers/self-hosted-deployment)
- [Roles y demostración](page:concepts/roles-and-demo)
