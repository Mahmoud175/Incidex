/* Dashboard page — all numbers come from GET /api/dashboard/stats */

(async () => {
  let user;
  try {
    user = await initPage("dashboard");
  } catch {
    return;
  }

  document.getElementById("scope-note").textContent = Perms.seesAll(user)
    ? "Showing all incidents across the team."
    : "Showing incidents you have reported.";

  let stats;
  try {
    stats = await Api.stats();
  } catch (err) {
    const box = document.getElementById("dash-error");
    box.textContent = "Couldn't load dashboard: " + err.message;
    box.classList.remove("hidden");
    return;
  }

  // ---- stat cards ----
  const resolvedCount = (stats.byStatus.resolved || 0) + (stats.byStatus.closed || 0);
  document.getElementById("stat-total").textContent = stats.total;
  document.getElementById("stat-active").textContent = stats.open_total;
  document.getElementById("stat-critical").textContent = stats.open_critical;
  document.getElementById("stat-resolved").textContent = resolvedCount;

  if (Perms.seesAll(user)) {
    document.getElementById("stat-active-sub").textContent = `${stats.unassigned} unassigned`;
  }
  if (stats.avg_hours_to_resolve !== null && stats.avg_hours_to_resolve !== undefined) {
    const h = stats.avg_hours_to_resolve;
    document.getElementById("stat-resolved-sub").textContent =
      "Avg. " + (h >= 48 ? `${(h / 24).toFixed(1)} days` : `${h} hrs`) + " to resolve";
  }

  // ---- bar charts ----
  renderBars("severity-chart", SEVERITIES, stats.bySeverity, "severity");
  renderBars("status-chart", STATUSES, stats.byStatus, "status");

  // ---- 14-day trend ----
  renderTrend(stats.last14Days);

  // ---- recent incidents ----
  const list = document.getElementById("recent-list");
  if (!stats.recent.length) {
    list.innerHTML = `<li class="empty-state"><p>No incidents yet.</p><a class="btn btn-primary btn-sm" href="incident-new.html">Report the first one</a></li>`;
  } else {
    list.innerHTML = stats.recent
      .map(
        (i) => `
        <li><a href="incident.html?id=${i.id}">
          <span class="inc-code">${incidentCode(i.id)}</span>
          <span class="title">${escapeHtml(i.title)}</span>
          ${severityBadge(i.severity)}
          ${statusBadge(i.status)}
        </a></li>`
      )
      .join("");
  }
})();

// Horizontal bar chart; each row links to the filtered incident list
function renderBars(containerId, keys, counts, filterName) {
  const max = Math.max(1, ...keys.map((k) => counts[k] || 0));
  const container = document.getElementById(containerId);
  container.innerHTML = keys
    .map((k) => {
      const n = counts[k] || 0;
      return `
      <a class="bar-row" href="incidents.html?${filterName}=${k}" aria-label="${label(k)}: ${n} incidents">
        <span class="name">${label(k)}</span>
        <span class="bar-track"><span class="bar-fill fill-${k}" data-width="${(n / max) * 100}"></span></span>
        <span class="count">${n}</span>
      </a>`;
    })
    .join("");
  // Animate bars in on the next frame
  requestAnimationFrame(() =>
    container.querySelectorAll(".bar-fill").forEach((el) => (el.style.width = el.dataset.width + "%"))
  );
}

// Simple SVG column chart for last14Days: [{ day: "YYYY-MM-DD", count }]
function renderTrend(days) {
  const container = document.getElementById("trend-chart");
  if (!days || !days.length) {
    container.innerHTML = `<p class="muted">No data.</p>`;
    return;
  }
  const W = 420;
  const H = 170;
  const top = 16;
  const bottom = 22;
  const chartH = H - top - bottom;
  const slot = W / days.length;
  const barW = Math.max(4, slot * 0.6);
  const max = Math.max(1, ...days.map((d) => d.count));

  const bars = days
    .map((d, idx) => {
      const h = (d.count / max) * chartH;
      const x = idx * slot + (slot - barW) / 2;
      const y = top + chartH - h;
      const date = new Date(d.day + "T00:00:00");
      const short = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const showLabel = idx % 2 === days.length % 2 || idx === days.length - 1;
      return `
        <g>
          <title>${short}: ${d.count} incident${d.count === 1 ? "" : "s"}</title>
          <rect class="col" x="${x}" y="${y}" width="${barW}" height="${Math.max(h, d.count ? 2 : 0)}" rx="2"></rect>
          ${d.count ? `<text class="val-label" x="${x + barW / 2}" y="${y - 4}" text-anchor="middle">${d.count}</text>` : ""}
          ${showLabel ? `<text class="axis-label" x="${x + barW / 2}" y="${H - 6}" text-anchor="middle">${date.getDate()}</text>` : ""}
        </g>`;
    })
    .join("");

  const total = days.reduce((s, d) => s + d.count, 0);
  container.innerHTML = `
    <svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="${total} incidents reported in the last 14 days">
      <line class="baseline" x1="0" x2="${W}" y1="${top + chartH}" y2="${top + chartH}"></line>
      ${bars}
    </svg>
    <p class="muted" style="margin:6px 0 0;font-size:0.8rem">${total} reported · day of month shown on axis</p>`;
}
