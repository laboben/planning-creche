/* Exports et sauvegardes : .ics, JSON, modèle CSV, récapitulatif, réinitialisation — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
function downloadBlob(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function icsStamp(dateObj) {
  return dateObj.getFullYear() +
    String(dateObj.getMonth() + 1).padStart(2, "0") +
    String(dateObj.getDate()).padStart(2, "0") + "T" +
    String(dateObj.getHours()).padStart(2, "0") +
    String(dateObj.getMinutes()).padStart(2, "0") + "00";
}

$("exportIcs").onclick = () => {
  const active = state.slots.filter(s => s.status !== "cancelled");
  if (!active.length) { notify("Aucun créneau de garde à exporter.", "warn"); return; }
  const child = state.settings.childName || "Élise";
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Planning Creche//FR", "CALSCALE:GREGORIAN"];
  active.forEach(s => {
    const start = new Date(`${s.date}T${s.arrival}:00`);
    const end = new Date(`${s.date}T${s.departure}:00`);
    lines.push(
      "BEGIN:VEVENT",
      `UID:creche-${s.id}@planning-creche`,
      `DTSTAMP:${icsStamp(new Date())}`,
      `DTSTART:${icsStamp(start)}`,
      `DTEND:${icsStamp(end)}`,
      `SUMMARY:Crèche ${child} (${slotStatusMeta(s.status).label})`,
      `DESCRIPTION:Dépôt : ${s.dropoff} | Récupération : ${s.pickup}`,
      "END:VEVENT"
    );
  });
  lines.push("END:VCALENDAR");
  downloadBlob(new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }), "reservations-creche.ics");
};

$("exportWorkIcs").onclick = () => {
  if (!state.shifts.length) { notify("Aucun poste à exporter.", "warn"); return; }
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Planning Creche//FR", "CALSCALE:GREGORIAN"];
  state.shifts.forEach(s => {
    if (s.start && s.end) {
      const start = new Date(`${s.date}T${s.start}:00`);
      const end = new Date(`${s.date}T${s.end}:00`);
      if (end <= start) end.setDate(end.getDate() + 1);
      lines.push(
        "BEGIN:VEVENT",
        `UID:shift-${s.id}@planning-creche`,
        `DTSTAMP:${icsStamp(new Date())}`,
        `DTSTART:${icsStamp(start)}`,
        `DTEND:${icsStamp(end)}`,
        `SUMMARY:${s.parent} - ${s.type}${s.note ? " (" + s.note + ")" : ""}`,
        "END:VEVENT"
      );
    }
  });
  lines.push("END:VCALENDAR");
  downloadBlob(new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }), "plannings-parents.ics");
};

$("exportJson").onclick = () => {
  downloadBlob(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }), `planning-creche-backup-${isoDate(new Date())}.json`);
};

$("importJson").onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data || typeof data !== "object" || !Array.isArray(data.shifts)) {
      throw new Error("Format invalide");
    }
    state = {
      ...defaultState,
      ...data,
      settings: { ...defaultState.settings, ...(data.settings || {}) },
      shifts: data.shifts || [],
      slots: data.slots || [],
      deadlines: data.deadlines || [],
      events: data.events || [],
      importPresets: data.importPresets || []
    };
    persist();
    loadSettingsUI();
    notify("Sauvegarde restaurée avec succès.");
  } catch {
    notify("Fichier de sauvegarde JSON invalide.", "err");
  }
  e.target.value = "";
};

$("clearAll").onclick = () => {
  if (confirm("Voulez-vous vraiment effacer toutes les données locales ?")) {
    state = JSON.parse(JSON.stringify(defaultState));
    persist();
    loadSettingsUI();
    notify("Toutes les données ont été réinitialisées.");
  }
};

function downloadCsvTemplate() {
  const csv = "\uFEFFDate butoir;Semaines\r\n15/01/2027;S6 et S7\r\n29/01/2027;S8 et S9\r\n";
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "modele-echeances.csv");
}

async function copyRecap() {
  const from = isoDate(new Date());
  const list = state.slots
    .filter(s => (s.status === "todo" || s.status === "change") && s.date >= from)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!list.length) { notify("Aucun créneau à réserver.", "warn"); return; }
  const lines = list.map(s => `- ${new Date(s.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} : ${s.arrival} à ${s.departure}${s.status === "change" ? " (modification)" : ""}`);
  const text = `Bonjour,\n\nVoici les créneaux souhaités pour ${state.settings.childName} :\n\n${lines.join("\n")}\n\nMerci,`;
  try {
    await navigator.clipboard.writeText(text);
    notify("Récapitulatif copié : collez-le dans votre e-mail.");
  } catch {
    notify("Copie impossible sur ce navigateur.", "err");
  }
}
