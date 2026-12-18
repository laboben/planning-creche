/* Navigation : notifications, onglets, vue et mois du calendrier — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
let toastTimer;
function notify(text, type = "info") {
  const el = $("toast");
  if (!el) return;
  el.textContent = text;
  el.className = type === "warn" ? "warn" : type === "err" ? "err" : "";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 4000);
}

/* ==================== NAVIGATION & UI ==================== */
function switchTab(tabId) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
  const target = $(`tab-${tabId}`);
  const btn = $(`btn-${tabId}`);
  if (target) target.classList.remove('hidden');
  if (btn) btn.classList.add('active');
  renderAll();
}

function setCalendarView(view) {
  currentCalendarView = view;
  $("viewMonthBtn").className = view === "month" ? "small" : "secondary small";
  $("viewWeekBtn").className = view === "week" ? "small" : "secondary small";
  $("monthViewContainer").classList.toggle("hidden", view !== "month");
  $("weekViewContainer").classList.toggle("hidden", view !== "week");
  renderCalendar();
}

function changeCalendarMonth(val) {
  if (!val) return;
  activeCalendarMonth = val;
  const [y, m] = val.split("-").map(Number);
  activeWeekStart = getMondayOfWeek(new Date(y, m - 1, 1));
  renderAll();
}

function offsetPeriod(delta) {
  if (currentCalendarView === "month") {
    const [y, m] = activeCalendarMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    activeCalendarMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    activeWeekStart = getMondayOfWeek(d);
  } else {
    activeWeekStart = new Date(activeWeekStart.getFullYear(), activeWeekStart.getMonth(), activeWeekStart.getDate() + delta * 7);
    activeCalendarMonth = `${activeWeekStart.getFullYear()}-${String(activeWeekStart.getMonth() + 1).padStart(2, '0')}`;
  }
  renderAll();
}
