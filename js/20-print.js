/* Impression : modèle « Synthèse crèche » — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
function printSynthesis() {
  const esc = v => escapeHtml(String(v ?? ""));
  const month = activeCalendarMonth;
  const [y, m] = month.split("-").map(Number);
  const monthRaw = new Date(y, m - 1, 1, 12).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const p1 = state.settings.parent1Name || "Benjamin", p2 = state.settings.parent2Name || "Noémie";
  const child = state.settings.childName || "";
  const fmtDay = d => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
  const fmtLong = d => { const t = new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); return t.charAt(0).toUpperCase() + t.slice(1); };
  const who = n => `<span class="ps-who ${n === p1 ? "p1" : n === p2 ? "p2" : ""}">${esc(n)}</span>`;
  const fmt2 = n => n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const relay = d => (state.relays || []).find(r => r.id === d)?.who;

  const slots = state.slots.filter(s => s.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
  const active = slots.filter(s => s.status !== "cancelled");
  const reservedMins = slots.filter(s => s.status === "reserved")
    .reduce((t, x) => t + Math.max(0, minutesOf(x.confirmedDeparture || x.departure) - minutesOf(x.confirmedArrival || x.arrival)), 0);
  const rate = Number(state.settings.hourlyRate) || 0;
  const toBook = active.filter(s => s.status === "todo" || s.status === "change").length;

  const rows = slots.map(s => {
    const meta = slotStatusMeta(s.status);
    const hasConf = s.confirmedArrival && s.confirmedDeparture;
    const confDiff = hasConf && (s.confirmedArrival !== s.arrival || s.confirmedDeparture !== s.departure);
    const pillCls = (s.conflicts && s.conflicts.length && meta.cls !== "reserved") ? "issue" : meta.cls;
    return `<tr>
      <td class="ps-day">${esc(fmtDay(s.date))}</td>
      <td class="ps-time">${esc(s.arrival)} – ${esc(s.departure)}${s.theoreticalArrival && (s.theoreticalArrival !== s.arrival || s.theoreticalDeparture !== s.departure) ? `<span class="ps-sub">calculé ${esc(s.theoreticalArrival)} – ${esc(s.theoreticalDeparture)}</span>` : ""}</td>
      <td class="ps-time">${hasConf ? `${esc(s.confirmedArrival)} – ${esc(s.confirmedDeparture)}${confDiff ? `<span class="ps-sub">écart avec souhaité</span>` : ""}` : "—"}</td>
      <td>${who(s.dropoff)}</td>
      <td>${who(s.pickup)}</td>
      <td><span class="ps-pill ${pillCls}">${esc(meta.label)}</span>${(s.conflicts && s.conflicts.length) ? `<span class="ps-warn">⚠ ${esc(s.conflicts.join(" · "))}</span>` : ""}</td>
    </tr>`;
  }).join("");

  // Jours de fermeture du mois (fériés, fermetures) + besoins de garde à trouver
  const daysInMonth = new Date(y, m, 0).getDate();
  const closedItems = [], alertItems = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${month}-${String(d).padStart(2, "0")}`;
    const reason = closureReason(iso);
    if (!reason) continue;
    const r = relay(iso);
    if (reason !== "week-end") closedItems.push(`<li class="closed"><strong>${esc(fmtLong(iso))}</strong> — crèche fermée (${esc(reason)})${r ? ` · Relais : <strong>${esc(r)}</strong>` : ""}</li>`);
    if (!r) {
      const need = computeNeedForDate(iso);
      if (need) alertItems.push(`<li class="alert"><strong>${esc(fmtLong(iso))}</strong> — crèche fermée (${esc(reason)}) : garde nécessaire ${esc(need.arrival)}–${esc(need.departure)}, <strong>autre moyen de garde à trouver</strong></li>`);
    }
  }
  const deadlines = state.deadlines
    .filter(dl => dl.deadlineDate && dl.deadlineDate >= isoDate(new Date()) && dl.status !== "done")
    .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate)).slice(0, 5)
    .map(dl => `<li class="deadline"><strong>${esc(fmtLong(dl.deadlineDate))} ${new Date(dl.deadlineDate + "T12:00:00").getFullYear()}</strong> — date butoir pour la période ${esc(deadlinePeriodText(dl))}</li>`);

  const now = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  $("printSheet").innerHTML = `
    <div class="ps-head">
      <div><h1>Planning Crèche</h1><p>Synthèse des besoins de garde${child ? ` · ${esc(child)}` : ""} · ${esc(p1)} &amp; ${esc(p2)}</p></div>
      <div class="ps-month">${esc(monthRaw)}</div>
    </div>
    <div class="ps-kpis">
      <div class="ps-kpi"><strong>${active.length}</strong><span>créneau(x) de garde</span></div>
      <div class="ps-kpi"><strong>${toBook}</strong><span>à réserver / à modifier</span></div>
      <div class="ps-kpi"><strong>${fmt2(reservedMins / 60)} h</strong><span>heures réservées</span></div>
      <div class="ps-kpi"><strong>${rate ? fmt2(reservedMins / 60 * rate) + " €" : "—"}</strong><span>${rate ? "estimation du coût" : "tarif horaire non renseigné"}</span></div>
    </div>
    <h2 class="ps-h2">Créneaux de garde</h2>
    ${rows ? `<table class="ps-table"><thead><tr><th>Jour</th><th>Souhaité</th><th>Confirmé crèche</th><th>Dépôt</th><th>Récupération</th><th>Statut</th></tr></thead><tbody>${rows}</tbody></table>` : `<p class="ps-empty">Aucun créneau de garde sur ce mois.</p>`}
    ${alertItems.length ? `<h2 class="ps-h2">Garde à trouver (crèche fermée)</h2><ul class="ps-list">${alertItems.join("")}</ul>` : ""}
    ${closedItems.length ? `<h2 class="ps-h2">Fermetures de la crèche ce mois-ci</h2><ul class="ps-list">${closedItems.join("")}</ul>` : ""}
    ${deadlines.length ? `<h2 class="ps-h2">Prochaines dates butoirs</h2><ul class="ps-list">${deadlines.join("")}</ul>` : ""}
    <div class="ps-foot"><span>Document généré le ${esc(now)}</span><span>Planning Crèche Partagé</span></div>`;
  window.print();
}
