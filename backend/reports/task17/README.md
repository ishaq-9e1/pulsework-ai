# Task 17 — automated testing and dependency security audit

Verified on 10 December 2026 in the existing PulseWorks-AI application.

## Configuration and coverage

- Jest 30.5.2 runs in the Node environment with real timers, one worker and `resetModules: false`, using `backend/jest.config.cjs`.
- Supertest sends requests through the actual Express application, authentication middleware, validation and MongoDB models.
- Each suite starts and stops its own MongoDB Memory Server. Collections are cleared between test cases while retaining indexes. The test server binary is pinned to MongoDB 8.2.6; the patched test dependency is 12.0.0.
- Tests generate their own JWT secret and do not load the development `.env`. Cloudinary upload and deletion are Jest mocks; no real images are uploaded or deleted.
- The existing 43 Node test-runner cases are preserved as `test:regression`.

| Jest suite | Checks |
| --- | --- |
| `auth.test.js` | Register, Login, Logout and `/auth/me`; bcrypt hash and salt rounds; secret-free responses; duplicate emails; invalid inputs and injection; signup privilege escalation; HttpOnly cookie and Bearer JWT; expiry, forgery, issuer and subject checks; inactive/deleted users; server-side logout revocation |
| `adminUsers.test.js` | Admin creates Employee, Manager and Admin accounts; list/read/update/delete; password updates and preservation; duplicate emails; malformed IDs and missing records; invalid data; 401/403 enforcement; role changes; deactivation; self-protection |
| `profileImages.test.js` | Actual Multer validation; mocked uploads/replacement/deletion persisted in MongoDB; extension, MIME, signature and size failures; authentication; provider and database failures with cleanup |

All **66 Jest cases in 3 suites pass**. The targeted coverage run reports **97.23% lines** across the authentication, user and profile controllers, authentication middleware and User model; authentication controller line coverage is **100%**. The existing **43 backend regression cases**, **4 frontend logic cases**, **18 frontend component cases**, frontend lint and production build pass. Browser regression checks pass: **17 passed**, with 10 intentionally skipped duplicate mobile/tablet scenarios. Authentication, CRUD, Admin-only logging and actual WebSocket updates were exercised.

See [jest-report.json](jest-report.json) for individual case results. The complete local Jest JSON is generated in ignored `backend/test-results/jest-results.json`; HTML coverage is generated in ignored `backend/coverage/lcov-report/index.html`.

## Audit findings and fixes

1. Initial backend audit: **3 critical findings**, all in the development-only `mongodb-memory-server → mongodb-memory-server-core → mongodb` chain. The driver findings concern SRV validation and database-reply isolation. See [audit-before.json](audit-before.json).
2. Executed `npm audit fix`. The critical chain required a major upgrade beyond the existing range, so upgraded `mongodb-memory-server` from 11.4.0 to **12.0.0** explicitly.
3. Adding Jest exposed moderate findings in transitive `glob`/`minimatch` dependencies. Added npm overrides for **glob ^15.0.3** and **minimatch ^11.0.12**, retaining the existing patched `ws` override. Verified test discovery, runtime module resolution, coverage generation and the full test suite with these versions.
4. Final complete backend audit: **0 vulnerabilities**, including development dependencies. See [audit-after.json](audit-after.json).
5. Final production-only backend audit: **0 vulnerabilities**. See [production-audit.json](production-audit.json).
6. Frontend audit: **0 vulnerabilities**. See [frontend-audit.json](frontend-audit.json).

**Unresolved npm audit vulnerabilities: none at this audit date.** npm deprecation notices and Node's expected experimental VM-module notice are separate from npm audit security findings. Dependency auditing does not replace application security review, and advisories can change over time.

## Reproduce and demonstrate

From the repository root, with Node 24.9 or newer:

```sh
npm --prefix backend ci
npm --prefix backend test
npm --prefix backend run test:report -- --coverage
npm --prefix backend run test:regression
npm --prefix backend audit
npm --prefix backend audit --omit=dev
npm --prefix frontend audit
```

On a fresh computer, MongoDB Memory Server needs network access to download the pinned test binary. The normal app and test databases run separately. For the demonstration, show the 66 passing Jest cases, open the HTML coverage report, show the before/after audit JSON and the current zero-vulnerability terminal output, then open the test suites to explain 401 versus 403 and the Cloudinary mocks.
