---
title: "Visión general"
summary: "Qué es git-wrapped, quién usa cada parte, las ediciones y las palabras que emplea esta documentación."
order: 10
---

git-wrapped convierte el historial de sus repositorios en un resumen del año. Una compilación lee GitHub, GitLab, Bitbucket, Gitea, Forgejo, Codeberg, Gogs, Azure DevOps, SourceHut, Gerrit o cualquier repositorio git (véase [Plataformas](page:reference/platforms)), calcula las cifras de cada persona y escribe un sitio estático. Las personas inician sesión en ese sitio y ven únicamente su propio Wrapped.

## Quién usa qué

| Lector | Qué hace | Empiece por |
|---|---|---|
| Una persona que contribuye | Inicia sesión, abre su historia, consulta sus años y estadísticas y actualiza sus datos desde su cuenta de GitHub. | [Primer acceso](page:getting-started/first-access) |
| Una persona administradora | Ve a todas las personas que han contribuido, elige qué datos se leen, diseña insignias, decide cómo se inicia sesión y publica el sitio de nuevo. | [Roles y demostración](page:concepts/roles-and-demo) |
| Quien despliega el producto | Publica el sitio con una GitHub Action, Docker, Docker Compose, Kubernetes o Helm, crea las credenciales y ejecuta el servicio de inicio de sesión. | [Inicio rápido](page:getting-started/quick-start) |

## Las partes

| Parte | Qué hace |
|---|---|
| Compilación (`git-wrapped build`) | Lee las fuentes, une las cuentas de cada persona, calcula estadísticas, arquetipos e insignias, cifra si se solicita y escribe el sitio. |
| Sitio | Una aplicación web estática. Tras iniciar sesión muestra la portada, la historia, la trayectoria y, para la administración, el área de administración. |
| Servicio de inicio de sesión | Un servicio pequeño que intercambia el código de acceso de GitHub por un token y entrega las claves personales en instancias cifradas. Opcional: se necesita para iniciar sesión con GitHub y para instancias cifradas. |
| Sincronización | La tarea programada que reconstruye y publica el sitio en sus propios servidores. En GitHub Pages es el flujo de trabajo que ya tiene. |

## Ediciones

| Edición | Qué añade |
|---|---|
| `community` | Todo lo relativo a git: volumen, ritmo, código, colaboración, arquetipo e insignias. |
| `team` | Pantallas de impacto (audiencia, alcance, plugin más usado, pulso) para las personas con datos de impacto, e insignias de equipo. Véase [Ediciones](page:concepts/editions). |

## Palabras que se usan aquí

| Palabra | Significado |
|---|---|
| Wrapped | El resumen del año de una persona para un periodo: una historia de hasta 23 pantallas. |
| Periodo | El intervalo que cubre un Wrapped: un año natural, los últimos 12 meses, un semestre, un trimestre, tres años o un intervalo personalizado. |
| Instancia | Un sitio publicado con su configuración, por ejemplo el de su organización. |
| Arquetipo | El perfil que mejor encaja con una persona, por ejemplo Bombero o Cartógrafo, con un modificador como «de noche». |
| Insignia | Un reconocimiento que se obtiene al cumplir una regla, con una rareza de común a legendaria. |
| Enlace personal | Una dirección que termina en `#u=…&k=…` y abre el Wrapped cifrado de una persona. |
| Demostración | Un sitio con datos ficticios en el que se elige un rol, no una persona. |
