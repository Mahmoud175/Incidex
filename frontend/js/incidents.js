/* Incident list — search, filter, sort, paginate, delete, export */

const PAGE_SIZE = 20;

const els = {
  form: document.getElementById("filters"),
  search: document.getElementById("f-search"),
  severity: document.getElementById("f-severity"),
  status: document.getElementById("f-status"),
  category: document.getElementById("f-category"),
  sort: document.getElementById("f-sort"),
  rows: document.getElementById("incident-rows"),
  meta: document.getElementById("result-meta"),
  pageInfo: document.getElementById("page-info"),
  prev: document.getElementById("prev-btn"),
  next: document.getElementById("next-btn"),
  pager: document.getElementById("pager"),
};

let currentUser = null;
let offset = 0;
let total = 0;
let lastIncidents = [];
let requestId = 0; // ignore out-of-order responses while typing

els.severity.innerHTML = optionsHtml(SEVERITIES, "", "All severities");
els.status.innerHTML = optionsHtml(STATUSES, "", "All statuses");
els.category.innerHTML = optionsHtml(CATEGORIES, "", "All categories");

// Pre-fill filters from the URL so dashboard links (e.g. ?severity=critical) work
function readUrl() {
  const p = new URLSearchParams(location.search);
  els.search.value = p.get("search") || "";
  els.severity.value = SEVERITIES.includes(p.get("severity")) ? p.get("severity") : "";
  els.status.value = STATUSES.includes(p.get("status")) ? p.get("status") : "";
  els.category.value = CATEGORIES.includes(p.get("category")) ? p.get("category") : "";
  els.sort.value = ["newest", "oldest", "severity", "updated"].includes(p.get("sort")) ? p.get("sort") : "newest";
  offset = Math.max(0, parseInt(p.get("offset"), 10) || 0);
}

function currentFilters() {
  return {
    search: els.search.value.trim(),
    severity: els.severity.value,
    status: els.status.value,
    category: els.category.value,
    sort: els.sort.value === "newest" ? "" : els.sort.value,
  };
}

// Keep the URL in sync so filtered views can be bookmarked / refreshed
function writeUrl() {
  const params = { ...currentFilters(), offset: offset || "" };
  history.replaceState(null, "", "incidents.html" + toQuery(params));
}

async function load() {
  const id = ++requestId;
  writeUrl();
  els.meta.textContent = "Loading…";

  let result;
  try {
    result = await Api.listIncidents({ ...currentFilters(), limit: PAGE_SIZE, offset });
  } catch (err) {
    if (id !== requestId) return;
    els.rows.innerHTML = `<tr><td colspan="8"><div class="form-alert">${escapeHtml(err.message)}</div></td></tr>`;
    els.meta.textContent = "";
    return;
  }
  if (id !== requestId) return;

  // If a delete emptied the last page, step back a page
  if (result.incidents.length === 0 && offset > 0 && result.total > 0) {
    offset = Math.max(0, offset - PAGE_SIZE);
    return load();
  }

  total = result.total;
  lastIncidents = result.incidents;
  render();
}

function render() {
  const filtered = Object.values(currentFilters()).some((v) => v && v !== "newest");

  if (!lastIncidents.length) {
    els.rows.innerHTML = `
      <tr><td colspan="8">
        <div class="empty-state">
          <p>${filtered ? "No incidents match these filters." : "No incidents have been reported yet."}</p>
          ${
            filtered
              ? '<button type="button" class="btn btn-secondary btn-sm" id="empty-clear">Clear filters</button>'
              : '<a class="btn btn-primary btn-sm" href="incident-new.html">Report an incident</a>'
          }
        </div>
      </td></tr>`;
    const clear = document.getElementById("empty-clear");
    if (clear) clear.addEventListener("click", () => els.form.reset());
  } else {
    els.rows.innerHTML = lastIncidents
      .map(
        (i) => `
      <tr>
        <td><span class="inc-code">${incidentCode(i.id)}</span></td>
        <td class="title-cell">
          <a href="incident.html?id=${i.id}">${escapeHtml(i.title)}</a>
          ${i.affected_asset ? `<span class="asset">${escapeHtml(i.affected_asset)}</span>` : ""}
        </td>
        <td class="col-category">${escapeHtml(label(i.category))}</td>
        <td>${severityBadge(i.severity)}</td>
        <td>${statusBadge(i.status)}</td>
        <td class="col-assignee">${i.assigned_to_name ? escapeHtml(i.assigned_to_name) : '<span class="muted">Unassigned</span>'}</td>
        <td class="col-date">${formatDate(i.created_at)}</td>
        <td class="actions col-actions">
          <a class="btn btn-secondary btn-sm" href="incident.html?id=${i.id}">View</a>
          ${
            Perms.canDelete(currentUser, i)
              ? `<button type="button" class="btn btn-danger btn-sm" data-delete="${i.id}">Delete</button>`
              : ""
          }
        </td>
      </tr>`
      )
      .join("");
  }

  const from = total ? offset + 1 : 0;
  const to = offset + lastIncidents.length;
  els.meta.textContent = `${total} incident${total === 1 ? "" : "s"}${filtered ? " match" + (total === 1 ? "es" : "") : ""}`;
  els.pageInfo.textContent = total ? `Showing ${from}–${to} of ${total}` : "";
  els.prev.disabled = offset === 0;
  els.next.disabled = to >= total;
  els.pager.classList.toggle("hidden", total <= PAGE_SIZE);
}

/* ---------- events ---------- */

let searchTimer;
els.search.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    offset = 0;
    load();
  }, 300);
});

[els.severity, els.status, els.category, els.sort].forEach((sel) =>
  sel.addEventListener("change", () => {
    offset = 0;
    load();
  })
);

els.form.addEventListener("submit", (e) => e.preventDefault());
els.form.addEventListener("reset", () => {
  // Let the browser reset the inputs first
  setTimeout(() => {
    offset = 0;
    load();
  });
});

els.prev.addEventListener("click", () => {
  offset = Math.max(0, offset - PAGE_SIZE);
  load();
});
els.next.addEventListener("click", () => {
  offset += PAGE_SIZE;
  load();
});

els.rows.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-delete]");
  if (!btn) return;
  const id = Number(btn.dataset.delete);
  const inc = lastIncidents.find((i) => i.id === id);
  const ok = await confirmDialog({
    title: `Delete ${incidentCode(id)}?`,
    message: `"${inc ? inc.title : ""}" and all of its comments and history will be permanently removed.`,
  });
  if (!ok) return;
  btn.disabled = true;
  try {
    await Api.deleteIncident(id);
    toast(`${incidentCode(id)} deleted`);
    load();
  } catch (err) {
    btn.disabled = false;
    toast(err.message, "error");
  }
});

/* ---------- CSV export (all pages that match the current filters) ---------- */

function csvCell(value) {
  let s = String(value ?? "");
  // Stop spreadsheet apps from treating text as a formula
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

document.getElementById("export-btn").addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  try {
    const all = [];
    let off = 0;
    // The API returns at most 100 per request
    for (;;) {
      const page = await Api.listIncidents({ ...currentFilters(), limit: 100, offset: off });
      all.push(...page.incidents);
      off += 100;
      if (off >= page.total) break;
    }
    const header = ["ID", "Title", "Category", "Severity", "Status", "Affected asset", "Reported by", "Assigned to", "Created", "Updated", "Resolved"];
    const lines = [header.map(csvCell).join(",")].concat(
      all.map((i) =>
        [
          incidentCode(i.id),
          i.title,
          label(i.category),
          label(i.severity),
          label(i.status),
          i.affected_asset,
          i.reported_by_name,
          i.assigned_to_name,
          i.created_at,
          i.updated_at,
          i.resolved_at,
        ]
          .map(csvCell)
          .join(",")
      )
    );
    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `incidex-incidents-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast(`Exported ${all.length} incident${all.length === 1 ? "" : "s"}`);
  } catch (err) {
    toast("Export failed: " + err.message, "error");
  } finally {
    btn.disabled = false;
  }
});

/* ---------- start ---------- */

(async () => {
  try {
    currentUser = await initPage("incidents");
  } catch {
    return;
  }
  document.getElementById("scope-note").textContent = Perms.seesAll(currentUser)
    ? "All incidents reported by the team."
    : "Incidents you have reported.";
  readUrl();
  load();
})();
