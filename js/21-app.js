/* Point d'entrée : rendu global et démarrage de l'application — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
// Rendu complet : cœur de l'interface, alertes/fermetures, postes types.
function renderCore() {
  renderDashboard();
  renderCalendar();
  renderShifts();
  renderSlots();
  renderDeadlines();
  renderImportPresets();
}

function renderAll() {
  renderCore();
  renderExtras();
  renderModels();
  renderEvents();
  $("dressingMinutes").value = Number(state.settings.dressingMinutes) || 0;
}

// ===== Démarrage =====
$("shiftDate").value = isoDate(today);
loadSettingsUI();
loadFirebaseUI();
setCalendarView(currentCalendarView);
renderAll();
if (isFirebaseAuthenticated()) {
  pullFromFirebase(true);
}
