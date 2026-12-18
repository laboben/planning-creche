/* Postes de travail : ajout, suppression, liste — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
$("addShift").onclick = () => {
  const date = $("shiftDate").value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    notify("Veuillez sélectionner une date valide.", "warn");
    return;
  }
  const type = $("shiftType").value;
  const start = type === "Travail" ? $("shiftStart").value : ($("shiftStart").value || "");
  const end = type === "Travail" ? $("shiftEnd").value : ($("shiftEnd").value || "");

  state.shifts.push({
    id: uuid(),
    parent: $("parent").value,
    date,
    type,
    start,
    end,
    note: $("workplace").value.trim()
  });
  activeCalendarMonth = date.slice(0, 7);
  persist();
  notify("Poste enregistré.");
};

function deleteShift(id) {
  state.shifts = state.shifts.filter(x => x.id !== id);
  persist();
  notify("Poste supprimé.");
}

function renderShifts() {
  const pFilter = $("shiftFilter").value;
  const mFilter = $("shiftMonthFilter").value;
  const list = state.shifts
    .filter(s => (pFilter === "all" || s.parent === pFilter))
    .filter(s => (mFilter === "all" || s.date.startsWith(activeCalendarMonth)))
    .sort((a, b) => (a.date + (a.start || "")).localeCompare(b.date + (b.start || "")));

  $("shiftList").innerHTML = list.length ? list.map(s => {
    const isNight = s.type === "Travail" && s.start && s.end && minutesOf(s.end) <= minutesOf(s.start);
    return `<article class="entry">
      <div>
        <h3>${escapeHtml(s.parent)} · ${new Date(s.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</h3>
        <p><strong>${escapeHtml(s.type)}</strong>${s.start && s.end ? ` · ${escapeHtml(s.start)} → ${escapeHtml(s.end)}${isNight ? " (lendemain)" : ""}` : ""}${s.note ? ` · ${escapeHtml(s.note)}` : ""}</p>
      </div>
      <div class="actions"><button type="button" class="secondary small" onclick="editShift('${s.id}')">Modifier</button><button type="button" class="danger small" onclick="deleteShift('${s.id}')">Supprimer</button></div>
    </article>`;
  }).join("") : `<p class="muted">Aucun poste sur ${mFilter === "current" ? activeCalendarMonth : "cette sélection"}.</p>`;
}
