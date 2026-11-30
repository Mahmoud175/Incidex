# Incidex

Incidex is a web application for reporting, managing, and tracking cybersecurity incidents from one central dashboard. Reporters log incidents, analysts investigate and resolve them, and admins oversee everything, with a full audit trail of every change.

**Stack:** Node.js · Express 5 · PostgreSQL · express-session · bcryptjs · plain HTML/CSS/JavaScript (no framework, no build step)

---

## Contents

1. [Features](#features)
2. [Quick start](#quick-start)
3. [Demo accounts](#demo-accounts)
4. [How it fits together](#how-it-fits-together)
5. [Project structure](#project-structure)
6. [Roles and permissions](#roles-and-permissions)
7. [Frontend](#frontend)
8. [Backend API](#backend-api)
9. [Database](#database)
10. [Security](#security)
11. [Testing](#testing)
12. [Troubleshooting](#troubleshooting)

---

## Features

- **Login and registration** with server-side sessions (new accounts are reporters)
- **Dashboard** with stat cards, incidents by severity and by status, a 14-day trend chart, and recent incidents. Every card and bar links to the matching filtered list
- **Incident list** with search, filters (severity, status, category), sorting, pagination, and CSV export. Filters are kept in the URL, so views can be bookmarked
- **Report an incident** with client-side and server-side validation. Analysts and admins can assign it on creation
- **Incident detail** to edit fields, change status, assign an analyst, add investigation notes, and see a full activity timeline
- **Role-based access control** enforced by the backend (reporter, analyst, admin)
- **Light and dark theme**, responsive down to phone width

---

## Quick start

### Prerequisites

- Node.js 18+ and npm
- A PostgreSQL database (a free [Neon](https://neon.tech) project or a local PostgreSQL)

### 1. Get a database

**Option A: Neon (about 5 minutes)**
1. Create a free account at [neon.tech](https://neon.tech) and a project called `incidex`.
2. On the project dashboard click **Connect** and copy the connection string.

**Option B: local PostgreSQL**
Create a database named `incidex`. Your connection string will look like
`postgresql://postgres:yourpassword@localhost:5432/incidex`

### 2. Configure and run

```bash
cp .env.example .env          # Windows: copy .env.example .env
```

Fill in `.env`:

```env
PORT=3000
DATABASE_URL=postgresql://...        # from step 1
SESSION_SECRET=...                   # any long random string
```

Generate a session secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Then:

```bash
npm install
npm run db:setup     # creates the tables and loads demo data
npm run db:test      # optional: 13 checks that the database layer works
npm start            # backend + frontend on http://localhost:3000
```

Open **http://localhost:3000** and sign in with one of the [demo accounts](#demo-accounts).

You should see `Done: 6 users, 11 incidents ...` after `db:setup` and `All 13 checks passed.` after `db:test`.

> `.env` is in `.gitignore`, so passwords never go to GitHub. Share the connection string with the team privately, not in the repo.

### npm scripts

| Command | What it does |
|---|---|
| `npm start` | Starts the app (API + frontend) on `PORT` (default 3000) |
| `npm run dev` | Same, but restarts automatically when files change |
| `npm run db:setup` | Rebuilds the tables from `database/schema.sql` and loads demo data. **Wipes existing data** |
| `npm run db:test` | Runs 13 checks against the database layer |
| `node frontend/dev-server.js` | Optional: serves the frontend on port 5173 and forwards `/api` to the backend |

---

## Demo accounts

All demo accounts use the password **`Incidex123!`** (test data only).

| Email | Role |
|---|---|
| admin@incidex.test | admin |
| sarah@incidex.test, daniel@incidex.test | analyst |
| emily@incidex.test, marcus@incidex.test, priya@incidex.test | reporter |

---

## How it fits together

One Express server serves both the web pages and the API, so the whole app runs on a single origin.

```
Browser ── http://localhost:3000 ──▶ Express (backend/app.js)
                                       │
                 ┌─────────────────────┴─────────────────────┐
                 │ /api/*                                    │ everything else
                 ▼                                           ▼
     API routes + auth/role middleware          express.static(frontend/)
     (backend/routes, controllers)              index.html, dashboard.html, css/, js/ ...
                 │
                 ▼ parameterized SQL (db/*.js)
            PostgreSQL
```

- **Request flow:** a page's script calls `js/api.js` → `fetch("/api/...")` → Express route → middleware (login and permission checks) → controller → `db/` function → PostgreSQL → JSON response → the page renders it.
- **Sessions:** on login the server sets an `HttpOnly`, `SameSite=Lax` cookie named `incidex.sid` (24-hour lifetime). The browser sends it automatically with every `/api` call. Pages and API share one origin, so no CORS setup is needed and no tokens are kept in `localStorage`.
- **Route order matters:** `/api` routes are registered before the static files, so an API path can never be shadowed by a file. Unknown paths still return a JSON `404`. `frontend/dev-server.js` is never served.

---

## Project structure

```
Incidex/
├── backend/
│   ├── server.js                 # starts the server
│   ├── app.js                    # Express app: sessions, /api routes, serves frontend/, error handling
│   ├── routes/                   # auth, incidents, dashboard, users
│   ├── controllers/              # request validation + responses
│   └── middleware/               # requireAuth, requireRole, requireIncidentAccess, requireDeletePermission
├── db/
│   ├── index.js                  # connection pool + query() / withTransaction()
│   ├── users.js                  # users + login check (bcrypt)
│   └── incidents.js              # incidents, filters, comments, history, dashboard stats
├── database/
│   ├── schema.sql                # tables, constraints, indexes (re-running resets the DB)
│   └── erd.png / erd.dot         # ER diagram
├── frontend/
│   ├── index.html                # login / register
│   ├── dashboard.html
│   ├── incidents.html
│   ├── incident-new.html
│   ├── incident.html             # incident.html?id=N
│   ├── css/styles.css
│   ├── js/                       # api.js, common.js, incident-form.js + one script per page
│   └── dev-server.js             # optional standalone dev server (port 5173)
├── scripts/
│   ├── setupDb.js                # npm run db:setup
│   └── testDb.js                 # npm run db:test
├── API.md                        # full API reference
├── .env.example
└── package.json
```

---

## Roles and permissions

Everyone who registers is a **reporter**. There is no API endpoint for changing roles yet. Analysts and admins come from the demo data, or are promoted with `updateUserRole()` in `db/users.js`.

| Permission | Reporter | Analyst | Admin |
|---|---|---|---|
| Create incidents | ✅ | ✅ | ✅ |
| View incidents | Own only | All | All |
| Update incidents and change status | Own only | All | All |
| Assign incidents | ❌ | ✅ | ✅ |
| Delete incidents | Own only | ❌ | All |
| View and add comments | Own only | All | All |
| View incident history | Own only | All | All |
| Dashboard statistics | Own only | All | All |

The frontend hides buttons a user can't use, but that is only for convenience. **Every rule is enforced by the backend**, so calling the API directly gets the same result. A reporter who asks for someone else's incident gets `404` (not `403`), so they can't even confirm the ID exists.

---

## Frontend

Plain HTML, CSS, and JavaScript in `frontend/`, served by Express.

### Pages

| File | Screen |
|---|---|
| `index.html` | Login / register |
| `dashboard.html` | Stat cards, severity and status charts, 14-day trend, recent incidents |
| `incidents.html` | Incident list: search, filter (severity/status/category), sort, pagination, delete, CSV export |
| `incident-new.html` | Report a new incident (analysts/admins can assign it) |
| `incident.html?id=N` | Incident detail: edit, change status, assign, delete, investigation notes, activity history |

### Scripts

| File | Purpose |
|---|---|
| `js/api.js` | The only place that calls `fetch`. One function per API route, plus the category/severity/status values |
| `js/common.js` | Session check and redirect, sidebar, badges, date formatting, toasts, confirm dialog, dark/light theme |
| `js/incident-form.js` | Validation and helpers shared by the create and edit forms |
| `js/login.js`, `js/dashboard.js`, `js/incidents.js`, `js/incident-new.js`, `js/incident.js` | One script per page |

### Notes

- Every protected page calls `GET /api/auth/me` first. A `401` redirects to the login page.
- The frontend only uses relative URLs (`/api/...`), so it works the same behind Express or behind the optional `dev-server.js` proxy.
- All user-entered text is escaped before it is rendered (`escapeHtml` in `common.js`).
- CSV export escapes cells that start with `=`, `+`, `-`, or `@`, so spreadsheet apps can't run them as formulas.

---

## Backend API

Base URL: `http://localhost:3000/api`. All requests and responses are JSON. Errors look like `{ "message": "Incident not found" }`.

**The full reference, with request/response examples for every endpoint, is in [`API.md`](API.md).**

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | No | Health check |
| POST | `/api/auth/register` | No | Create an account (always a reporter) |
| POST | `/api/auth/login` | No | Log in, starts a session |
| POST | `/api/auth/logout` | Yes | Log out |
| GET | `/api/auth/me` | Yes | Current user |
| GET | `/api/incidents` | Yes | List with `search, status, severity, category, sort, limit, offset` |
| POST | `/api/incidents` | Yes | Create (always starts as `open`) |
| GET | `/api/incidents/:id` | Yes | One incident |
| PATCH / PUT | `/api/incidents/:id` | Yes | Update fields, status, or assignment |
| DELETE | `/api/incidents/:id` | Yes | Delete (admin, or the reporter who created it) |
| GET / POST | `/api/incidents/:id/comments` | Yes | Investigation notes |
| GET | `/api/incidents/:id/history` | Yes | Change timeline |
| GET | `/api/dashboard/stats` | Yes | Everything the dashboard needs in one call |
| GET | `/api/users/analysts` | Analyst/Admin | Users who can be assigned incidents |

**Allowed values**
- category: `phishing`, `malware`, `unauthorized_access`, `data_leak`, `dos`, `other`
- severity: `low`, `medium`, `high`, `critical`
- status: `open` → `investigating` → `contained` → `resolved` → `closed`
- sort: `newest` (default), `oldest`, `severity`, `updated`; `limit` 1–100

**Status codes:** `200` OK · `201` created · `400` invalid input · `401` not logged in / wrong credentials · `403` not allowed · `404` not found or not accessible · `409` duplicate email · `413` body too large · `500` server error

---

## Database

PostgreSQL. The backend talks to it only through the functions in `db/`, so nobody else on the team has to write SQL.

![ER diagram](database/erd.png)

Regenerate the diagram with `dot -Tpng database/erd.dot -o database/erd.png`.

### Tables

- **users**: `id, name, email (unique), password_hash, role (reporter | analyst | admin), created_at`
- **incidents**: `id, title, description, category, severity, status, affected_asset, reported_by → users, assigned_to → users (optional), created_at, updated_at, resolved_at`
- **incident_comments**: `id, incident_id → incidents, user_id → users, comment, created_at`
- **incident_history**: `id, incident_id → incidents, changed_by → users, field_changed, old_value, new_value, changed_at`. One row per field that changed, which gives a full timeline

Deleting an incident also deletes its comments and history (`ON DELETE CASCADE`). A user who reported incidents can't be deleted (`ON DELETE RESTRICT`), so history never loses who reported what.

### Data-access functions

**db/incidents.js**

| Function | Returns |
|---|---|
| `createIncident(fields, reportedByUserId)` | New incident (status starts as `open`, history row added) |
| `getIncidents({ status, severity, category, assignedTo, reportedBy, search, from, to, sort, limit, offset })` | `{ incidents, total, limit, offset }` |
| `getIncidentById(id)` | Incident with `reported_by_name` / `assigned_to_name`, or `null` |
| `updateIncident(id, changes, changedByUserId)` | Updated incident or `null`. Logs each changed field and sets/clears `resolved_at` automatically |
| `deleteIncident(id)` | `true` / `false` |
| `addComment(incidentId, userId, text)` / `getComments(incidentId)` / `deleteComment(id)` | Comment rows (with `user_name`) |
| `getHistory(incidentId)` | Timeline rows (with `changed_by_name`) |
| `getDashboardStats(reportedBy?)` | `total, open_total, open_critical, unassigned, avg_hours_to_resolve, byStatus, bySeverity, byCategory, last14Days, recent` |

**db/users.js**

| Function | Returns |
|---|---|
| `createUser({ name, email, password, role })` | User without the hash (throws if the email is taken) |
| `verifyLogin(email, password)` | User or `null` |
| `getUserById(id)` / `getUserByEmail(email)` | User or `null` |
| `listUsers(role?)` | Users, e.g. `listUsers("analyst")` |
| `updateUserRole(id, role)` / `deleteUser(id)` | Updated user / `true` or `false` |

Invalid category, severity, or status values throw `Error("Invalid ...")`, so routes can answer with a `400`.

---

## Security

**Authentication and sessions**
- Passwords are stored as bcrypt hashes. `password_hash` is never returned by any function or endpoint.
- Login regenerates the session ID to prevent session fixation.
- The session cookie is `HttpOnly` and `SameSite=Lax`, so page scripts can't read it.

**Authorization**
- Every `/api` route except register, login, and health requires a session (`requireAuth`).
- Role and ownership checks run in middleware (`requireRole`, `requireIncidentAccess`, `requireDeletePermission`), never only in the UI.

**Input handling**
- All input is validated on the server (lengths, allowed values, IDs), in addition to the browser checks.
- Every query uses `$1, $2, ...` parameters, never string concatenation, so input can't become SQL injection (covered by `db:test`).
- Sorting only accepts the 4 known options, so `ORDER BY` can't be injected either.
- The frontend escapes all user text before rendering it (prevents XSS).

**Data integrity**
- Updates run in a transaction with a row lock, so two analysts editing the same incident at once won't lose a change or its history.

**Before a production deployment** you would still need HTTPS with `secure` cookies, a persistent session store (sessions are in memory and are lost on restart), CSRF protection, and rate limiting on login.

---

## Testing

- `npm run db:test` runs 13 checks on the database layer: login (right and wrong password), duplicate emails, create and validation, filtering, search text treated as data (no SQL injection), history on assign and status change, `resolved_at` handling, comments, dashboard stats, and cascading deletes.
- The API has been tested for registration, login/logout, sessions, duplicate emails, incident create/read/update/delete, search and filters, validation, assignment, resolution, comments, history, dashboard stats, role-based access, and cross-user access prevention.
- End to end: the frontend has been tested against the real backend and database. That covers login, dashboard, filtered lists, the detail page, creating and updating incidents, and direct API calls as a reporter (blocked as expected).

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `SESSION_SECRET is missing from .env` | Add `SESSION_SECRET=...` to `.env` (see [Quick start](#2-configure-and-run)) |
| `connect ECONNREFUSED` / database errors | Check `DATABASE_URL` in `.env` and that the database is running |
| "Can't reach the server. Is the backend running?" | Start it with `npm start` and open http://localhost:3000 (not the HTML file directly) |
| Logged out after restarting the server | Expected: sessions are kept in memory. Log in again |
| Port 3000 already in use | Set a different `PORT` in `.env` |
| Demo data looks wrong or messy | `npm run db:setup` resets everything (this deletes all data) |
