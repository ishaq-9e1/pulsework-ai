# Task 19 — GitHub Actions CI and Snyk

The workflow is [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). It runs automatically for every push and pull request, and can also be started manually from GitHub Actions.

## Jobs and failure rules

| Job | Checks | Downloadable report |
| --- | --- | --- |
| Jest API tests | Node 24, `npm ci`, 66 Jest API tests with coverage, existing backend regression tests | `jest-and-coverage` contains Jest JSON and coverage JSON/HTML |
| Frontend checks | Node 24, `npm ci`, lint, frontend logic and component tests, production build | Terminal results in job logs |
| Snyk (frontend) | Production and development dependencies from the frontend manifest and lockfile | `snyk-frontend` JSON |
| Snyk (backend) | Production and development dependencies from the backend manifest and lockfile | `snyk-backend` JSON |

Commands retain their original nonzero exit codes. A failing Jest test, frontend check or Snyk scan fails its job and the workflow. Snyk is not set to continue on error, and there are no ignore rules or severity exclusions added to hide findings. Both Snyk matrix jobs run independently, so a failure in one does not cancel the other. Reports are uploaded even after a failure when files were generated, and retained for 14 days.

The backend tests use MongoDB Memory Server, a generated JWT secret and mocked Cloudinary. They need neither Atlas credentials nor the production JWT secret. MongoDB 8.2.6 is selected by the backend package configuration; its test binary downloads on the runner when required. Application `.env` files are not uploaded or required in Actions.

## Repository secret

In [repository Actions secrets](https://github.com/ishaq-9e1/pulsework-ai/settings/secrets/actions), create **SNYK_TOKEN** using your Snyk account token. Do not put its value in the workflow, source code, command arguments or documentation. The CLI receives it through the scan step's environment.

The existing `JWT_SECRET` repository secret is not used by these tests. Jest creates an isolated secret automatically.

A missing, invalid or unavailable Snyk token fails the scan job with a clear error; it is not counted as a successful security scan. Fork and Dependabot pull requests do not receive repository secrets. Their tests can run, but security scanning needs a trusted branch run with repository secrets available. The workflow deliberately does not use `pull_request_target` to expose secrets to untrusted pull-request code.

Actions are pinned to verified commit SHAs, the Snyk CLI is pinned to 1.1309.1, checkout does not persist Git credentials, and the GitHub token has only `contents: read`. New commits cancel older runs for the same branch. No production API or database secrets are passed to test jobs.

## Show the result to your mentor

1. Open [GitHub Actions](https://github.com/ishaq-9e1/pulsework-ai/actions/workflows/ci.yml) and select the latest **PulseWorks CI** run.
2. Show its triggering commit/event and all four jobs. A green run means every check passed.
3. Open **Jest API tests → Run Jest and collect coverage** to show the passing suite/test totals. The regression step shows the additional existing API, role, live-update and deployment checks.
4. Open **Snyk (frontend)** and **Snyk (backend) → Scan production and development dependencies** to show the real Snyk results. An npm audit result is separate from a Snyk result.
5. Download **jest-and-coverage**, **snyk-frontend** and **snyk-backend** from the run's **Artifacts** section. Open the extracted coverage `lcov-report/index.html` and scan JSON files as submission reports.
6. Capture the run summary with green jobs, the Jest totals and both Snyk results. Use screenshots of the actual GitHub run.
7. To demonstrate automatic execution, push another normal change or open a pull request. To rerun without a code change, choose **Run workflow** on the workflow page or **Re-run all jobs** on the run.

If Snyk reports vulnerabilities, review the saved JSON, update the affected dependency/override, rerun tests, and push the fix. If no compatible fix exists, document the advisory, affected dependency and limitation; do not suppress the finding just to obtain a green run. Account permissions, token expiry, organization settings and Snyk scan quotas can also fail a scan and must be corrected in Snyk/GitHub.

This workflow implements the Task 19 test and security checks. The existing Vercel and Render deployment integrations remain separately configured; this workflow does not add new deployment credentials or jobs.

References: [Snyk CLI test behavior](https://docs.snyk.io/developer-tools/snyk-cli/commands/test), [Snyk GitHub Actions setup](https://github.com/snyk/actions), [GitHub Actions secrets](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions).
