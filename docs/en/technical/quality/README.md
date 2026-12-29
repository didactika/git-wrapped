# Quality

- [Project profile](./project-profile.md)
- [Traceability](./traceability.csv)
- Decisions: [DEC-001](./decisions/DEC-001.md), [DEC-002](./decisions/DEC-002.md), [DEC-003](./decisions/DEC-003.md), [DEC-004](./decisions/DEC-004.md), [DEC-005](./decisions/DEC-005.md), [DEC-006](./decisions/DEC-006.md), [DEC-007](./decisions/DEC-007.md), [DEC-008](./decisions/DEC-008.md), [DEC-009](./decisions/DEC-009.md), [DEC-010](./decisions/DEC-010.md), [DEC-011](./decisions/DEC-011.md), [DEC-012](./decisions/DEC-012.md)

## How the product is checked

Every pull request runs, in Docker or in the continuous integration, the same checks:

| Check | What it covers |
| --- | --- |
| Types | `tsc` over every package. |
| Tests | Vitest: `packages/core`, `packages/collect`, `packages/cli`, `packages/web` and `auth/worker` (see the test tables of each use case). |
| Site policy | A demo site is built and `scripts/check-site.mjs` checks its content security policy. |
| Deployment files | `docker compose config`, `helm lint`, `helm template`, `kubeconform` on the manifests, and the two images are built. |
| Code analysis | CodeQL on every pull request; Dependabot proposes dependency updates. |
| Smoke test | `scripts/smoke.mjs` opens a served site in a headless browser and fails on console errors. |

## Languages

The tests fail when a language of the site has keys that English lacks or lacks keys that it has (`packages/web/test/i18n.test.ts`).
