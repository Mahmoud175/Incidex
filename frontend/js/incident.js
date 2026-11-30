/* Incident detail page — view, edit, status/assignment, comments, history */

const incidentId = new URLSearchParams(location.search).get("id");
let user = null;
let incident = null;
let assignees = {}; // id -> name, for the history timeline

const $ = (id) => document.getElementById(id);

function showPageError(message) {
  $("loading").classList.add("hidden");
  $("content").classList.add("hidden");
  $("page-error").innerHTML = escapeHtml(message) + ' <a href="incidents.html">Back to incidents</a>';
  $("page-error").classList.remove("hidden");
}

/* ---------- rendering ---------- */

function renderIncident() {
  document.title = `${incidentCode(incident.id)} · Incidex`;
  $("inc-code").textContent = incidentCode(incident.id);
  $("inc-title").textContent = incident.title;
  $("inc-badges").innerHTML =
    severityBadge(incident.severity) +
    statusBadge(incident.status) +
    `<span class="badge st-closed">${escapeHtml(label(incident.category))}</span>`;
  $("inc-description").textContent = incident.description;

  $("status").value = incident.status;
  $("assigned_to").value = incident.assigned_to ?? "";

  const row = (term, value) => `<dt>${term}</dt><dd>${value}</dd>`;
  $("meta-list").innerHTML =
    row("Affected asset", incident.affected_asset ? escapeHtml(incident.affected_asset) : '<span class="muted">Not specified</span>') +
    row("Reported by", escapeHtml(incident.reported_by_name)) +
    (Perms.canAssign(user)
      ? ""
      : row("Assigned to", incident.assigned_to_name ? escapeHtml(incident.assigned_to_name) : '<span class="muted">Unassigned</span>')) +
    row("Reported", formatDateTime(incident.created_at)) +
    row("Last updated", `${formatDateTime(incident.updated_at)} <span class="muted">(${timeAgo(incident.updated_at)})</span>`) +
    (incident.resolved_at ? row("Resolved", formatDateTime(incident.resolved_at)) : "");

  $("delete-btn").classList.toggle("hidden", !Perms.canDelete(user, incident));
}

async function loadComments() {
  const list = $("comment-list");
  try {
    const { comments } = await Api.getComments(incidentId);
    $("comment-count").textContent = comments.length ? `(${comments.length})` : "";
    list.innerHTML = comments.length
      ? comments
          .map(
            (c) => `
          <li>
            <div class="comment-head"><strong>${escapeHtml(c.user_name)}</strong> · <time datetime="${escapeHtml(c.created_at)}" title="${formatDateTime(c.created_at)}">${timeAgo(c.created_at)}</time></div>
            <p class="comment-body">${escapeHtml(c.comment)}</p>
          </li>`
          )
          .join("")
      : '<li class="muted">No notes yet. Add the first finding below.</li>';
  } catch (err) {
    list.innerHTML = `<li class="form-alert">${escapeHtml(err.message)}</li>`;
  }
}

function describeChange(h) {
  const who = `<strong>${escapeHtml(h.changed_by_name || "Someone")}</strong>`;
  const val = (field, v) => {
    if (v === null || v === undefined || v === "") return "<em>none</em>";
    if (field === "assigned_to") return escapeHtml(assignees[v] || "a team member");
    if (["status", "severity", "category"].includes(field)) return escapeHtml(label(v));
    return `“${escapeHtml(v)}”`;
  };
  switch (h.field_changed) {
    case "created":
      return `${who} reported the incident`;
    case "description":
      return `${who} edited the description`;
    case "assigned_to":
      return h.new_value ? `${who} assigned it to ${val("assigned_to", h.new_value)}` : `${who} removed the assignment`;
    case "affected_asset":
      return `${who} set affected asset to ${val("affected_asset", h.new_value)}`;
    default:
      return `${who} changed ${escapeHtml(h.field_changed.replace(/_/g, " "))} from ${val(h.field_changed, h.old_value)} to ${val(h.field_changed, h.new_value)}`;
  }
}

async function loadHistory() {
  const list = $("timeline");
  try {
    const { history } = await Api.getHistory(incidentId);
    list.innerHTML = history.length
      ? history
          .slice()
          .reverse() // newest first
          .map(
            (h) => `<li>${describeChange(h)}<time class="when" datetime="${escapeHtml(h.changed_at)}">${formatDateTime(h.changed_at)}</time></li>`
          )
          .join("")
      : '<li class="muted">No activity recorded.</li>';
  } catch (err) {
    list.innerHTML = `<li class="form-alert">${escapeHtml(err.message)}</li>`;
  }
}

/* ---------- updates ---------- */

async function applyUpdate(changes, successMessage) {
  const { incident: updated } = await Api.updateIncident(incidentId, changes);
  incident = updated;
  renderIncident();
  loadHistory();
  toast(successMessage);
}

function enterEditMode(on) {
  $("view-card").classList.toggle("hidden", on);
  $("edit-card").classList.toggle("hidden", !on);
  $("edit-btn").classList.toggle("hidden", on);
  $("edit-alert").classList.add("hidden");
  if (on) {
    $("title").value = incident.title;
    $("description").value = incident.description;
    $("category").value = incident.category;
    $("severity").value = incident.severity;
    $("affected_asset").value = incident.affected_asset || "";
    $("description").dispatchEvent(new Event("input"));
    $("edit-form").querySelectorAll("[aria-invalid]").forEach((el) => setFieldError(el, ""));
    $("title").focus();
  }
}

function wireEvents() {
  $("edit-btn").addEventListener("click", () => enterEditMode(true));
  $("cancel-edit").addEventListener("click", () => enterEditMode(false));

  $("edit-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = $("edit-form");
    const data = readIncidentForm(form);
    if (!validateIncidentForm(form, data)) return;

    // Only send the fields that actually changed
    const changes = {};
    Object.keys(data).forEach((key) => {
      if ((data[key] ?? null) !== (incident[key] ?? null)) changes[key] = data[key];
    });
    if (!Object.keys(changes).length) {
      enterEditMode(false);
      return;
    }

    await withBusyButton($("save-btn"), "Saving…", async () => {
      try {
        await applyUpdate(changes, "Changes saved");
        enterEditMode(false);
      } catch (err) {
        $("edit-alert").textContent = err.message;
        $("edit-alert").classList.remove("hidden");
      }
    });
  });

  // Status changes save immediately
  $("status").addEventListener("change", async (e) => {
    const select = e.target;
    const previous = incident.status;
    select.disabled = true;
    try {
      await applyUpdate({ status: select.value }, `Status set to ${label(select.value)}`);
    } catch (err) {
      select.value = previous;
      toast(err.message, "error");
    } finally {
      select.disabled = false;
    }
  });

  $("assigned_to").addEventListener("change", async (e) => {
    const select = e.target;
    const previous = incident.assigned_to ?? "";
    const value = select.value ? Number(select.value) : null;
    select.disabled = true;
    try {
      await applyUpdate({ assigned_to: value }, value ? `Assigned to ${assignees[value]}` : "Assignment removed");
    } catch (err) {
      select.value = previous;
      toast(err.message, "error");
    } finally {
      select.disabled = false;
    }
  });

  $("delete-btn").addEventListener("click", async () => {
    const ok = await confirmDialog({
      title: `Delete ${incidentCode(incident.id)}?`,
      message: `"${incident.title}" and all of its notes and history will be permanently removed.`,
    });
    if (!ok) return;
    try {
      await Api.deleteIncident(incidentId);
      flash(`${incidentCode(incident.id)} deleted`);
      window.location.href = "incidents.html";
    } catch (err) {
      toast(err.message, "error");
    }
  });

  $("comment-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const box = $("comment");
    const text = box.value.trim();
    if (!text) {
      setFieldError(box, "Write a note first.");
      box.focus();
      return;
    }
    await withBusyButton($("comment-btn"), "Posting…", async () => {
      try {
        await Api.addComment(incidentId, text);
        box.value = "";
        setFieldError(box, "");
        await loadComments();
        toast("Note added");
      } catch (err) {
        setFieldError(box, err.message);
      }
    });
  });
  $("comment").addEventListener("input", (e) => setFieldError(e.target, ""));
}

/* ---------- start ---------- */

(async () => {
  try {
    user = await initPage("incidents");
  } catch {
    return;
  }

  if (!/^\d+$/.test(incidentId || "")) {
    showPageError("No incident selected.");
    return;
  }

  try {
    ({ incident } = await Api.getIncident(incidentId));
  } catch (err) {
    showPageError(err.status === 404 ? "This incident doesn't exist or you don't have access to it." : err.message);
    return;
  }

  $("status").innerHTML = optionsHtml(STATUSES, incident.status);
  $("category").innerHTML = optionsHtml(CATEGORIES, incident.category);
  $("severity").innerHTML = optionsHtml(SEVERITIES, incident.severity);
  setupIncidentForm($("edit-form"));

  if (Perms.canAssign(user)) {
    await setupAssignField(user, incident.assigned_to);
    document.querySelectorAll("#assigned_to option[value]").forEach((o) => {
      if (o.value) assignees[o.value] = o.textContent.replace(/ \(.*\)$/, "");
    });
  }
  if (incident.assigned_to && !assignees[incident.assigned_to]) {
    assignees[incident.assigned_to] = incident.assigned_to_name;
  }

  renderIncident();
  wireEvents();
  $("loading").classList.add("hidden");
  $("content").classList.remove("hidden");

  loadComments();
  loadHistory();
})();
