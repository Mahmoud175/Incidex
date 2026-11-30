/* Create incident page */

(async () => {
  let user;
  try {
    user = await initPage("add");
  } catch {
    return;
  }

  const form = document.getElementById("incident-form");
  const alertBox = document.getElementById("form-alert");

  document.getElementById("category").innerHTML = optionsHtml(CATEGORIES, "", "Select a category");
  document.getElementById("severity").innerHTML = optionsHtml(SEVERITIES, "", "Select a severity");
  setupIncidentForm(form);
  setupAssignField(user, null);
  document.getElementById("title").focus();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    alertBox.classList.add("hidden");
    const data = readIncidentForm(form);
    if (!validateIncidentForm(form, data)) return;
    if (data.assigned_to === null) delete data.assigned_to;

    await withBusyButton(document.getElementById("save-btn"), "Saving…", async () => {
      try {
        const { incident } = await Api.createIncident(data);
        flash(`${incidentCode(incident.id)} created`);
        window.location.href = `incident.html?id=${incident.id}`;
      } catch (err) {
        alertBox.textContent = err.message;
        alertBox.classList.remove("hidden");
        alertBox.scrollIntoView({ block: "center" });
      }
    });
  });
})();
