---
title: "Módulos"
summary: "Añada datos, pantallas del Wrapped, textos, vistas de detalle, música e insignias propios con un módulo que se guarda en el repositorio de su configuración."
order: 50
---

Un módulo amplía git-wrapped sin modificarlo. Es una carpeta, un archivo o un paquete del repositorio que contiene la configuración, y puede añadir:

- datos para cada persona, leídos de archivos de ese repositorio;
- pantallas en la historia, con sus textos, vistas de detalle y música;
- insignias, arquetipos, modificadores y métricas para las reglas.

## Un módulo mínimo

Cree `modules/talks/index.ts`:

```ts
import { defineModule, esc, odo, paneA, rv } from '@git-wrapped/module-api';

export default defineModule({
  id: 'talks',
  name: { en: 'Talks', es: 'Charlas' },
  data: {
    inputs: { talks: { path: 'data/talks.json', optional: true } },
    provide: ({ inputs }) => ({ data: inputs.talks ? JSON.parse(inputs.talks) : {} }),
    demo: () => ({ talks: 12 }),
  },
  slides: [{
    id: 'talks', act: 3, after: 'pipes', colors: ['ink', 'white', 'lemon', 'mint'],
    when: [{ path: 'talks', gt: 0 }],
    html: (x) => {
      const { talks } = x.data as { talks: number };
      return paneA(`<p class="k fi">${esc(x.t('s.talks.k'))}</p>`
        + `<div class="huge" data-replay style="font-size:24cqw">${odo(talks, x.n)}</div>`
        + `<p class="say">${rv(esc(x.t('s.talks.say')), 0)}</p>`);
    },
  }],
  texts: {
    en: { 'act.3': 'On stage', 'slide.talks': 'Talks', 's.talks.k': 'Talks', 's.talks.say': 'talks given' },
    es: { 'act.3': 'En escena', 'slide.talks': 'Charlas', 's.talks.k': 'Charlas', 's.talks.say': 'charlas impartidas' },
  },
});
```

El módulo lee `data/talks.json`, un archivo que asigna al identificador de cada persona (el de `people`) sus datos:

```json
{ "ana": { "talks": 7 } }
```

Actívelo en `config/wrapped.yml`. Las rutas son relativas al directorio de trabajo de la compilación, que es la raíz del repositorio en la línea de órdenes y en la GitHub Action (para la sincronización autoalojada, véase [Despliegue autoalojado](page:guides/developers/self-hosted-deployment)):

```yaml
modules: [./modules/talks]
```

Después compile. `git-wrapped demo --out dist --modules ./modules/talks` muestra la pantalla con los datos de `data.demo`.

Un módulo puede recibir opciones propias:

```yaml
modules:
  - path: ./modules/talks
    options: { file: ../data/talks.json }
```

Una entrada que declara `option: 'file'` lee la ruta indicada en esa opción. La GitHub Action admite además la entrada `modules`, con una ruta por línea o separadas por comas.

## Qué declara un módulo

| Campo | Contenido |
|---|---|
| `id` | Letras minúsculas, cifras y guiones, de 2 a 31 caracteres. Los datos del módulo de una persona están en `stats.ext.<id>`. |
| `name`, `version` | Nombre que se muestra y versión del módulo. |
| `data` | `inputs` (los archivos que se leen), `provide` (devuelve `{ data: { <id de persona>: … } }`) y `demo` (datos de la persona ficticia). |
| `slides` | Pantallas: `id`, `act`, `after`, `colors`, `when` (los datos que necesita la pantalla), `html` y, opcionalmente, `fx`, `cue`, `stagger`, `hits` e `interactive`. |
| `texts` | Textos por idioma. El título de una pantalla es `slide.<id>` y el nombre de un acto es `act.<act>`. |
| `details` | Vistas de detalle por tipo de clave, que se abren desde una pantalla. |
| `rules` | `badges`, `archetypes`, `modifiers` y `metrics`, con el formato de [Reglas](page:reference/rules). |
| `styles` | CSS del módulo. El nombre de cada `@keyframes` empieza por el `id` del módulo y un guion. |

Una pantalla sin `cue` suena con la música de la pantalla de commits. Una pantalla cuyo `when` no se cumple se omite para esa persona.

## Datos y periodos

`provide` se ejecuta una vez por cada periodo que ofrece el sitio: el actual y cada año del historial. Recibe `period` (`start`, `end` y `label`, con las fechas como `AAAA-MM-DD`) y lo que devuelve llega únicamente al Wrapped de ese periodo. Devuelva los datos que le correspondan y ninguna entrada para quien no tenga; las pantallas, insignias y cifras del módulo no aparecen entonces en ese periodo. Un archivo cuyas cifras se refieren a unas fechas concretas tiene que indicar cuáles:

```ts
provide: ({ inputs, period }) => {
  // data/talks.json: { "from": "2026-01-01", "to": "2026-12-31", "people": { "ana": { "talks": 4 } } }
  const file = inputs.talks ? JSON.parse(inputs.talks) : null;
  return { data: file && file.from >= period.start && file.to <= period.end ? file.people : {} };
},
```

## Actividad del equipo

`provide` recibe además `activity`: lo que hizo cada persona en ese periodo, con el identificador de `people` como clave. Sirve para comparar a una persona con el equipo, por ejemplo para indicar qué posición ocupa. Las personas sin commits, revisiones ni pull requests en el periodo no tienen entrada.

**Un módulo recibe la actividad de todas las personas.** Lo que devuelve para una persona se publica en el archivo de esa persona, así que no debe devolver los valores de otras, ni una lista de la que puedan deducirse.

| Campo | Contenido |
|---|---|
| `commits` | Commits, sin contar las fusiones. |
| `reviews` | Revisiones hechas a otras personas. |
| `pullRequests` | Pull y merge requests abiertas. |
| `activeDays`, `longestStreak` | Días con commits y la racha más larga de días consecutivos. |
| `repositories`, `languages` | Repositorios en los que trabajó y lenguajes con al menos el 3 % de las líneas cambiadas. |
| `monthly` | Commits por mes: `[{ month: 'YYYY-MM', commits }]`. |

Contiene los totales que muestra el Wrapped de cada persona, sin nombres de repositorios, mensajes ni colaboradores, y es una copia: modificarla no afecta a la compilación. Por ejemplo, cada persona recibe su propia cifra y la media del equipo:

```ts
provide: ({ activity }) => {
  const all = Object.values(activity);
  const average = all.reduce((sum, a) => sum + a.commits, 0) / (all.length || 1);
  return { data: Object.fromEntries(Object.entries(activity).map(([id, a]) => [id, { commits: a.commits, average }])) };
},
```

## Límites y seguridad

- Un módulo es código que se incorpora al sitio. Revíselo como cualquier otra dependencia.
- La compilación reúne los módulos en `modules.js` y `modules.css`, que sirve el propio sitio. La política de seguridad de contenidos del sitio no cambia.
- El proveedor de datos se ejecuta aislado: no tiene red, variables de entorno, tokens ni acceso a más archivos que las entradas declaradas. Las pantallas no reciben la sesión.
- Los nombres de las animaciones son comunes a todas las hojas de estilos del sitio, por lo que cada `@keyframes` de `styles` lleva el nombre de su módulo, por ejemplo `talks-rise` en el módulo `talks`. La compilación se detiene ante cualquier otro nombre.
- La ruta de un módulo debe quedar dentro del directorio de trabajo de la compilación.
- No se admiten el almacenamiento del navegador, las peticiones de red ni el código dinámico.
- Los datos de un módulo para una persona se limitan a 64 KB, y cada archivo de entrada a 4 MB salvo que el módulo indique `maxBytes` (8 MB como máximo).
- Todo lo que declara un módulo se valida. Los identificadores no pueden repetir los de git-wrapped ni los de otro módulo, y los textos no pueden sustituir a los existentes. Escriba todo valor en el HTML a través de `esc`.
