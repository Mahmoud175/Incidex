/* Shared incident form logic — used by the create page and the edit form
   on the detail page. Validation mirrors the backend rules in
   backend/controllers/incidentController.js. */

function readIncidentForm(root) {
  const get = (id) => root.querySelector("#" + id);
  const data = {
    title: get("title").value.trim(),
    description: get("description").value.trim(),
    category: get("category").value,
    severity: get("severity").value,
    affected_asset: get("affected_asset").value.trim() || null,
  };
  if (get("status")) data.status = get("status").value;
  const assign = get("assigned_to");
  if (assign && !assign.closest(".hidden")) data.assigned_to = assign.value ? Number(assign.value) : null;
  return data;
}

// Returns true if valid; shows errors under each invalid field
function validateIncidentForm(root, data) {
  const errors = {
    title: !data.title ? "Title is required." : data.title.length > 150 ? "Keep the title under 150 characters." : "",
    description: !data.description
      ? "Description is required."
      : data.description.length > 10000
        ? "Description is too long (10,000 characters max)."
        : "",
    category: CATEGORIES.includes(data.category) ? "" : "Choose a category.",
    severity: SEVERITIES.includes(data.severity) ? "" : "Choose a severity.",
    affected_asset: data.affected_asset && data.affected_asset.length > 150 ? "Keep this under 150 characters." : "",
  };
  let firstInvalid = null;
  Object.entries(errors).forEach(([field, message]) => {
    const input = root.querySelector("#" + field);
    setFieldError(input, message);
    if (message && !firstInvalid) firstInvalid = input;
  });
  if (firstInvalid) firstInvalid.focus();
  return !firstInvalid;
}

function setupIncidentForm(root) {
  root.querySelectorAll("input, textarea, select").forEach((el) =>
    el.addEventListener("input", () => setFieldError(el, ""))
  );
  const desc = root.querySelector("#description");
  const counter = root.querySelector("#desc-count");
  if (desc && counter) {
    const update = () => (counter.textContent = desc.value.length.toLocaleString());
    desc.addEventListener("input", update);
    update();
  }
}

// Fills the "Assign to" dropdown for analysts/admins; hides it for reporters
async function setupAssignField(user, selectedId) {
  const field = document.getElementById("assign-field");
  if (!Perms.canAssign(user)) return;
  try {
    const { users } = await Api.analysts();
    const select = document.getElementById("assigned_to");
    select.innerHTML =
      '<option value="">Unassigned</option>' +
      users
        .map(
          (u) =>
            `<option value="${u.id}"${u.id === selectedId ? " selected" : ""}>${escapeHtml(u.name)} (${escapeHtml(label(u.role))})</option>`
        )
        .join("");
    field.classList.remove("hidden");
  } catch {
    /* leave hidden if the list can't be loaded */
  }
}

async function withBusyButton(button, busyText, fn) {
  const original = button.textContent;
  button.disabled = true;
  button.textContent = busyText;
  try {
    return await fn();
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}
