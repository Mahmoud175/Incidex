/* ==========================================================
   Incidex — API client
   Every request to the backend goes through apiRequest().
   Routes and payloads follow API.md in the repo root.
   ========================================================== */

const API_URL = "/api";

// Exact values the backend accepts (see db/incidents.js)
const CATEGORIES = ["phishing", "malware", "unauthorized_access", "data_leak", "dos", "other"];
const SEVERITIES = ["low", "medium", "high", "critical"];
const STATUSES = ["open", "investigating", "contained", "resolved", "closed"];

const LABELS = {
  phishing: "Phishing",
  malware: "Malware",
  unauthorized_access: "Unauthorized access",
  data_leak: "Data leak",
  dos: "Denial of service",
  other: "Other",
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
  open: "Open",
  investigating: "Investigating",
  contained: "Contained",
  resolved: "Resolved",
  closed: "Closed",
  reporter: "Reporter",
  analyst: "Analyst",
  admin: "Admin",
};

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function apiRequest(endpoint, options = {}) {
  let response;
  try {
    response = await fetch(API_URL + endpoint, {
      ...options,
      credentials: "include",
      headers: { "Content-Type": "application/json", ...options.headers },
    });
  } catch {
    throw new ApiError("Can't reach the server. Is the backend running?", 0);
  }

  let data = null;
  const isJson = (response.headers.get("content-type") || "").includes("application/json");
  if (isJson) data = await response.json();

  if (!response.ok) {
    throw new ApiError((data && data.message) || `Request failed (${response.status})`, response.status);
  }
  return data;
}

function toQuery(params) {
  const q = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") q.set(key, value);
  });
  const s = q.toString();
  return s ? "?" + s : "";
}

const Api = {
  // ---- auth ----
  me: () => apiRequest("/auth/me"),
  login: (email, password) =>
    apiRequest("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  register: (name, email, password) =>
    apiRequest("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) }),
  logout: () => apiRequest("/auth/logout", { method: "POST" }),

  // ---- incidents ----
  // filters: search, status, severity, category, sort, limit, offset, ...
  listIncidents: (filters) => apiRequest("/incidents" + toQuery(filters)),
  getIncident: (id) => apiRequest(`/incidents/${encodeURIComponent(id)}`),
  createIncident: (data) => apiRequest("/incidents", { method: "POST", body: JSON.stringify(data) }),
  updateIncident: (id, changes) =>
    apiRequest(`/incidents/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(changes) }),
  deleteIncident: (id) => apiRequest(`/incidents/${encodeURIComponent(id)}`, { method: "DELETE" }),

  // ---- comments & history ----
  getComments: (id) => apiRequest(`/incidents/${encodeURIComponent(id)}/comments`),
  addComment: (id, comment) =>
    apiRequest(`/incidents/${encodeURIComponent(id)}/comments`, {
      method: "POST",
      body: JSON.stringify({ comment }),
    }),
  getHistory: (id) => apiRequest(`/incidents/${encodeURIComponent(id)}/history`),

  // ---- dashboard & users ----
  stats: () => apiRequest("/dashboard/stats"),
  analysts: () => apiRequest("/users/analysts"),
};
