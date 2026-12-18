<p align="left">
  <img src="frontend/public/ticker-logo.png" alt="Ticker Logo" width="72" />
</p>

# Ticker

A full-stack **Personal Productivity & Time Tracker** built with the **MERN stack + TypeScript** and an optional **Capacitor Android** wrapper. Manage tasks, live and manual time sessions, calendars, dynamic categories, goals, notes, reminders, notifications, and analytics from a single dark-first workspace.

## Features

- **Dashboard**: Time-range overview (Today / Week / Month) with focus trends, category breakdown, mini calendar, quick-track bar, and tabbed tasks/goals/alerts.
- **Tasks**: Create, edit, filter, search, and sort tasks with **List**, **Kanban** (`Pending`, `In Progress`, `Paused`, `Completed`), and embedded **Calendar** views.
- **Calendar**: FullCalendar month/week/day schedule displaying scheduled tasks and pending reminders, with drag-and-drop and resize rescheduling.
- **Time Tracker**: Server-authoritative live timer persisted in MongoDB (one active timer at a time), 1-click **Quick Track** bar (live or past activity), and manual time logging.
- **Categories**: User-defined database categories with custom colors, icons, and Active/Inactive status (`Learning`, `Development`, and `Entertainment` are seeded automatically for new users).
- **Goals**: Daily and Weekly goals supporting manual **To-Do** check-off or **Task-linked** auto-completion, evaluated automatically against your configured timezone.
- **Notes**: Searchable notes with pinning, tags, accent colors, and optional category or task links.
- **Reminders & Notifications**: One-time or recurring (`Daily`, `Weekly`, `Monthly`) reminders processed every minute by `node-cron`, delivered to the in-app notification bell (polled every 30 seconds) with optional browser or native Android local alerts.
- **Activity History**: Filter completed sessions by date range, category, task, and type (`automatic` or `manual`). Manual entries can be edited or deleted.
- **Analytics & Reports**: Daily, Weekly, Monthly, and Custom date-range reports covering total hours, category mix, top tasks, planned vs. actual effort, and goal completion rate.
- **Settings & UX**: Timezone configuration, dark/light theme toggle, notification permissions, Command Palette (`Ctrl+K` / `Cmd+K`), collapsible sidebar (`Ctrl+B` / `Cmd+B`), and runtime server URL settings on Android.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 6, TypeScript, Tailwind CSS 3, Radix UI, TanStack Query 5, React Router 7, React Hook Form, Zod, Axios, Recharts, FullCalendar 6, Lucide React |
| **Backend** | Node.js, Express 4, TypeScript (`tsx` in dev), MongoDB Atlas & Mongoose 8, JWT, bcryptjs, cookie-parser, Zod, Luxon, node-cron, Helmet, CORS |
| **Android (Optional)** | Capacitor (`@capacitor/android`, `@capacitor/core`, `@capacitor/app`, `@capacitor/local-notifications`, `@capacitor/preferences`, `@capacitor/splash-screen`, `@capacitor/status-bar`) |
| **Testing** | Vitest, Supertest (backend) |

## Project Structure

```text
TimeTracker/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment loading & MongoDB connection
│   │   ├── controllers/     # Route handlers & Zod validation schemas
│   │   ├── jobs/            # node-cron reminder & goal scheduler
│   │   ├── middlewares/     # Auth (cookie/Bearer), validation, error handlers
│   │   ├── models/          # Mongoose schemas (User, Category, Task, TimeSession, Goal, Note, Reminder, Notification)
│   │   ├── routes/          # Express route modules mounted under /api
│   │   ├── services/        # Timer, category seeding, goal evaluation, analytics
│   │   ├── tests/           # Vitest + Supertest tests
│   │   ├── utils/           # Timezone helpers (Luxon) & AppError
│   │   ├── app.ts           # Express app setup
│   │   └── server.ts        # DB connect, scheduler start, HTTP server bootstrap
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── android/             # Capacitor Android native project
│   ├── public/              # App logos & favicons (ticker-logo.png, favicon.svg)
│   ├── src/
│   │   ├── api/             # Axios client & endpoint wrappers
│   │   ├── components/      # Layout, command palette, modals, timer, charts, UI primitives
│   │   ├── context/         # AuthContext, ThemeContext, TimerContext
│   │   ├── lib/             # Native Capacitor helpers & utilities
│   │   ├── pages/           # Application route pages
│   │   ├── types/           # Shared TypeScript interfaces
│   │   └── App.tsx          # Routing & providers
│   ├── .env.example
│   ├── capacitor.config.ts
│   ├── package.json
│   └── vite.config.ts
└── README.md
```

## Prerequisites

- **Node.js** v18+ (tested on v22) and **npm**
- **MongoDB Atlas** cluster (or a reachable MongoDB instance) connection string
- *(Optional, Android builds only)* **Android Studio** with Android SDK (`minSdkVersion 24`, `compileSdkVersion` / `targetSdkVersion 36`) and a JDK compatible with **Gradle 8.14.3**

## Environment Configuration

### Backend (`backend/.env`)

Create `backend/.env` from `backend/.env.example`:

- **Windows PowerShell:**
  ```powershell
  Copy-Item backend\.env.example backend\.env
  ```
- **macOS / Linux:**
  ```bash
  cp backend/.env.example backend/.env
  ```

Update the values in `backend/.env`:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `5000` | Port the Express API listens on. |
| `NODE_ENV` | `development` | Set to `production` when deployed behind HTTPS (`production` enables `secure` cookies). |
| `MONGODB_URI` | *(required)* | Valid MongoDB connection string. Placeholder values containing `<username>` are rejected on startup. |
| `JWT_SECRET` | *(dev fallback)* | Strong random secret used to sign JWT tokens. Always override in real deployments. |
| `JWT_EXPIRES_IN` | `7d` | Token expiration duration accepted by `jsonwebtoken`. |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin(s). Supports comma-separated values. `http://localhost`, `https://localhost`, and `capacitor://localhost` are also allowed automatically for Capacitor. |
| `SINGLE_USER_MODE` | `false` | When `true`, blocks new registrations once one account already exists in the database. |

> **MongoDB Atlas note:** Make sure your current IP address (or deployment IP) is allowed under **Network Access** in your Atlas project.

### Frontend (`frontend/.env`, optional)

Only needed if you want to override the defaults. Copy `frontend/.env.example` to `frontend/.env`:

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `/api` | API base URL for web builds. During `vite dev`, `/api` is proxied to `http://localhost:5000`. |
| `VITE_NATIVE_API_URL` | `http://10.0.2.2:5000/api` | Default API URL baked into Capacitor Android builds (can also be edited inside the app without rebuilding). |

## Setup & Run Locally

Open two terminals from the repository root.

### 1. Start the Backend

```powershell
cd backend
npm install
npm run dev
```

- API server listens on `http://localhost:5000`.
- Health check: `GET http://localhost:5000/api/health` → `{ "success": true, "status": "ok", "service": "ticker" }`.
- Background `node-cron` scheduler starts automatically and evaluates due reminders and active goals **every 1 minute**.

### 2. Start the Frontend

```powershell
cd frontend
npm install
npm run dev
```

- Web app opens on `http://localhost:5173`.
- Vite proxies `/api` requests to `http://localhost:5000`.

### Production Build (Web + API)

```powershell
# Build & run backend
cd backend
npm run build
npm start

# Build & preview frontend static bundle
cd frontend
npm run build
npm run preview
```

> If you serve the frontend and backend from different origins in production, set `VITE_API_URL` to your deployed API URL (ending in `/api`) and include your frontend origin in `CLIENT_URL` on the backend. When `NODE_ENV=production`, web auth cookies are marked `Secure`, so serve the API and frontend over HTTPS.

## Scripts

### Backend (`cd backend`)

| Command | Description |
| --- | --- |
| `npm run dev` | Start dev server with `tsx watch src/server.ts` |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled production server (`node dist/server.js`) |
| `npm run typecheck` | Type-check without emitting (`tsc --noEmit`) |
| `npm test` | Run Vitest suite (`health`, auth `401` guards, timezone utilities, Zod schemas — does not require a live database) |

### Frontend (`cd frontend`)

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server on port `5173` |
| `npm run build` | Type-check and build production bundle to `dist/` |
| `npm run preview` | Preview the built `dist/` bundle locally |
| `npm run typecheck` | Type-check without emitting (`tsc -b --noEmit`) |
| `npm run cap:sync` | Build frontend and sync web assets into `android/` |
| `npm run cap:open` | Open `frontend/android` in Android Studio |
| `npm run cap:run` | Build frontend and deploy/run directly on an Android emulator or device |

> Note: `frontend/package.json` defines a `lint` script (`eslint .`), but `eslint` is not currently installed in `devDependencies`.

## Usage Guide

### 1. Create an Account & Sign In

1. Visit `http://localhost:5173` (unauthenticated users are redirected to `/auth`).
2. Switch to **Create an account** and register with your name, email, and password (minimum 6 characters).
   - Your browser timezone is sent automatically on registration (backend defaults to `Asia/Kolkata` if omitted).
   - Default categories (**Learning**, **Development**, **Entertainment**) are seeded automatically when an account has no categories yet.
   - Web sessions use `HttpOnly`, `SameSite=Lax` cookies.
   - If `SINGLE_USER_MODE=true` in `backend/.env`, only the first user can register; subsequent registrations return `403`.

### 2. Navigate the Workspace

| Route | Page | What You Can Do |
| --- | --- | --- |
| `/` | **Dashboard** | Switch between Today, Week, and Month views; inspect focus trends, category breakdown, mini calendar, and quick-track bar. |
| `/tasks` | **Tasks** | Manage tasks in **List**, **Kanban**, or embedded **Calendar** views. Filter by search, category, status, priority, or date, and sort by date/priority/title/time spent. |
| `/calendar` | **Calendar** | View scheduled tasks and pending reminders in FullCalendar. Click/select a slot to create a task; drag or resize task events to reschedule. |
| `/time-tracker` | **Time Tracker** | Start a live task timer or log a past session via Quick Track, monitor the active focus card, add manual time, and review today's sessions. |
| `/categories` | **Categories** | Create, edit, and activate/deactivate categories with custom hex colors and icons. Categories with linked tasks cannot be deleted until those tasks are reassigned. |
| `/goals` | **Goals** | Create `Daily` or `Weekly` goals as standalone **To-Do** items or **Task-linked** goals (auto-achieved when the linked task completes). Active goals whose `endDate` has passed are marked `Missed`. |
| `/notes` | **Notes** | Create color-accented notes with up to 12 tags, pin important notes, filter by search/category/pinned status, and link notes to categories or tasks. |
| `/reminders` | **Reminders** | Schedule reminders with optional `Daily`, `Weekly`, or `Monthly` recurrence and an optional linked task. Due reminders generate in-app notifications automatically. |
| `/history` | **Activity History** | Filter completed time sessions by date range, category, task, and type (`automatic` / `manual`). Edit or delete manual entries. |
| `/analytics` | **Analytics** | Explore Daily, Weekly, Monthly, and Custom date-range productivity reports with category shares, top tasks, planned vs. actual time, and goal completion rate. |
| `/settings` | **Settings** | Update display name, timezone, dark/light theme, and notification preferences/permissions. On Android, configure and test the backend API URL. |

### 3. Time Tracking Behavior

- **Single active timer:** Only one automatic timer session can run at a time. Starting a timer on another task returns a conflict prompt (`409 ACTIVE_TIMER_CONFLICT`) unless switched explicitly (`forceSwitch: true`).
- **Server-authoritative persistence:** Active sessions are stored in MongoDB and remain accurate across page refreshes and restarts.
- **Automatic totals:** Stopping/pausing a timer or saving/editing/deleting a manual log recalculates the task's `actualTimeSpent`.
- **Manual entries:** Provide either a **Start & End time** on a date, or a **Duration in minutes** (up to `1440` min; start time defaults to `09:00` if omitted).
- **Session editing:** Only **manual** time sessions can be edited or deleted in Activity History; automatic timer sessions are immutable.

### 4. Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+K` / `Cmd+K` | Open or close the Command Palette (search tasks, navigate pages, start timers, toggle theme/sidebar) |
| `Ctrl+B` / `Cmd+B` | Collapse or expand the desktop sidebar |
| `Escape` | Close the Command Palette |

### 5. Notifications

- Enable **Browser Push Alerts** and click **Grant Browser Notification Permission** on `/settings` (or from `/reminders`) to receive desktop alerts when new unread notifications arrive.
- On the frontend, notifications poll every **30 seconds**, while the backend `node-cron` job checks due reminders and goals every **1 minute**.

## Android App Setup (Capacitor)

The `frontend/android` project packages the web app for Android (`Ticker`, application ID `com.krishvirani.productivityos`).

### Sync & Open

```powershell
cd frontend
npm install
npm run cap:sync
npm run cap:open
```

Or build and run directly on a connected device/emulator:

```powershell
cd frontend
npm run cap:run
```

### Connecting the Android App to Your Backend

Make sure the backend is running (default port `5000`), then configure the API URL either via `VITE_NATIVE_API_URL` before building or directly inside the app (**Auth** screen → *Configure Backend Server URL*, or **Settings** → *Android Server Connection*):

| Target | Example Backend API URL |
| --- | --- |
| Android Emulator | `http://10.0.2.2:5000/api` *(default)* |
| Physical Phone (same Wi-Fi) | `http://<YOUR_PC_LAN_IP>:5000/api` |
| Deployed Production API | `https://your-api.com/api` |

Use **Test Connection** to verify `/api/health` is reachable, then **Save URL**.

- **Auth on Android:** Requests include `X-Capacitor-Native: true`; the backend returns a JWT stored via `@capacitor/preferences` and sent as `Authorization: Bearer <token>`.
- **Cleartext HTTP:** Allowed in the Android project config (`usesCleartextTraffic="true"` and `cleartext: true`) for local development; prefer HTTPS in production.
- **Notifications on Android:** Uses local notifications (`@capacitor/local-notifications`) with the `POST_NOTIFICATIONS` permission when the app polls new unread alerts. `google-services.json` is not included, so background FCM remote push notifications are not configured.

## API Overview

All routes are mounted under `/api`. Every endpoint requires authentication (HttpOnly cookie or `Authorization: Bearer <token>`) **except** `/api/health`, `/api/auth/register`, `/api/auth/login`, and `/api/auth/logout`.

| Prefix | Key Endpoints |
| --- | --- |
| `/api/health` | `GET /` |
| `/api/auth` | `POST /register`, `POST /login`, `POST /logout`, `GET /me`, `PUT /settings` |
| `/api/categories` | `GET /`, `POST /`, `PUT /:id`, `DELETE /:id` |
| `/api/tasks` | `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `POST /:id/start`, `POST /:id/pause`, `POST /:id/resume`, `POST /:id/stop`, `POST /:id/manual-time`, `GET /:id/sessions` |
| `/api/sessions` | `GET /active`, `GET /`, `PUT /:sessionId`, `DELETE /:sessionId` |
| `/api/goals` | `GET /`, `POST /`, `PUT /:id`, `DELETE /:id` |
| `/api/reminders` | `GET /`, `POST /`, `PUT /:id`, `DELETE /:id` |
| `/api/notifications` | `GET /`, `PATCH /read-all`, `PATCH /:id/read` |
| `/api/notes` | `GET /`, `POST /`, `PUT /:id`, `DELETE /:id` |
| `/api/calendar` | `GET /events` |
| `/api/dashboard` | `GET /summary`, `GET /daily`, `GET /weekly`, `GET /category-stats` |
| `/api/analytics` | `GET /daily`, `GET /weekly`, `GET /monthly`, `GET /custom` |

## Troubleshooting

- **`MONGODB_URI is not configured` on startup:** Copy `backend/.env.example` to `backend/.env`, replace `<username>`, `<password>`, and `<cluster>` with your real connection string, and allow your IP under MongoDB Atlas **Network Access**.
- **Web auth cookie does not stick after deploying:** `NODE_ENV=production` marks the auth cookie `Secure`. Serve both frontend and backend over HTTPS and verify `CLIENT_URL` matches your frontend origin.
- **Physical Android device cannot reach the API:** Use your computer's local Wi-Fi IP instead of `localhost` or `10.0.2.2`, ensure the backend is running on port `5000`, and allow inbound TCP traffic on port `5000` in your firewall.
- **Port `5000` or `5173` already in use:** Change `PORT` in `backend/.env` (and update `server.proxy['/api'].target` in `frontend/vite.config.ts` to match if running Vite dev server), or pass a different port to Vite.
