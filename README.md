# PulseWorks AI

React/Vite frontend using shadcn/ui and Tailwind CSS, with the existing Express/Mongoose backend.

## Development

Use Node 20.19+ on the 20.x line, 22.13+ on the 22.x line, or a newer supported release.

Frontend, from the project root:

```bash
npm ci
npm run dev
```

Backend, in a separate terminal, after setting its local environment:

```bash
cd backend
npm ci
npm run dev
```

## Current scope

The Employees page now connects to Express using the shared config/api.js Axios instance and /api/employees. The default backend address is http://localhost:3000/api. Employee writes are followed by a fresh GET; records use MongoDB _id values.

Frontend tasks still persist in this browser. Login and registration remain UI previews, not real authentication. The Team page retains a clearly labeled JSONPlaceholder directory for the earlier mock API exercise.

The backend provides Employee, User and Task CRUD under /api, with the original unprefixed routes retained. It requires a configured backend/.env and defaults to MongoDB employee storage. EMPLOYEE_STORAGE=memory retains the earlier in-memory exercise. Database credentials must never be included in frontend code or committed.

## UI

Reusable components are adapted from the official shadcn/ui New York v4 registry and styled with Tailwind CSS v4. JavaScript, existing component filenames and the original pages/src/backend structure are retained. The original glass login and mountain background are preserved.

shadcn/ui source: https://ui.shadcn.com/r/styles/new-york-v4/button.json

The accompanying LICENSE-SHADCN.txt retains the required MIT attribution.

## Checks

```bash
npm test
npm run test:components
npm run lint
npm run build
```

Backend tests: run npm test from backend/. Browser tests: install Chromium with npx playwright install chromium, then run npm run test:ui from the root.

Preserve the existing .git directory when copying these files into your repository. Dependencies, builds, credentials, generated test output and setup guides are not included in the ZIP.
