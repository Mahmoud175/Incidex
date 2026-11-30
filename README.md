# Incidex

Incidex is a website for tracking security problems (we call them **incidents**).

- **Reporters** report a problem, like a phishing email or a lost laptop.
- **Analysts** look into the problem and fix it.
- **Admins** can see and do everything.

Every change is saved, so you can always see who did what and when.

**Built with:** Node.js, Express, PostgreSQL, and plain HTML, CSS, and JavaScript.

---

## What you can do

- **Log in or sign up.** New accounts start as reporters.
- **Dashboard:** see how many incidents there are, how serious they are, and which ones are new. Click any number or bar to see the matching incidents.
- **Incident list:** search, filter, sort, and download the list as a CSV file.
- **Report an incident:** fill in a short form.
- **Incident page:** edit it, change its status, assign it to an analyst, add notes, and see its full history.
- **Dark mode**, and it works on phones too.

---

## How to run it

### What you need

- **Node.js** (version 18 or newer)
- **A PostgreSQL database.** You can get a free one at [neon.tech](https://neon.tech), or install PostgreSQL on your computer.

### Step 1: Get a database

**Easy way (Neon):**
1. Make a free account at [neon.tech](https://neon.tech).
2. Create a project called `incidex`.
3. Click **Connect** and copy the connection string (it starts with `postgresql://`).

**On your own computer:** create a database called `incidex`. Your connection string looks like this:
`postgresql://postgres:yourpassword@localhost:5432/incidex`

### Step 2: Make your settings file

Copy the example settings file:

```bash
cp .env.example .env          # On Windows: copy .env.example .env
```

Open `.env` and fill it in:

```env
PORT=3000
DATABASE_URL=postgresql://...     # paste your connection string here
SESSION_SECRET=...                # any long random text
```

To make a random secret, run:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> **Never upload `.env` to GitHub.** It has your database password. Git already ignores it.

### Step 3: Install and start

```bash
npm install          # download the packages
npm run db:setup     # create the tables and add sample data
npm start            # start the website
```

Now open **http://localhost:3000** in your browser and log in.

### Useful commands

| Command | What it does |
|---|---|
| `npm start` | Starts the website |
| `npm run dev` | Starts the website and restarts it when you save a file |
| `npm run db:setup` | Resets the database and adds sample data. **This deletes all your data.** |
| `npm run db:test` | Runs 13 quick checks to make sure the database works |

---

## Test accounts

Every test account uses the password **`Incidex123!`**

| Email | Role |
|---|---|
| admin@incidex.test | Admin |
| sarah@incidex.test, daniel@incidex.test | Analyst |
| emily@incidex.test, marcus@incidex.test, priya@incidex.test | Reporter |

---

## How it works

One server does everything. It shows the web pages **and** answers data requests.

```
Your browser  →  Express server (port 3000)
                     ├── /api/...    → checks who you are → reads/writes the database
                     └── everything else → sends the web pages (frontend folder)
```

1. You open a page, for example the dashboard.
2. The page asks the server for data, for example `GET /api/dashboard/stats`.
3. The server checks that you're logged in and allowed to see it.
4. The server gets the data from the database and sends it back.
5. The page shows it.

**Logging in:** when you log in, the server gives your browser a cookie. The browser sends it with every request, so the server knows who you are. JavaScript can't read this cookie, which makes it harder to steal.

---

## Folders

| Folder / file | What's inside |
|---|---|
| `backend/` | The server: routes, permission checks, and request handling |
| `db/` | All the code that talks to the database |
| `database/` | The table design (`schema.sql`) and a diagram (`erd.png`) |
| `frontend/` | The web pages, styles, and page scripts |
| `scripts/` | The `db:setup` and `db:test` scripts |
| `API.md` | Full list of every API request, with examples |
| `.env.example` | Example settings file |

### Web pages

| Page | What it shows |
|---|---|
| `index.html` | Log in / sign up |
| `dashboard.html` | Numbers, charts, and recent incidents |
| `incidents.html` | The list of incidents |
| `incident-new.html` | Form to report a new incident |
| `incident.html?id=5` | One incident: details, notes, and history |

---

## Who can do what

| Action | Reporter | Analyst | Admin |
|---|---|---|---|
| Report an incident | ✅ | ✅ | ✅ |
| See incidents | Only their own | All | All |
| Edit an incident / change its status | Only their own | All | All |
| Assign an incident to someone | ❌ | ✅ | ✅ |
| Delete an incident | Only their own | ❌ | All |
| Add notes, see history, see dashboard | Only their own | All | All |

**Important:** these rules are checked by the **server**, not just the web page. Even if someone skips the website and sends requests directly, the server still blocks them.

There's no button to change someone's role yet. New users are always reporters.

---

## API (data requests)

All data requests start with `/api`. Here are the main ones. See **[API.md](API.md)** for the full details.

| Request | What it does |
|---|---|
| `POST /api/auth/register` | Sign up |
| `POST /api/auth/login` | Log in |
| `POST /api/auth/logout` | Log out |
| `GET /api/auth/me` | Who am I? |
| `GET /api/incidents` | List incidents (with search and filters) |
| `POST /api/incidents` | Report a new incident |
| `GET /api/incidents/5` | Get one incident |
| `PATCH /api/incidents/5` | Change an incident |
| `DELETE /api/incidents/5` | Delete an incident |
| `GET` / `POST /api/incidents/5/comments` | Read or add notes |
| `GET /api/incidents/5/history` | See the change history |
| `GET /api/dashboard/stats` | Numbers for the dashboard |
| `GET /api/users/analysts` | People you can assign incidents to |

**Allowed values**
- **Category:** phishing, malware, unauthorized_access, data_leak, dos, other
- **Severity:** low, medium, high, critical
- **Status:** open → investigating → contained → resolved → closed

---

## Database

There are 4 tables:

| Table | What it stores |
|---|---|
| `users` | Name, email, role, and a scrambled (hashed) password |
| `incidents` | Each incident: title, description, category, severity, status, who reported it, who it's assigned to |
| `incident_comments` | Notes people add to an incident |
| `incident_history` | Every change to an incident: what changed, from what, to what, and who changed it |

![Database diagram](database/erd.png)

- When you delete an incident, its notes and history are deleted too.
- The rest of the code never writes SQL directly. It uses the functions in `db/incidents.js` and `db/users.js`.

---

## Security

- **Passwords** are hashed with bcrypt. The real password is never stored.
- **Login cookie:** JavaScript can't read it, and it's only sent to this website.
- **Permissions** are checked by the server on every request.
- **SQL injection** is blocked. All database queries use safe parameters.
- **XSS** is blocked. Text that users type is cleaned before it's shown on a page.
- **Wrong IDs:** if you ask for someone else's incident, you get "not found". You can't even tell that it exists.

**Before putting this online for real**, you would also need HTTPS, sessions that survive a restart, CSRF protection, and a limit on login attempts.

---

## Testing

- `npm run db:test` runs 13 checks, including login, filters, history, and a SQL injection test.
- The whole website was also tested from start to finish with the real server and database.

---

## Problems and fixes

| Problem | Fix |
|---|---|
| `SESSION_SECRET is missing from .env` | Add `SESSION_SECRET=...` to your `.env` file |
| `connect ECONNREFUSED` | Your database isn't reachable. Check `DATABASE_URL` in `.env` |
| "Can't reach the server" | Run `npm start`, then open http://localhost:3000 (don't open the HTML file directly) |
| You got logged out after restarting | That's normal. Just log in again |
| Port 3000 is busy | Change `PORT` in `.env` to another number, like 3001 |
| The sample data is messed up | Run `npm run db:setup` to reset it (this deletes everything) |
