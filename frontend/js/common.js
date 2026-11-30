/* ==========================================================
   Incidex — shared page helpers
   Session check, sidebar, badges, formatting, toasts, dialogs,
   and the light/dark theme toggle.
   ========================================================== */

/* ---------- theme (applied immediately to avoid a flash) ---------- */

const THEME_KEY = "incidex-theme";

function getTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* storage unavailable */
  }
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

function toggleTheme() {
  const next = getTheme() === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* ignore */
  }
  applyTheme(next);
  const btn = document.getElementById("theme-toggle");
  if (btn) btn.querySelector(".label-text").textContent = next === "dark" ? "Light mode" : "Dark mode";
}

applyTheme(getTheme());

/* ---------- safe HTML ---------- */

// All user-provided text goes through this before it touches innerHTML.
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ---------- formatting ---------- */

function label(value) {
  return LABELS[value] || value || "—";
}

function incidentCode(id) {
  return "INC-" + String(id).padStart(3, "0");
}

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function timeAgo(iso) {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return formatDate(iso);
}

function severityBadge(severity) {
  return `<span class="badge sev-${escapeHtml(severity)}">${escapeHtml(label(severity))}</span>`;
}

function statusBadge(status) {
  return `<span class="badge st-badge st-${escapeHtml(status)}">${escapeHtml(label(status))}</span>`;
}

function optionsHtml(values, selected, placeholder) {
  const first = placeholder !== undefined ? `<option value="">${escapeHtml(placeholder)}</option>` : "";
  return (
    first +
    values
      .map((v) => `<option value="${escapeHtml(v)}"${v === selected ? " selected" : ""}>${escapeHtml(label(v))}</option>`)
      .join("")
  );
}

/* ---------- permissions (UI only — the backend enforces the real rules) ---------- */

const Perms = {
  canAssign: (user) => user.role === "analyst" || user.role === "admin",
  canDelete: (user, incident) =>
    user.role === "admin" || (user.role === "reporter" && incident.reported_by === user.id),
  seesAll: (user) => user.role === "analyst" || user.role === "admin",
};

/* ---------- toasts ---------- */

function toast(message, type) {
  let host = document.querySelector(".toast-host");
  if (!host) {
    host = document.createElement("div");
    host.className = "toast-host";
    host.setAttribute("role", "status");
    host.setAttribute("aria-live", "polite");
    document.body.appendChild(host);
  }
  const el = document.createElement("div");
  el.className = "toast" + (type === "error" ? " error" : "");
  el.textContent = message;
  host.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// Show a message on the next page (e.g. "Incident created" after redirect)
function flash(message) {
  try {
    sessionStorage.setItem("incidex-flash", message);
  } catch {
    /* ignore */
  }
}

function showFlash() {
  try {
    const msg = sessionStorage.getItem("incidex-flash");
    if (msg) {
      sessionStorage.removeItem("incidex-flash");
      toast(msg);
    }
  } catch {
    /* ignore */
  }
}

/* ---------- confirm dialog ---------- */

function confirmDialog({ title, message, confirmText = "Delete", danger = true }) {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.innerHTML = `
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(message)}</p>
      <div class="dialog-actions">
        <button type="button" class="btn btn-secondary" value="cancel">Cancel</button>
        <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"}" value="ok">${escapeHtml(confirmText)}</button>
      </div>`;
    document.body.appendChild(dialog);
    const finish = (result) => {
      dialog.close();
      dialog.remove();
      resolve(result);
    };
    dialog.querySelector('[value="cancel"]').addEventListener("click", () => finish(false));
    dialog.querySelector('[value="ok"]').addEventListener("click", () => finish(true));
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      finish(false);
    });
    dialog.showModal();
    dialog.querySelector('[value="cancel"]').focus();
  });
}

/* ---------- session + layout ---------- */

const ICONS = {
  dashboard:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  incidents:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/></svg>',
  add: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
  theme:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  logout:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
};

function renderSidebar(user, activePage) {
  const link = (page, href, text) =>
    `<a class="nav-link${page === activePage ? " active" : ""}" href="${href}"${
      page === activePage ? ' aria-current="page"' : ""
    } title="${text}">${ICONS[page]}<span class="label-text">${text}</span></a>`;

  const sidebar = document.getElementById("sidebar");
  sidebar.innerHTML = `
    <a class="logo" href="dashboard.html">INCIDEX</a>
    <nav aria-label="Main">
      ${link("dashboard", "dashboard.html", "Dashboard")}
      ${link("incidents", "incidents.html", "Incidents")}
      ${link("add", "incident-new.html", "New Incident")}
    </nav>
    <div class="spacer"></div>
    <button type="button" class="nav-link" id="theme-toggle" title="Toggle theme">${ICONS.theme}<span class="label-text">${
      getTheme() === "dark" ? "Light mode" : "Dark mode"
    }</span></button>
    <button type="button" class="nav-link" id="logout-btn" title="Log out">${ICONS.logout}<span class="label-text">Log out</span></button>
    <div class="user-box">
      <strong>${escapeHtml(user.name)}</strong>
      <span class="role-pill">${escapeHtml(label(user.role))}</span>
    </div>`;

  document.getElementById("theme-toggle").addEventListener("click", toggleTheme);
  document.getElementById("logout-btn").addEventListener("click", async () => {
    try {
      await Api.logout();
    } catch {
      /* session may already be gone — go to login either way */
    }
    window.location.href = "index.html";
  });
}

// Call at the top of every protected page. Returns the signed-in user,
// or redirects to the login page.
async function initPage(activePage) {
  try {
    const { user } = await Api.me();
    renderSidebar(user, activePage);
    showFlash();
    return user;
  } catch (err) {
    if (err.status === 401) {
      window.location.href = "index.html";
    } else {
      document.querySelector(".main").innerHTML = `<div class="form-alert">${escapeHtml(err.message)}</div>`;
    }
    throw err;
  }
}

// Show a field-level error under an input
function setFieldError(input, message) {
  const err = document.getElementById(input.id + "-error");
  if (message) {
    input.setAttribute("aria-invalid", "true");
    if (err) err.textContent = message;
  } else {
    input.removeAttribute("aria-invalid");
    if (err) err.textContent = "";
  }
}
