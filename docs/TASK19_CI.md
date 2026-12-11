# Task 19 — GitHub Actions CI and Snyk

The workflow is [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). It follows the supplied mentor template: **PulseWorks AI CI Pipeline**, push/pull-request triggers for `main` and `master`, Node 24, `npm ci`, Jest/Supertest tests, then a Snyk job with `needs: backend-tests`. The actual backend directory is `backend`. Manual **Run workflow** is also available.

## Jobs and reports

| Job | Checks | Downloadable report |
| --- | --- | --- |
| Jest and Supertest Tests | Install backend dependencies and execute all 66 Jest API tests with coverage | `jest-and-coverage`: Jest JSON and coverage JSON/HTML |
| Snyk Vulnerability Scan (backend) | Backend production dependencies, high/critical severity | `snyk-backend`: Snyk JSON |
| Snyk Vulnerability Scan (frontend) | Frontend production dependencies, high/critical severity | `snyk-frontend`: Snyk JSON |

The security job uses a two-directory matrix so both application dependency trees are scanned, as required by Task 19. Its scan command uses the mentor's `snyk test --severity-threshold=high` policy, with an extra JSON-report argument. Test and scan commands retain their nonzero exit codes. A failed Jest test blocks security jobs; a failed Snyk scan fails the workflow. No `continue-on-error` or advisory ignore rules are used. Reports upload after failures when generated and are retained for 14 days.

The automatic security gate covers **high and critical production dependency vulnerabilities**. A separate initial full scan also included development dependencies; its additional findings and fixes are documented in [TASK19_SECURITY_REVIEW.md](TASK19_SECURITY_REVIEW.md).

## Secrets and isolation

In [repository Actions secrets](https://github.com/ishaq-9e1/pulsework-ai/settings/secrets/actions), configure **SNYK_TOKEN** from your Snyk account and **JWT_SECRET** to match the mentor template. Do not put secret values in source files, workflow commands or documentation.

The workflow declares `JWT_SECRET` as in the mentor template. Existing Jest setup replaces it with a newly generated test secret and uses isolated MongoDB Memory Server instances and mocked Cloudinary; tests do not use Atlas or production sessions. MongoDB 8.2.6 downloads on the runner when needed. `.env` files are excluded from GitHub.

The GitHub token has `contents: read`, and checkout does not persist credentials. Fork/Dependabot pull requests do not receive repository secrets: tests still generate their own test secret, while Snyk needs a trusted branch run with `SNYK_TOKEN` available. A missing/invalid token causes a scan failure. The workflow does not use `pull_request_target` to expose secrets to untrusted code.

## Show the result to your mentor

1. Open [GitHub Actions](https://github.com/ishaq-9e1/pulsework-ai/actions/workflows/ci.yml), then the latest **PulseWorks AI CI Pipeline** run.
2. Show the triggering commit/event and the three successful jobs.
3. Open **Jest and Supertest Tests → Run Jest Tests** to show the passing Jest suite/test totals.
4. Open both **Snyk Vulnerability Scan** jobs and their **Run Snyk Security Scan** steps to show the actual scan results and policy.
5. Download the **jest-and-coverage**, **snyk-backend** and **snyk-frontend** artifacts. Open the extracted `lcov-report/index.html` and scan JSON files as submission reports.
6. Capture the actual run summary with successful jobs, Jest totals and both Snyk scan results.
7. Push a normal change or open a pull request targeting `main`/`master` to demonstrate automatic execution. Alternatively, use **Run workflow** or **Re-run all jobs**.

When Snyk reports vulnerabilities, review the JSON and apply available dependency fixes, then rerun tests and push. Document advisories with no available patch. Authentication, organization settings or scan quota errors require account configuration; they are not vulnerability-free results.

Existing Vercel/Render integrations remain separately configured. This workflow adds test/security checks and does not add deployment credentials or jobs.

References: [Snyk CLI test behavior](https://docs.snyk.io/developer-tools/snyk-cli/commands/test), [Snyk GitHub Actions](https://github.com/snyk/actions), [GitHub Actions secrets](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions).
