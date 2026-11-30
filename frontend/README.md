# Incidex – Frontend

Plain HTML, CSS, and JavaScript (no framework, no build step). Talks to the Express API described in [`../API.md`](../API.md).

## Run it

Set up the database first (see the root README / `API.md`). Then:

```bash
npm start                      # backend + frontend on http://localhost:3000
```

Open **http://localhost:3000** and sign in with a demo account, e.g. `admin@incidex.test` / `Incidex123!`
(other accounts are listed in `database/README.md`).

The Express app (`backend/app.js`) serves this folder as static files and handles `/api/...` itself, so the pages and the API share one origin and the session cookie works without CORS.

Optional: `node frontend/dev-server.js` serves the frontend on http://localhost:5173 and forwards `/api/...` to the backend. It uses only Node built-ins. Set `API_TARGET` or `FRONTEND_PORT` to change the defaults.

## Pages

| File | Screen |
|---|---|
| `index.html` | Login / register |
| `dashboard.html` | Stat cards, severity & status charts, 14-day trend, recent incidents |
| `incidents.html` | Incident list: search, filter (severity/status/category), sort, pagination, delete, CSV export |
| `incident-new.html` | Report a new incident (analysts/admins can assign it) |
| `incident.html?id=N` | Incident detail: edit, change status, assign, delete, investigation notes, activity history |

## Scripts

| File | Purpose |
|---|---|
| `js/api.js` | The only place that calls `fetch`. One function per API route, plus the category/severity/status values |
| `js/common.js` | Session check + redirect, sidebar, badges, date formatting, toasts, confirm dialog, dark/light theme |
| `js/incident-form.js` | Validation and helpers shared by the create and edit forms |
| `js/login.js`, `js/dashboard.js`, `js/incidents.js`, `js/incident-new.js`, `js/incident.js` | One script per page |

## Notes

- Role-based buttons (Delete, Assign) are only hidden in the UI. The backend still enforces every permission.
- All user-entered text is escaped before it is rendered (`escapeHtml` in `common.js`).
- Dashboard bars and stat cards link to the matching filtered incident list. Filters are kept in the URL, so filtered views can be bookmarked.
- Responsive down to phone width. The sidebar turns into a top icon bar.
