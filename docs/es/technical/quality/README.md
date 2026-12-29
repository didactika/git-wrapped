# Calidad

- [Perfil del proyecto](./project-profile.md)
- [Trazabilidad](./traceability.csv)
- Decisiones: [DEC-001](./decisions/DEC-001.md), [DEC-002](./decisions/DEC-002.md), [DEC-003](./decisions/DEC-003.md), [DEC-004](./decisions/DEC-004.md), [DEC-005](./decisions/DEC-005.md), [DEC-006](./decisions/DEC-006.md), [DEC-007](./decisions/DEC-007.md), [DEC-008](./decisions/DEC-008.md), [DEC-009](./decisions/DEC-009.md), [DEC-010](./decisions/DEC-010.md), [DEC-011](./decisions/DEC-011.md), [DEC-012](./decisions/DEC-012.md)

## Cómo se comprueba el producto

Cada solicitud de cambios ejecuta, en Docker o en la integración continua, las mismas comprobaciones:

| Comprobación | Qué cubre |
| --- | --- |
| Tipos | `tsc` sobre cada paquete. |
| Pruebas | Vitest: `packages/core`, `packages/collect`, `packages/cli`, `packages/web` y `auth/worker` (véanse las tablas de pruebas de cada caso de uso). |
| Política del sitio | Se construye un sitio de demostración y `scripts/check-site.mjs` comprueba su política de seguridad de contenido. |
| Archivos de despliegue | `docker compose config`, `helm lint`, `helm template`, `kubeconform` sobre los manifiestos, y se construyen las dos imágenes. |
| Análisis de código | CodeQL en cada solicitud de cambios; Dependabot propone actualizaciones de dependencias. |
| Prueba de humo | `scripts/smoke.mjs` abre un sitio servido en un navegador sin interfaz y falla ante errores de consola. |

## Idiomas

Las pruebas fallan cuando un idioma del sitio tiene claves que el inglés no tiene o carece de claves que sí tiene (`packages/web/test/i18n.test.ts`).
