# Incidex – Backend API Documentation

## 1. Overview

Incidex is a Security Incident Management System that allows users
to report, track, investigate, and manage security incidents.

The backend provides a REST API for authentication, incident
management, search, filtering, comments, incident history,
dashboard statistics, and role-based access control.

### Technology Stack

- Node.js
- Express.js
- PostgreSQL
- express-session
- bcryptjs
- dotenv

### Base URL

http://localhost:3000/api

All API requests and responses use JSON.

## 2. Installation and Setup

### Prerequisites

- Node.js and npm
- PostgreSQL
- Git

### Install Dependencies

From the root directory:

```bash
npm install
```

### Environment Configuration

Create a `.env` file using `.env.example`:

```bash
cp .env.example .env
```

Configure the following environment variables:

```env
PORT=3000
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/incidex
SESSION_SECRET=YOUR_SESSION_SECRET
```

Generate a session secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Create a PostgreSQL database named `incidex` before running
the database setup.

### Initialize the Database

```bash
npm run db:setup
```

### Run Database Tests

```bash
npm run db:test
```

### Start the Backend

```bash
npm start
```

For development with automatic server restarts:

```bash
npm run dev
```

## 3. Authentication

Incidex uses session-based authentication.

After successful login, the server creates a session and sends
an HTTP-only cookie named `incidex.sid` to the browser.

The frontend must include credentials when making authenticated
API requests.

```javascript
credentials: "include"
```

Session properties:

- Cookie name: incidex.sid
- HTTP-only: true
- SameSite: Lax
- Cookie lifetime: 24 hours
- Authentication method: Server-side sessions

The frontend does not need to store authentication tokens
in localStorage or sessionStorage.

## 4. User Roles and Permissions

Incidex currently implements three user roles:

- Reporter
- Analyst
- Administrator

Newly registered users are automatically assigned the reporter role.

| Permission | Reporter | Analyst | Admin |
|---|---|---|---|
| Create incidents | Yes | Yes | Yes |
| View own incidents | Yes | Yes | Yes |
| View all incidents | No | Yes | Yes |
| Update own incidents | Yes | Yes | Yes |
| Update other users' incidents | No | Yes | Yes |
| Change incident status | Own only | All | All |
| Assign incidents | No | Yes | Yes |
| Delete own incidents | Yes | No | Yes |
| Delete other users' incidents | No | No | Yes |
| View and add comments | Own only | All | All |
| View incident history | Own only | All | All |
| View dashboard statistics | Own only | All | All |
| View assignable users | No | Yes | Yes |

These permissions describe the current backend implementation
and are subject to final team approval.

## 5. API Endpoint Summary

| Method | Endpoint | Authentication |
|---|---|---|
| GET | /api/health | No |
| POST | /api/auth/register | No |
| POST | /api/auth/login | No |
| POST | /api/auth/logout | Yes |
| GET | /api/auth/me | Yes |
| GET | /api/incidents | Yes |
| POST | /api/incidents | Yes |
| GET | /api/incidents/:id | Yes |
| PATCH | /api/incidents/:id | Yes |
| PUT | /api/incidents/:id | Yes |
| DELETE | /api/incidents/:id | Yes |
| GET | /api/incidents/:id/comments | Yes |
| POST | /api/incidents/:id/comments | Yes |
| GET | /api/incidents/:id/history | Yes |
| GET | /api/dashboard/stats | Yes |
| GET | /api/users/analysts | Analyst/Admin |

## 6. Health Check

### GET /api/health

Checks whether the backend server is running.

Authentication: Not required.

Success status: 200 OK.

## 7. Authentication Endpoints

### POST /api/auth/register

Registers a new user with the reporter role.

Request body:

```json
{
  "name": "Test User",
  "email": "user@example.com",
  "password": "TestPassword123!"
}
```

Required fields:

- name
- email
- password

Passwords must contain at least 8 characters and must not
exceed 72 bytes.

Email addresses must be valid and unique.

Success status: 201 Created.

Registration does not replace the login step.

### POST /api/auth/login

Authenticates a registered user and creates a session.

Request body:

```json
{
  "email": "user@example.com",
  "password": "TestPassword123!"
}
```

Example response:

```json
{
  "message": "Login successful",
  "user": {
    "id": 8,
    "name": "Test User",
    "email": "user@example.com",
    "role": "reporter",
    "created_at": "2026-11-29T05:00:00.000Z"
  }
}
```

Success status: 200 OK.

Invalid credentials: 401 Unauthorized.

### GET /api/auth/me

Returns the currently authenticated user.

Use this endpoint when loading or refreshing the application
to determine whether the user has an active session.

Success status: 200 OK.

Returns 401 Unauthorized if the session is missing or invalid.

### POST /api/auth/logout

Destroys the current session and clears the authentication cookie.

Request body: Not required.

Success status: 200 OK.

## 8. Incident Data

### Categories

- phishing
- malware
- unauthorized_access
- data_leak
- dos
- other

### Severity Levels

- low
- medium
- high
- critical

### Status Values

- open
- investigating
- contained
- resolved
- closed

### Incident Object

Example:

```json
{
  "id": 15,
  "title": "Suspicious Email",
  "description": "Received a suspicious email containing a link.",
  "category": "phishing",
  "severity": "high",
  "status": "open",
  "affected_asset": "Employee workstation",
  "reported_by": 8,
  "reported_by_name": "Test User",
  "assigned_to": null,
  "assigned_to_name": null,
  "created_at": "2026-11-29T05:13:14.638Z",
  "updated_at": "2026-11-29T05:13:14.638Z",
  "resolved_at": null
}
```

Incident IDs, reporter information, and timestamps are managed
by the backend.

The frontend should not generate or modify these values directly.

## 9. Incident Endpoints

### GET /api/incidents

Returns incidents accessible to the authenticated user.

Reporters receive only their own incidents.
Analysts and administrators can receive all incidents.

Example response:

```json
{
  "incidents": [],
  "total": 0,
  "limit": 20,
  "offset": 0
}
```

Success status: 200 OK.

#### Search, Filtering, Sorting, and Pagination

| Parameter | Description |
|---|---|
| search | Search incident text |
| status | Filter by incident status |
| severity | Filter by severity |
| category | Filter by category |
| assignedTo | Filter by assigned user ID |
| reportedBy | Filter by reporter ID |
| from | Start date |
| to | End date |
| sort | Sort order |
| limit | Number of results, 1-100 |
| offset | Number of results to skip |

Available sorting options:

- newest (default)
- oldest
- severity
- updated

Default pagination:

- limit: 20
- offset: 0

Examples:

```text
/api/incidents?search=email

/api/incidents?severity=critical

/api/incidents?status=open&category=phishing

/api/incidents?sort=newest&limit=10&offset=0

/api/incidents?limit=10&offset=10

/api/incidents?from=2026-11-01&to=2026-11-30
```

Multiple filters can be combined in the same request.

The reportedBy filter cannot be used by reporters to access
another user's incidents.

### POST /api/incidents

Creates a new incident.

Request body:

```json
{
  "title": "Suspicious Email",
  "description": "Received a suspicious email containing a link.",
  "category": "phishing",
  "severity": "high",
  "affected_asset": "Employee workstation"
}
```

Required fields:

| Field | Validation |
|---|---|
| title | 1-150 characters |
| description | 1-10000 characters |
| category | Valid category |
| severity | Valid severity |

Optional fields:

- affected_asset: Maximum 150 characters, or null.
- assigned_to: Analyst or administrator ID, or null.

Reporters cannot assign incidents.

All newly created incidents start with the status `open`.

The backend automatically identifies the reporter using
the authenticated session.

Response format:

```text
{
  "message": "Incident created successfully",
  "incident": IncidentObject
}
```

Success status: 201 Created.

### GET /api/incidents/:id

Returns a specific incident.

Example:

```text
GET /api/incidents/15
```

Response format:

```text
{
  "incident": IncidentObject
}
```

Success status: 200 OK.

Returns 404 Not Found if the incident does not exist or
is not accessible to the authenticated user.

### PATCH /api/incidents/:id

Updates one or more incident fields.

Editable fields:

- title
- description
- category
- severity
- status
- affected_asset
- assigned_to

Example request:

```json
{
  "status": "investigating",
  "severity": "critical"
}
```

Assignment example:

```json
{
  "assigned_to": 2
}
```

Only analysts and administrators can assign incidents.

To remove an assignment:

```json
{
  "assigned_to": null
}
```

To resolve an incident:

```json
{
  "status": "resolved"
}
```

The backend automatically manages the resolution timestamp
and records changes in the incident history.

Response format:

```text
{
  "message": "Incident updated successfully",
  "incident": IncidentObject
}
```

Success status: 200 OK.

### PUT /api/incidents/:id

Uses the same update functionality as PATCH.

The current implementation supports partial updates for
both PUT and PATCH.

PATCH is recommended for frontend integration.

Success status: 200 OK.

### DELETE /api/incidents/:id

Permanently deletes an incident and its associated comments
and history.

Permissions:

- Reporters can delete their own incidents.
- Analysts cannot delete incidents.
- Administrators can delete any incident.

Response:

```json
{
  "message": "Incident deleted successfully"
}
```

Success status: 200 OK.

The frontend should display a confirmation dialog before
sending a deletion request.

## 10. Incident Comments

### GET /api/incidents/:id/comments

Returns comments associated with an accessible incident.

Success status: 200 OK.

### POST /api/incidents/:id/comments

Adds a comment to an incident.

Request body:

```json
{
  "comment": "Investigation has started."
}
```

Comments must contain between 1 and 5000 characters.

The authenticated user is automatically recorded as
the comment author.

Success status: 201 Created.

## 11. Incident History

### GET /api/incidents/:id/history

Returns the recorded history of an accessible incident.

History records are automatically generated when incidents
are created or modified.

The frontend can use this endpoint to display an activity
timeline or incident change log.

Success status: 200 OK.

## 12. Dashboard

### GET /api/dashboard/stats

Returns incident statistics for the authenticated user.

Reporters receive statistics for their own incidents.
Analysts and administrators receive system-wide statistics.

Response fields:

| Field | Description |
|---|---|
| total | Total incidents |
| open_total | Active incidents |
| open_critical | Active critical incidents |
| unassigned | Unassigned active incidents |
| avg_hours_to_resolve | Average resolution time in hours |
| byStatus | Incident counts grouped by status |
| bySeverity | Incident counts grouped by severity |
| byCategory | Incident counts grouped by category |
| last14Days | Incident activity over the last 14 days |
| recent | Recent incidents |

Success status: 200 OK.

The frontend should use this endpoint to populate dashboard
cards, charts, and recent incident tables.

Dashboard statistics are calculated by the backend.

## 13. Assignable Users

### GET /api/users/analysts

Returns analysts and administrators who can be assigned
to incidents.

Authentication: Analyst or administrator required.

Example response:

```json
{
  "users": [
    {
      "id": 1,
      "name": "Admin User",
      "role": "admin"
    },
    {
      "id": 2,
      "name": "Sarah Mitchell",
      "role": "analyst"
    }
  ]
}
```

Success status: 200 OK.

Reporters receive 403 Forbidden.

The frontend can use this endpoint to populate an incident
assignment dropdown.

## 14. HTTP Status Codes

| Code | Description |
|---|---|
| 200 | Successful request |
| 201 | Resource created successfully |
| 400 | Invalid request or input |
| 401 | Authentication required or invalid credentials |
| 403 | Insufficient permissions |
| 404 | Resource not found or inaccessible |
| 409 | Conflict, such as duplicate email |
| 413 | Request body too large |
| 500 | Internal server error |

Example error response:

```json
{
  "message": "Incident not found"
}
```

The frontend should display appropriate error messages
and handle unsuccessful HTTP responses.

## 15. Frontend Integration

### Recommended API Helper

Use a shared function for all API requests.

The following example assumes the frontend and backend
are served from the same origin or use a development proxy.

```javascript
const API_URL = "/api";

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        const error = new Error(
            data.message || "Request failed"
        );

        error.status = response.status;
        throw error;
    }

    return data;
}
```

### Login

```javascript
const result = await apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify({
        email: "user@example.com",
        password: "TestPassword123!"
    })
});

console.log(result.user);
```

### Register

```javascript
await apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify({
        name: "Test User",
        email: "user@example.com",
        password: "TestPassword123!"
    })
});
```

### Check Current Session

```javascript
const result = await apiRequest("/auth/me");
```

### Load Incidents

```javascript
const result = await apiRequest("/incidents");

console.log(result.incidents);
console.log(result.total);
```

### Search and Filter

```javascript
const params = new URLSearchParams({
    search: "email",
    severity: "high",
    sort: "newest",
    limit: "20",
    offset: "0"
});

const result = await apiRequest(
    `/incidents?${params.toString()}`
);
```

### Create Incident

```javascript
await apiRequest("/incidents", {
    method: "POST",
    body: JSON.stringify({
        title: "Suspicious Email",
        description: "Received a suspicious email.",
        category: "phishing",
        severity: "high"
    })
});
```

### Update Incident

```javascript
await apiRequest("/incidents/15", {
    method: "PATCH",
    body: JSON.stringify({
        status: "investigating"
    })
});
```

### Delete Incident

```javascript
await apiRequest("/incidents/15", {
    method: "DELETE"
});
```

### Load Dashboard

```javascript
const stats = await apiRequest("/dashboard/stats");

console.log(stats.total);
console.log(stats.open_total);
console.log(stats.bySeverity);
```

### Load Comments

```javascript
const result = await apiRequest(
    "/incidents/15/comments"
);
```

### Add Comment

```javascript
await apiRequest("/incidents/15/comments", {
    method: "POST",
    body: JSON.stringify({
        comment: "Investigation has started."
    })
});
```

### Load Incident History

```javascript
const result = await apiRequest(
    "/incidents/15/history"
);
```

### Load Assignable Users

```javascript
const result = await apiRequest("/users/analysts");

console.log(result.users);
```

### Logout

```javascript
await apiRequest("/auth/logout", {
    method: "POST"
});
```

## 16. Frontend Integration Requirements

- Include credentials in authenticated API requests.
- Check the current session when loading protected pages.
- Redirect unauthenticated users to the login page.
- Display controls according to the authenticated user's role.
- Use the exact category, severity, and status values.
- Display backend validation and error messages.
- Refresh incident data after successful modifications.
- Refresh dashboard statistics after incident changes.
- Confirm incident deletion before sending the request.
- Display loading, success, empty, and error states.
- Render user-provided content safely as text.
- Do not store passwords or session cookies in browser storage.
- Do not rely on frontend controls for access control.

All authorization decisions are enforced by the backend.

## 17. Development and Security Notes

The current backend is configured for local development.

The frontend should preferably be served from the same origin
as the backend or use a development proxy.

If the frontend runs on a separate origin, additional CORS
configuration will be required.

The current session implementation uses an in-memory session
store. Sessions may be lost when the server restarts.

Production deployment would require additional security
configuration, including HTTPS, secure cookies, persistent
session storage, CSRF protection, and authentication
rate limiting.

The `.env` file must never be committed to GitHub.

## 18. Testing

The backend has been tested for:

- User registration
- User login and logout
- Session authentication
- Duplicate email prevention
- Incident creation
- Incident retrieval
- Incident updates
- Incident deletion
- Search and filtering
- Input validation
- Incident assignment
- Incident resolution
- Comments
- Incident history
- Dashboard statistics
- Role-based access control
- Cross-user incident access prevention

All 13 database regression checks passed.

Frontend integration and end-to-end application testing
will be completed after the frontend and backend are connected.