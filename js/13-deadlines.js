/* Échéancier annuel : import, dates butoirs, validation par lot, export .ics — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
function addManualDeadlinePrompt() {
  $("manualDeadlineForm").classList.toggle("hidden");
  $("dlYear").value = new Date().getFullYear() + 1;
}

function saveManualDeadline() {
  const year = Number($("dlYear").value);
  const deadlineDate = $("dlDate").value;
  const weeksLabel = $("dlWeeks").value.trim();
  const status = $("dlStatus").value;
  if (!deadlineDate) {
    notify("Veuillez renseigner la date butoir.", "warn");
    return;
  }
  const weeks = (weeksLabel.match(/\d+/g) || []).map(Number);
  state.deadlines.push({
    id: uuid(),
    year: year || Number(deadlineDate.slice(0, 4)),
    deadlineDate,
    weeks,
    weeksLabel: weeksLabel || (weeks.length ? weeks.map(w => "S" + w).join(" et ") : "Lot crèche"),
    status
  });
  $("manualDeadlineForm").classList.add("hidden");
  persist();
  notify("Échéance ajoutée.");
}

$("deadlineFile").onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    let rows = [];
    if (file.name.toLowerCase().endsWith(".csv")) {
      rows = parseCsvFallback(await file.text());
    } else {
      const XLSXLib = await ensureXLSX();
      const buf = await file.arrayBuffer();
      const wb = XLSXLib.read(buf, { type: "array", cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      rows = XLSXLib.utils.sheet_to_json(ws, { header: 1, defval: "" });
    }

    let added = 0;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      let foundDate = null;
      let foundWeeks = [];
      let rawWeeksText = "";

      for (const cell of row) {
        if (!foundDate) {
          const d = parseExcelDate(cell);
          if (d) { foundDate = d; continue; }
        }
        const txt = String(cell || "").trim();
        if (txt && /s\d+| \d{1,2} /i.test(txt) && !/202\d/.test(txt)) {
          const nums = (txt.match(/\d+/g) || []).map(Number).filter(n => n >= 1 && n <= 53);
          if (nums.length) {
            foundWeeks = nums;
            rawWeeksText = txt;
          }
        }
      }

      if (foundDate && foundWeeks.length) {
        const year = Number(foundDate.slice(0, 4)) + (foundDate.slice(5, 7) === "12" && foundWeeks[0] <= 26 ? 1 : 0);

        const exists = state.deadlines.some(d => d.deadlineDate === foundDate && d.weeksLabel === rawWeeksText);
        if (!exists) {
          state.deadlines.push({
            id: uuid(),
            year,
            deadlineDate: foundDate,
            weeks: foundWeeks,
            weeksLabel: rawWeeksText,
            status: "prep"
          });
          added++;
        }
      }
    }

    e.target.value = "";
    persist();
    notify(added ? `${added} échéance(s) importée(s) depuis l'échéancier crèche.` : "Aucune nouvelle échéance reconnue dans ce fichier.", added ? "info" : "warn");
  } catch (err) {
    notify("Impossible de lire le fichier d'échéancier : " + err.message, "err");
  }
};

function cycleDeadlineStatus(id) {
  const dl = state.deadlines.find(x => x.id === id);
  if (!dl) return;
  const order = ["prep", "todo", "done"];
  dl.status = order[(order.indexOf(dl.status) + 1) % order.length];
  persist();
}

function deleteDeadline(id) {
  state.deadlines = state.deadlines.filter(x => x.id !== id);
  persist();
  notify("Échéance supprimée.");
}

function markBatchReserved(deadlineId) {
  const dl = state.deadlines.find(x => x.id === deadlineId);
  if (!dl) return;
  const weekSet = new Set(Array.isArray(dl.weeks) ? dl.weeks : []);
  let updatedCount = 0;
  if (weekSet.size) {
    state.slots.forEach(s => {
      if (s.status === "cancelled") return;
      const w = getISOWeek(new Date(s.date + "T12:00:00"));
      const y = new Date(s.date + "T12:00:00").getFullYear();
      if (weekSet.has(w) && (!dl.year || y === Number(dl.year) || y === Number(dl.year) - 1)) {
        if (s.status !== "reserved") {
          s.status = "reserved";
          if (!s.confirmedArrival) s.confirmedArrival = s.arrival;
          if (!s.confirmedDeparture) s.confirmedDeparture = s.departure;
          updatedCount++;
        }
      }
    });
  }
  dl.status = "done";
  persist();
  notify(`Échéance marquée terminée${updatedCount ? ` (${updatedCount} créneau(x) passé(s) en Réservé)` : ""}.`);
}

function exportDeadlinesIcs() {
  if (!state.deadlines.length) {
    notify("Aucune échéance à exporter.", "warn");
    return;
  }
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Planning Creche//FR", "CALSCALE:GREGORIAN"];
  state.deadlines.forEach(dl => {
    const ymd = dl.deadlineDate.replace(/-/g, "");
    const nextYmd = addDaysIso(dl.deadlineDate, 1).replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:deadline-${dl.id}@planning-creche`,
      `DTSTAMP:${icsStamp(new Date())}`,
      `DTSTART;VALUE=DATE:${ymd}`,
      `DTEND;VALUE=DATE:${nextYmd}`,
      `SUMMARY:Butoir réservation crèche (${deadlinePeriodText(dl)})`,
      `DESCRIPTION:Statut : ${dl.status} · Période : ${deadlinePeriodText(dl)} · Semaines ISO : ${dl.weeksLabel}`,
      "END:VEVENT"
    );
  });
  lines.push("END:VCALENDAR");
  downloadBlob(new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }), "echeances-creche.ics");
}

function renderDeadlines() {
  const years = [...new Set([new Date().getFullYear(), new Date().getFullYear() + 1, ...state.deadlines.map(d => d.year)])].sort();
  const sel = $("deadlineYearFilter");
  const curYear = sel.value || "all";
  sel.innerHTML = `<option value="all">Toutes les années</option>` + years.map(y => `<option value="${y}">${y}</option>`).join("");
  if (["all", ...years.map(String)].includes(String(curYear))) sel.value = String(curYear);

  const filterVal = sel.value;
  const items = state.deadlines
    .filter(d => filterVal === "all" || String(d.year) === filterVal)
    .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate));

  $("deadlinesList").innerHTML = items.length ? items.map(dl => {
    const daysLeft = diffDaysFromToday(dl.deadlineDate);
    const isOverdue = dl.status !== "done" && daysLeft < 0;
    let badgeCls = "prep", badgeText = "À préparer";
    if (dl.status === "done") { badgeCls = "reserved"; badgeText = "Réservation terminée"; }
    else if (isOverdue) { badgeCls = "overdue"; badgeText = `Échéance dépassée (${Math.abs(daysLeft)}j)`; }
    else if (dl.status === "todo") { badgeCls = "todo"; badgeText = "À réserver"; }

    let reminderHint = "";
    if (dl.status !== "done" && daysLeft >= 0) {
      if (daysLeft === 0) reminderHint = " · 🚨 Dernier jour aujourd'hui !";
      else if (daysLeft <= 3) reminderHint = ` · ⚠️ Rappel J-${daysLeft}`;
      else if (daysLeft <= 7) reminderHint = ` · 🔔 Rappel J-${daysLeft}`;
    }

    const weekSet = new Set(Array.isArray(dl.weeks) ? dl.weeks : []);
    let matchingSlots = 0, todoInBatch = 0;
    if (weekSet.size) {
      state.slots.forEach(s => {
        if (s.status === "cancelled") return;
        const w = getISOWeek(new Date(s.date + "T12:00:00"));
        if (weekSet.has(w)) {
          matchingSlots++;
          if (s.status === "todo" || s.status === "change") todoInBatch++;
        }
      });
    }

    const dt = new Date(dl.deadlineDate + "T12:00:00");
    const tDow = dt.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "");
    const tMon = dt.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "");
    const longDate = dt.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const weekChips = deadlineChipsHtml(dl);

    return `<article class="entry dl-entry st-${badgeCls}">
      <div class="dl-tile" aria-hidden="true"><span class="dl-dow">${tDow}</span><strong>${dt.getDate()}</strong><span class="dl-mon">${tMon}</span></div>
      <div class="dl-main">
        <div class="dl-head"><div><span class="dl-lbl">Date butoir</span><h3>${longDate.charAt(0).toUpperCase() + longDate.slice(1)}</h3></div><span class="pill ${badgeCls}">${badgeText}</span></div>
        ${weekChips ? `<div class="dl-weeks">${weekChips}</div>` : ""}
        <p>Année ${dl.year}${reminderHint}${weekSet.size ? ` · <strong>${matchingSlots}</strong> créneau(x) sur cette période (<strong>${todoInBatch}</strong> à traiter)` : ""}</p>
      </div>
      <div class="dl-actions actions">
        ${dl.status !== "done" ? `<button type="button" class="secondary small" onclick="markBatchReserved('${dl.id}')">Valider lot</button>` : ""}
        <button type="button" class="secondary small" onclick="cycleDeadlineStatus('${dl.id}')">Statut</button>
        <button type="button" class="danger small" onclick="deleteDeadline('${dl.id}')" aria-label="Supprimer l'échéance">X</button>
      </div>
    </article>`;
  }).join("") : '<p class="muted">Aucune échéance enregistrée.</p>';
}
