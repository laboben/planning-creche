/* Postes types (modèles) et application en série — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
function useModel(a, b, who) { if (who) $("parent").value = state.settings[who]; $("shiftStart").value = a; $("shiftEnd").value = b; $("shiftType").value = "Travail"; }

function applyModel() {
  const [y, m] = activeCalendarMonth.split("-").map(Number);
  const max = new Date(y, m, 0).getDate();
  const days = [...new Set(($("modelDays").value.match(/\d+/g) || []).map(Number))].filter(d => d >= 1 && d <= max);
  let n = 0;
  days.forEach(d => {
    const date = `${activeCalendarMonth}-${String(d).padStart(2, "0")}`;
    const before = state.shifts.length;
    $("shiftDate").value = date;
    if (!state.shifts.some(x => x.date === date && x.parent === $("parent").value && x.start === $("shiftStart").value)) $("addShift").click();
    n += state.shifts.length - before;
  });
  notify(`${n} poste(s) ajouté(s) sur ${activeCalendarMonth}.`);
}

const DEFAULT_MODELS = [
  { id: "m-jour", name: "Jour", start: "07:00", end: "19:00", who: "" },
  { id: "m-nuit", name: "Nuit", start: "19:00", end: "07:00", who: "" },
  { id: "m-ben", name: "Transverse Ben", start: "09:00", end: "16:42", who: "parent1Name" },
  { id: "m-noe", name: "Transverse Noé", start: "07:00", end: "15:00", who: "parent2Name" }
];

function renderModels() {
  if (!Array.isArray(state.models) || !state.models.length) state.models = DEFAULT_MODELS.map(m => ({ ...m }));
  $("modelButtons").innerHTML = state.models.map(m =>
    `<button type="button" class="secondary" onclick="useModel('${escapeHtml(m.start)}','${escapeHtml(m.end)}'${m.who ? `,'${escapeHtml(m.who)}'` : ""})">${escapeHtml(m.name)} ${escapeHtml(m.start)}–${escapeHtml(m.end)}</button>`).join("");
  const current = $("mdPick").value;
  $("mdPick").innerHTML = `<option value="">+ Nouveau modèle</option>` + state.models.map(m => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`).join("");
  $("mdPick").value = state.models.some(m => m.id === current) ? current : "";
  const who = $("mdWho").value;
  $("mdWho").innerHTML = `<option value="">Au choix</option><option value="parent1Name">${escapeHtml(state.settings.parent1Name)}</option><option value="parent2Name">${escapeHtml(state.settings.parent2Name)}</option>`;
  $("mdWho").value = who;
}

function restoreModels() {
  const ids = new Set(DEFAULT_MODELS.map(m => m.id));
  state.models = [...DEFAULT_MODELS.map(m => ({ ...m })), ...state.models.filter(m => !ids.has(m.id))];
  persist();
  fillModelForm();
  notify("Modèles d'origine rétablis.");
}

function fillModelForm() {
  const m = state.models.find(x => x.id === $("mdPick").value) || {};
  $("mdName").value = m.name || "";
  $("mdStart").value = m.start || "";
  $("mdEnd").value = m.end || "";
  $("mdWho").value = m.who || "";
}

function saveModel() {
  const data = { name: $("mdName").value.trim(), start: $("mdStart").value, end: $("mdEnd").value, who: $("mdWho").value };
  if (!data.name || !data.start || !data.end) { notify("Renseignez le nom et les heures du modèle.", "warn"); return; }
  const m = state.models.find(x => x.id === $("mdPick").value);
  const id = m ? m.id : uuid();
  if (m) Object.assign(m, data);
  else state.models.push({ id, ...data });
  persist();
  $("mdPick").value = id;
  notify("Modèle enregistré.");
}

function deleteModel() {
  const m = state.models.find(x => x.id === $("mdPick").value);
  if (!m || !confirm(`Supprimer le modèle « ${m.name} » ?`)) return;
  state.models = state.models.filter(x => x.id !== m.id);
  persist();
  fillModelForm();
}
