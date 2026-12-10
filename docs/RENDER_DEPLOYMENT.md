# Deploy the PulseWorks backend on Render

Frontend: https://pulsework-ai-pied.vercel.app
Repository: https://github.com/ishaq-9e1/pulsework-ai

The repository is prepared for Render. Publishing still requires access to your Render account, an Atlas database connection and runtime credentials. A local `127.0.0.1` MongoDB address points at the Render container when deployed and cannot reach MongoDB on your Mac.

## 1. Configure MongoDB Atlas

Use the existing Atlas cluster or create one. Under Database Access, create/use an application database user with `readWrite` access to `pulseworksDB`. Under Network Access, allow your Render service's outbound IP ranges (shown under the service's Connect/Outbound details). Use the MongoDB driver connection string from Atlas, including the application database name:

```text
mongodb+srv://<database-user>:<URL-encoded-password>@<cluster-host>/pulseworksDB?retryWrites=true&w=majority
```

Store this as `MONGODB_URI` in Render. Atlas SRV connections use TLS by default; do not disable TLS or certificate validation. The existing application chooses `pulseworksDB` explicitly. Local Compass documents do not automatically migrate to Atlas; new production registrations and records are stored in Atlas. Create a new production Employee through registration, or migrate accounts deliberately if needed.

## 2. Deploy using the prepared Blueprint

1. Sign in at https://dashboard.render.com.
2. Choose **New → Blueprint**, connect GitHub and select `ishaq-9e1/pulsework-ai`, branch `main`.
3. Render reads the repository-root `render.yaml`. It defines a **Node web service**, Free plan, Singapore region, root directory `backend`, build `npm ci --omit=dev`, start `npm start`, and health path `/api/health`.
4. Fill the prompted `MONGODB_URI`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `GEMINI_API_KEY` and `GEMINI_MODEL` values. Use the same valid Cloudinary and Gemini account values as local development. The Blueprint generates a separate production JWT secret.
5. Create/apply the Blueprint and watch the service logs. Once Live, copy its actual HTTPS URL. The name may receive a suffix; use the URL Render displays.

If GitHub permission is requested, grant access to this repository. If Render requests billing or a paid upgrade, review it before accepting; the configuration requests a Free service.

### Manual Web Service settings

If using **New → Web Service** instead of a Blueprint:

| Setting | Value |
| --- | --- |
| Repository | `ishaq-9e1/pulsework-ai` |
| Branch | `main` |
| Language/runtime | Node |
| Root directory | `backend` |
| Build command | `npm ci --omit=dev` |
| Start command | `npm start` |
| Health check | `/api/health` |
| Instance plan | Free |

Set these non-secret environment variables:

```text
NODE_VERSION=24
NODE_ENV=production
TRUST_PROXY=1
CLIENT_ORIGIN=https://pulsework-ai-pied.vercel.app
EMPLOYEE_STORAGE=mongo
LOG_LEVEL=info
```

Set `JWT_SECRET` to a new randomly generated secret of at least 32 bytes, plus the Atlas, Cloudinary and Gemini variables listed above. Add them to Render's environment settings, never GitHub. Render supplies `PORT`; the application listens on it. Docker is optional because the service uses Render's Node runtime.

## 3. Connect the existing Vercel frontend

In the Vercel project's **Settings → Environment Variables**, set the production variable:

```text
VITE_API_URL=https://YOUR-ACTUAL-RENDER-SERVICE.onrender.com/api
```

Use the actual service URL copied from Render. Save and **redeploy** the Vercel frontend because Vite embeds this value during its build. Keep the Vercel Root Directory set to `frontend`, build `npm run build`, output `dist`. Only public configuration belongs in `VITE_*`; Cloudinary secrets, Gemini keys, JWT secrets and MongoDB credentials stay in Render.

The frontend sends credentials with Axios and uses the same backend origin for Socket.IO. An HTTPS backend URL produces secure WebSocket connections. The `frontend/vercel.json` SPA fallback supports refreshing `/login`, `/tasks` and other React routes.

## 4. Verify the deployed application

- Open `https://YOUR-ACTUAL-RENDER-SERVICE.onrender.com/api/health`. Expect HTTP 200 with `database: "connected"`. A disconnected database reports HTTP 503.
- Register a production account and sign in from the Vercel site. In browser developer tools, verify the session cookie has **HttpOnly**, **Secure** and **SameSite=None**. Use HTTPS URLs throughout.
- In Postman, use the Render HTTPS URL plus `/api` as `baseUrl`. Run the existing Authentication and Security collections to check login/logout, missing/expired JWTs, 401 and 403.
- The first Admin must be promoted using authorized database access or the existing promote-admin script in an environment connected to Atlas. Local Admin accounts do not appear in a new Atlas database automatically. Never expose a public role-promotion endpoint.
- With the proper roles, create/edit/delete a test user and task, upload/replace/delete a profile image, and verify the production documents in Atlas and assets in Cloudinary.
- Open separate browser profiles for Admin/Manager/Employee and check task/notification updates arrive without reloading. Browser Network should show a `/socket.io` WebSocket connection with status 101.
- Send a request with `Origin: https://unapproved.example` and verify rejection; send the exact Vercel origin and verify the matching `Access-Control-Allow-Origin` plus credentials header.

Vercel and Render default domains are different sites. Browsers that block third-party cookies can block this cross-site session even with correct attributes; for that case use frontend and API custom domains under the same parent site. Do not put JWTs in local storage to bypass cookie protection. Free Render services can also sleep when idle, so the first request may take longer; Render's live status and service logs distinguish cold starts from application failures.

## Prepared and verified locally

- Production frontend origin is validated as an exact HTTPS origin, shared by Express CORS and Socket.IO.
- Secure HttpOnly `SameSite=None` cookies in production; local cookies retain `SameSite=Lax` and work over local HTTP.
- One reverse-proxy hop is trusted on Render automatically through its built-in `RENDER=true` flag, or elsewhere when `TRUST_PROXY=1`; production application requests require HTTPS, while internal health probes remain available.
- Targeted deployment tests cover cookie flags, origin rejection, preflight, proxy/HTTPS handling, readiness and Socket.IO authentication/origin restrictions.
- 66 Jest cases and 52 backend regression cases pass after preparation. Actual Render URLs, Atlas connection and deployed end-to-end results must be verified after publishing.

References: [Render Express deployment](https://render.com/docs/deploy-node-express-app), [Render Atlas connections](https://render.com/docs/connect-to-mongodb-atlas), [Render Blueprints](https://render.com/docs/blueprint-spec), [Render WebSockets](https://render.com/docs/websocket), [Vercel SPA rewrites](https://vercel.com/docs/project-configuration/vercel-json#rewrites).
