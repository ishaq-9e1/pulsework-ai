# PulseWorks AI

A MERN workspace with MongoDB user, team, project and task management; cookie-based JWT authentication; Admin, Manager and Employee permissions; Cloudinary profile photos; and Gemini chat and task summaries; and authenticated Socket.IO notifications and activity feeds.

## Project structure

```text
pulseworkai/
├── frontend/   # React, pages, components, frontend tests and Vite configuration
├── backend/    # Express, MongoDB models, APIs, Socket.IO, logs and backend tests
└── README.md
```

Each application has its own `package.json`, lockfile, dependencies and capital-D `Dockerfile`.

## Run locally

The backend reads `backend/.env`. The frontend uses the same-origin `/api` development proxy, so it also works if Vite chooses another available port.

```sh
# Backend terminal
cd backend
npm ci
cp -n .env.example .env
npm run dev

# Frontend terminal, from the project root
cd frontend
npm ci
cp -n .env.example .env
npm run dev
```

Keep local MongoDB running. The local database setting is `MONGODB_URI=mongodb://127.0.0.1:27017/pulseworksDB`. In Compass connect to `mongodb://127.0.0.1:27017`, then open **pulseworksDB**. The collections are **users**, **teams**, **projects**, **tasks**, **employees**, **activities** and **comments**. Refresh the collection after saving a record in the site. The separate Employees page stores contact records; login accounts and profile photos belong to Users.

Set `JWT_SECRET` to a random secret of at least 32 bytes, the three `CLOUDINARY_` credentials for photos, and `GEMINI_API_KEY` plus your available Flash-Lite `GEMINI_MODEL` for AI. Keys remain in the backend. Both `.env` files are ignored by Git. The health endpoint is `http://localhost:3000/api/health`.

For deployment, use HTTPS with `NODE_ENV=production`, replace the MongoDB URI with Atlas, and serve the frontend and `/api` under the same site. Configure `CLIENT_ORIGIN` for the actual frontend origin. Production session cookies are Secure; local HTTP cookies are intentionally not Secure.

## Accounts and permissions

Public registration always creates an **Employee**. An **Admin** creates Manager and Employee accounts from **Users**, chooses their initial passwords, and can later change roles or deactivate accounts. The first Admin can be enabled locally with `npm run promote-admin -- your-email@example.com` from `backend`; this requires access to the server environment.

| Action | Admin | Manager | Employee |
| --- | --- | --- | --- |
| Users, roles and activation | Manage all | Own profile | Own profile |
| Employee contact records | Manage all | View relevant records | No access |
| Teams and membership | Manage all | View assigned teams | View own teams |
| Projects | Manage all | Manage own projects | View assigned projects |
| Tasks | Manage all, including delete | Create/edit managed tasks | View own tasks and update status |
| Profile photos and AI | Own account | Own account | Own account |

A team has a Manager as leader and active Employees as members. A project has an active Manager and one or more teams. Project tasks must be assigned to a project/team member. Standalone tasks remain supported; an Admin can assign their Manager when editing them. Project progress is the percentage of its tasks marked Completed.

Roles and active status are read from MongoDB on every authenticated request. Editing browser storage cannot grant API access. Accounts cannot change their own role or deactivate themselves. Referenced users, teams and projects cannot be deleted until their assignments are removed. This prevents broken links between records.

## Demonstration for Tasks 13–15

Use a normal browser window for Admin and separate browser profiles for Manager and Employee. Normal tabs share the same login cookie. Sign out from **Settings** to switch accounts; logout ends that account's existing sessions.

### Task 13 — JWT cookies and roles

1. Sign in as Admin. In browser developer tools → **Application → Cookies**, select the site and show **pulseworks_session** with **HttpOnly**, **SameSite=Lax** and its one-hour expiry. Local HTTP does not use Secure; production HTTPS does.
2. In the Console run `document.cookie`. It cannot reveal the HttpOnly authentication cookie. No JWT is stored in localStorage or sessionStorage.
3. In Postman import **backend/postman/Security.postman_collection.json**. Set its **baseUrl** to `http://localhost:3000/api`, and enter your Admin's **adminEmail** and **adminPassword** in its variables. Run the collection in order.
4. Show the passing cases: missing/invalid cookie → **401**; Manager/Employee requesting all users → **403**; Employee changing another person's task → **403**; permitted status update → **200**; Admin task deletion → **200**.
5. Show **Settings → Sign out**, then revisit Dashboard. The site requires login. In Postman the logout response expires the cookie, and `/auth/me` returns **401** afterward, including with a copied pre-logout token.

The security collection creates temporary accounts and records, then removes them. It uses explicit cookie headers to keep the three role demonstrations independent, plus normal cookie-jar requests for `/me` and logout. The React site uses the HttpOnly cookie automatically through Axios `withCredentials`; Bearer authentication remains available for the earlier Task 12 demonstration.

### Task 14 — AI Task Auto-Summarizer

1. As Admin or Manager open **Create task**. Enter a description such as: “Review the login flow, verify the three user roles, test task assignment and document the results.”
2. Click **Summarize with AI**. Show the loading message, then the concise summary. The same button is available on a saved task's detail page, including for its assigned Employee.
3. Show the Network request to **POST /api/ai/summarize**. Only the description goes to your backend; the Gemini API key is never sent to the browser. Clearing the description shows a validation message.
4. Import **backend/postman/AI.postman_collection.json** and run it in order. It generates one live summary, verifies missing-cookie and invalid-input failures, then demonstrates the shared **10 AI requests per user per minute** limit with **429** and **Retry-After**. The requests intentionally consume only the temporary demo account's quota.

Gemini provider failures are covered by backend tests: invalid credentials, upstream quota limits, missing output and connection failures. Chat and summarization share the AI limit. Sign-in and registration also have a separate per-IP limit.

### Task 15 — Integrated management

1. **Admin → Users:** create a Manager and an Employee with passwords you choose. Search by name/email, filter role/status, edit details, and deactivate/reactivate the Employee. More than 10 matching records enables Next/Previous pagination.
2. **Admin → Teams:** create a team, select that Manager as leader, and select the Employee. Show the saved leader and members; edit the team to add/remove members.
3. **Manager → Projects:** create a project with description, start/end dates, that team, and Active status. Show the project card with its Manager, team and progress.
4. **Manager → Project → Add task:** assign the Employee, choose Low/Medium/High priority and a due date. Save, refresh, and show the task still present. Use My Tasks search, status/project/assignee/priority filters and pagination.
5. **Employee → My Tasks:** only permitted assigned tasks appear. Change Pending → In Progress → In Review → Completed. The Employee has no user/team/project management actions or task-delete action.
6. Return to **Projects/Dashboard** as Manager or Admin. Completion changes project progress; counts and task lists update automatically without reloading the page. The dashboard shows scoped users, active users, teams, projects, task statuses, assigned tasks and overdue tasks.
7. In Compass show the corresponding documents in **pulseworksDB → users/teams/projects/tasks**. IDs link the task to its user and project, the project to its Manager and teams, and the team to its leader and members.
8. For deletion, use Admin to delete the task first, then delete the project, team and unused demo users. Deleting a referenced record first returns a useful **409** message.

The **Security** Postman collection also verifies these linked CRUD operations, duplicate membership rejection, date validation, membership revocation, role permissions and progress. API list requests accept `page`, `limit` and `search`; users additionally accept `role`/`active`, projects `status`, and tasks `status`/`priority`/`project`/`assignedTo`.

## Task 16 — Real-time activity and notifications

The existing Express server now hosts Socket.IO on `/socket.io`. Connections authenticate using the same HttpOnly JWT cookie as the REST APIs. Each connection joins a private user room selected by the server. Clients cannot choose recipients or broadcast workspace events. The development proxy forwards WebSocket upgrades to port 3000; production hosting must also forward `/socket.io` with WebSocket support.

Activities are stored in MongoDB before broadcast. A unique event key, distinct recipient IDs, Socket.IO room unions and client event-ID deduplication prevent duplicate delivery. The dashboard Activity Feed includes your own actions; the notification bell counts actions from other people. Notifications retain read state in MongoDB, and marking them read synchronises your other open sessions. Reconnecting reloads saved history, including events missed offline. Existing periodic rechecks remain available for data recovery.

| Change | Who receives it |
| --- | --- |
| User created/updated/activated/deactivated | Other active Admins |
| Team created/updated or members changed | Current and affected former members, leader and Admins |
| Project created/updated/status changed | Assigned teams, project Manager and Admins |
| Task created or reassigned | Assigned/affected users, responsible Managers and Admins |
| Task status, priority, due date or other details changed | Relevant project/team members, assigned users, Managers and Admins |
| Comment added | Relevant task/project/team users and Admins; comment text is retrieved separately with task-access checks |

All activity and notification reads are authenticated and scoped to the current account. Passwords, JWTs and recipient lists are never included in event payloads. Deactivation, role changes and logout disconnect affected sockets. Connected sessions also close when their JWT expires. Comments use the same task permissions, server sanitization and a separate 30-comments-per-user-per-minute limit.

### Show Task 16 to your teacher

1. Open Manager and Employee accounts in separate browser profiles, with the Employee assigned to the Manager's project/team. Keep the Employee's Dashboard visible and show **Live updates connected** beside Activity Feed.
2. As Manager create a task assigned to that Employee. The Employee's notification bell and Activity Feed update immediately. Click the bell, then **Mark all as read** to show the count clearing. Refresh to demonstrate that the saved history/read state remains.
3. Open the task as Employee and add a comment under **Comments and updates**. The Manager receives the comment notification immediately. Changing task status/priority/due date or project status also creates relevant activity.
4. As Admin add/remove a team member, or create/update/deactivate an account. Show the corresponding changes in another relevant user's session. Unrelated Employees receive no administrative or private workspace events.
5. In browser developer tools → **Network → WS**, show the `/socket.io` connection and incoming `activity:new` messages. The polling-disabled browser test proves socket delivery independently of periodic fetching.
6. In Compass open **pulseworksDB → activities** to show the saved type, message, performedBy, target references, recipients and timestamp. **comments** stores task comments. Sign out from Settings to show the socket closing and protected pages requiring login.

Import **backend/postman/Realtime.postman_collection.json**, set `baseUrl`, `adminEmail` and `adminPassword`, and run in order. It verifies activity persistence, targeted notification history, comments, private access, read state and membership revocation. Demo accounts/entities are removed at the end; their audit events intentionally remain in that database. Automated tests use temporary MongoDB databases and do not change your local demo data.

For a live Socket.IO request in Postman, connect to `http://localhost:3000`, include the `pulseworks_session` cookie from a successful login, and listen for `activity:new`, `notifications:read` and `session:ended`. Trigger changes from another account. A raw WebSocket request is not a Socket.IO client; choose Postman's Socket.IO request type. See the [official Socket.IO room documentation](https://socket.io/docs/v4/rooms/) for the targeted-delivery mechanism.

| API | Purpose |
| --- | --- |
| `GET /api/activities?page=1&limit=10` | Current user's recent activity |
| `GET /api/notifications?page=1&limit=10` | Current user's notification history and unread count |
| `PUT /api/notifications/:id/read` | Mark an owned notification read |
| `PUT /api/notifications/read-all` | Mark current notifications read |
| `GET /api/tasks/:id/comments?page=1&limit=10` | Read comments on a permitted task |
| `POST /api/tasks/:id/comments` with `{ "body": "Ready for review" }` | Add a validated comment and notify relevant users |

## Earlier tasks: profile photos and passwords

For Task 11, use **Settings → Profile image** to upload JPG/JPEG/PNG/WEBP up to 2 MB. Show the image in Cloudinary and `profileImageUrl`/`profileImagePublicId` in **pulseworksDB → users**. Replace the image to show the previous Cloudinary asset being removed, then delete it. Multer uses memory storage and checks size, extension, MIME type and image signature. Import **backend/postman/Profile.postman_collection.json** for upload/replace/invalid-file/delete checks; choose the sample `backend/postman/fixtures/avatar.png` for valid uploads and a non-image for the invalid-file request.

For Task 12, register/sign in and show the User document's bcrypt hash instead of a plain password. Passwords are never returned by the API. Import **backend/postman/Auth.postman_collection.json** to demonstrate registration, duplicate email, password verification, JWT expiry, protected requests and token tampering. The JWT now travels in the Task 13 cookie.

## Winston logging and the Logs tab

Sign in as **Admin** and open **Management → Logs**. The page displays recent HTTP requests, errors, sign-in outcomes and Socket.IO connection/disconnection events. Search by event, route or request ID; filter INFO/WARN/ERROR/DEBUG; expand **View details**; or click **Refresh logs**. The page also refreshes automatically. Manager and Employee accounts cannot open the Logs page or its API.

The viewer shows the latest 500 entries from the current backend process and returns at most 100 matching entries at once. Restarting the server clears this recent buffer; the rotating files keep saved history. Successful log-view requests are omitted from request logging to avoid the viewer filling its own list. Failed or forbidden access is still logged.

Winston writes JSON records to the terminal and to:

- `backend/logs/application-YYYY-MM-DD.log` — application, request and connection logs.
- `backend/logs/error-YYYY-MM-DD.log` — errors only.

Files rotate daily or at 5 MB, keeping seven files per stream. The `logs` directory is ignored by Git. Change `LOG_LEVEL=info` in `backend/.env` to `warn`, `error` or `debug` to control verbosity. Logging runs automatically when starting the backend normally; tests are quiet unless explicitly configured to capture logs.

Requests receive an `X-Request-Id` response header. The same ID links `http.request`, `http.error` and authentication entries; HTTP logs include method, route template, status and duration. Request bodies, query values, passwords, cookies, Authorization headers, AI prompts and uploaded files are excluded. Error records retain safe error types/codes and source locations rather than raw exception messages. Sensitive metadata and configured secrets are additionally redacted by the logger.

To demonstrate, open Logs as Admin, make a normal request, then try a wrong password in another browser profile. Filter WARN to show `auth.login_failed` and its 401 request, and INFO to show successful requests or `socket.connected`. Open browser Network response headers to match `X-Request-Id` with **View details**. Errors from failed backend operations go into both application and error files. The API is `GET /api/logs?level=warn&search=auth&limit=100` and is Admin-only.

## Dockerfiles

The two capital-D Dockerfiles build each app independently:

```sh
docker build -t pulseworks-backend ./backend
docker build -t pulseworks-frontend ./frontend
```

The backend image runs Express and Socket.IO on port 3000 as a non-root user. Supply its credentials at runtime with `--env-file backend/.env`; `.env`, local dependencies, logs and tests are excluded from the build context. Keep MongoDB separate from the image.

The frontend image builds React and serves it through Nginx on port 80. It forwards `/api` and `/socket.io` to a backend container named `backend` on the same Docker network, including WebSocket upgrade headers and React route fallbacks.

For a local Docker Desktop demonstration using the existing MongoDB on your Mac:

```sh
docker network create pulseworks
docker run -d --name backend --network pulseworks --env-file backend/.env -e MONGODB_URI=mongodb://host.docker.internal:27017/pulseworksDB -e NODE_ENV=development -e CLIENT_ORIGIN=http://localhost:8080 -v pulseworks-logs:/app/logs pulseworks-backend
docker run -d --name frontend --network pulseworks -p 8080:80 pulseworks-frontend
```

Open `http://localhost:8080`. The local HTTP example sets `NODE_ENV=development` so login cookies work without HTTPS. For deployment, use HTTPS, `NODE_ENV=production`, the correct `CLIENT_ORIGIN`, and your production MongoDB URI. The `.env` file stays outside both images.

## Verification

```sh
npm --prefix backend run test:all
npm --prefix frontend test
npm --prefix frontend run test:components
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix frontend run test:ui
```

Backend and browser tests use temporary MongoDB databases. Run the verification commands above from the repository root. Backend unit tests simulate Cloudinary and Gemini failures; Postman collections can exercise the configured live providers. Browser tests require Playwright Chromium (`npx playwright install chromium`) and free test ports 3011/5173; they verify CRUD, cookie behavior, role workflows, live updates and desktop/tablet/mobile layouts. Stop a development frontend on 5173 before running those browser tests. No tests erase the local demonstration database.

Do not export filled Postman credentials or session variables into Git. Changes should be reviewed locally and pushed only with the owner's approval.

## UI credits

Some UI components are adapted from [shadcn/ui](https://ui.shadcn.com/). The following notice applies to those components.

<details>
<summary>shadcn/ui MIT license</summary>

MIT License

Copyright (c) 2023 shadcn

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

</details>

## Task 17: automated testing and dependency audit

The backend now uses Jest and Supertest for 66 authentication, Admin User CRUD and profile-image cases. Each suite uses an isolated MongoDB Memory Server, resets collections between cases and mocks Cloudinary. Existing backend regression tests remain available.

From the project root:

```sh
npm --prefix backend test
npm --prefix backend run test:report -- --coverage
npm --prefix backend run test:regression
npm --prefix backend audit
npm --prefix backend audit --omit=dev
```

Use Node 24.9 or newer for Jest's native ESM dependency support. The test script enables VM modules; the Node experimental notice is expected. The test MongoDB binary is pinned to 8.2.6 for repeatability. First-time installation needs access to MongoDB's binary download service. Tests never connect to the development or Atlas database or read `backend/.env`.

See [the Task 17 submission report](backend/reports/task17/README.md) for test results, coverage, audit findings, fixes and remaining vulnerabilities.

## Render deployment preparation

The repository-root `render.yaml` prepares the Node backend for Render with `backend` as its root directory. The approved frontend origin is `https://pulsework-ai-pied.vercel.app`. Production requests require HTTPS, cookies use HttpOnly/Secure/SameSite=None, and CORS and Socket.IO share the exact approved origin.

Follow [the Render deployment guide](docs/RENDER_DEPLOYMENT.md) to connect Atlas, enter runtime secrets, deploy the backend and set `VITE_API_URL` in Vercel. Render account access and production secrets are still required; this configuration alone does not publish a backend.

## Task 19: GitHub Actions and Snyk

[PulseWorks AI CI Pipeline](https://github.com/ishaq-9e1/pulsework-ai/actions/workflows/ci.yml) follows the mentor template: Jest API tests with coverage, followed by Snyk high/critical production dependency scans for both applications on pushes and pull requests targeting `main`/`master`. Configure `SNYK_TOKEN` and `JWT_SECRET` in GitHub Actions secrets; Jest setup generates an isolated test secret. Failures stop the relevant job, and Jest/coverage/Snyk reports are available as run artifacts. [The security review](docs/TASK19_SECURITY_REVIEW.md) records fixes and additional unresolved development-only advisories from the initial full scan.

See [the setup and mentor demonstration guide](docs/TASK19_CI.md) for secret configuration, failure handling, reports and screenshots.
