/* État de l'application : valeurs par défaut, chargement local, mois et vue actifs — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
const defaultState = {
  version: 2,
  settings: {
    parent1Name: "Benjamin",
    parent2Name: "Noémie",
    childName: "Élise",
    nurseryOpen: "07:30",
    nurseryClose: "18:30",
    minDuration: 60,
    homeToNursery: 15,
    nurseryToWorkBenjamin: 20,
    workToNurseryBenjamin: 20,
    nurseryToWorkNoemie: 20,
    workToNurseryNoemie: 20,
    transmissionBuffer: 20,
    recoveryBenjamin: 8,
    recoveryNoemie: 8,
    defaultView: "month",
    month: `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`
  },
  shifts: [],
  slots: [],
  deadlines: [],
  events: [],
  importPresets: []
};

let state;
try {
  const raw = JSON.parse(localStorage.getItem("planningCrecheMVP") || "null");
  state = raw ? {
    ...defaultState,
    ...raw,
    settings: { ...defaultState.settings, ...(raw.settings || {}) },
    shifts: Array.isArray(raw.shifts) ? raw.shifts : [],
    slots: Array.isArray(raw.slots) ? raw.slots : [],
    deadlines: Array.isArray(raw.deadlines) ? raw.deadlines : [],
    events: Array.isArray(raw.events) ? raw.events : [],
    importPresets: Array.isArray(raw.importPresets) ? raw.importPresets : []
  } : JSON.parse(JSON.stringify(defaultState));
} catch {
  state = JSON.parse(JSON.stringify(defaultState));
}

if (state.settings.deadline && !state.deadlines.some(d => d.deadlineDate === state.settings.deadline)) {
  state.deadlines.push({
    id: uuid(),
    year: Number(state.settings.deadline.slice(0,4)),
    deadlineDate: state.settings.deadline,
    weeks: [],
    weeksLabel: "Échéance migrée",
    status: "todo"
  });
  delete state.settings.deadline;
}

let activeCalendarMonth = state.settings.month || `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`;
let activeWeekStart = getMondayOfWeek(today);
let currentCalendarView = state.settings.defaultView || "month";

/* ==================== FIREBASE AUTH + FIRESTORE SYNC ==================== */
