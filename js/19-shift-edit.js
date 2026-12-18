/* Modification d'un poste existant — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
let editingId = "";

function editShift(id) {
  const x = state.shifts.find(v => v.id === id);
  if (!x) return;
  editingId = id;
  $("edParent").innerHTML = $("parent").innerHTML;
  $("edType").innerHTML = $("shiftType").innerHTML;
  $("edParent").value = x.parent;
  $("edDate").value = x.date;
  $("edType").value = x.type;
  $("edStart").value = x.start || "";
  $("edEnd").value = x.end || "";
  $("edNote").value = x.note || "";
  $("editDialog").showModal();
}

function saveShiftEdit() {
  const x = state.shifts.find(v => v.id === editingId);
  const type = $("edType").value, start = $("edStart").value, end = $("edEnd").value;
  if (!x || !$("edDate").value || (type === "Travail" && (!start || !end))) {
    notify("Renseignez la date et les heures du poste.", "warn");
    return;
  }
  Object.assign(x, { parent: $("edParent").value, date: $("edDate").value, type, start, end, note: $("edNote").value.trim() });
  persist();
  drawQuickList();
  $("editDialog").close();
  notify("Poste modifié. Recalculez les besoins du mois.");
}
