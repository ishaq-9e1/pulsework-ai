# Task 19 — Snyk findings and remediation

Reviewed on 11 December 2026. Initial full scan: [GitHub Actions run 48718172902](https://github.com/ishaq-9e1/pulsework-ai/actions/runs/48718172902). Its artifacts contain the original complete frontend/backend Snyk JSON reports. The initial run correctly failed on findings, while its Jest API tests and frontend checks passed.

## Available fixes applied

| Dependency | Finding | Change |
| --- | --- | --- |
| Axios | Medium SSRF, `SNYK-JS-AXIOS-23776539` | Upgrade the frontend dependency from 1.21.1 to ^1.22.0 |
| parse5, through jsdom | High uncaught exception, `SNYK-JS-PARSE5-22742152` | Override the test parser to ^8.1.1; verify existing component tests, lint and build |

The updated frontend lockfile records these versions. Both npm dependency audits reported zero vulnerabilities before these Snyk-specific fixes; the scanners use different advisory databases.

## Unresolved development dependency findings

The full scan reported these advisories with **no patched version listed by Snyk**:

| Dependency | Severity | Advisory | Dependency path |
| --- | --- | --- | --- |
| formidable 3.5.4 | High | `SNYK-JS-FORMIDABLE-23787326` | backend → Supertest → Superagent → formidable |
| superagent 10.4.2 | High | `SNYK-JS-SUPERAGENT-23787350` | backend → Supertest → Superagent |
| uri-js 4.4.1 | High | `SNYK-JS-URIJS-19963963` | frontend → ESLint → Ajv → uri-js |
| uri-js 4.4.1 | Medium | `SNYK-JS-URIJS-19963961`, `SNYK-JS-URIJS-20341609` | frontend → ESLint → Ajv → uri-js |
| picomatch 2.3.2 / 4.0.7 | Medium | `SNYK-JS-PICOMATCH-23050693` | backend Jest tooling and frontend Vite/Vitest tooling |

These packages remain in development/test tooling. Production backend builds use `npm ci --omit=dev`; the frontend deployment serves Vite's static build. Supertest remains required by Tasks 17/19. No ignores or fake patched-version overrides were added for the unpatched advisories. Review upstream patches when available, keep CI inputs trusted, and rerun full scans after dependency updates. Their development-only location does not erase the findings.

## Automated gate selected by the mentor

The mentor-provided workflow uses `snyk test --severity-threshold=high`, which scans production dependencies by default and fails on high/critical findings. The final workflow follows that policy for both frontend and backend. Passing that gate establishes its stated production/high-critical scope; the unpatched development advisories above remain documented separately.

For a full local scan including development dependencies, authenticate with Snyk and run `snyk test --dev` from each application folder. A failing full scan is expected while the unresolved upstream advisories remain.
