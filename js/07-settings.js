/* Réglages : noms des parents, paramètres crèche et trajets — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
function syncParentSelects() {
  const p1 = state.settings.parent1Name || "Benjamin";
  const p2 = state.settings.parent2Name || "Noémie";
  const child = state.settings.childName || "Élise";

  $("headerSubtitle").textContent = `Organisation familiale (${p1}, ${p2} & ${child})`;
  $("legendP1").textContent = p1;
  $("legendP2").textContent = p2;

  [$("parent"), $("importParent")].forEach(sel => {
    const cur = sel.value;
    sel.innerHTML = `<option value="${escapeHtml(p1)}">${escapeHtml(p1)}</option><option value="${escapeHtml(p2)}">${escapeHtml(p2)}</option>`;
    if (cur === p1 || cur === p2) sel.value = cur;
  });

  const fCur = $("shiftFilter").value;
  $("shiftFilter").innerHTML = `<option value="all">Tous les parents</option><option value="${escapeHtml(p1)}">${escapeHtml(p1)}</option><option value="${escapeHtml(p2)}">${escapeHtml(p2)}</option>`;
  if (["all", p1, p2].includes(fCur)) $("shiftFilter").value = fCur;
}

function refreshParentFoldTitles() {
  const t1 = $("foldP1Title"), t2 = $("foldP2Title");
  if (t1) t1.textContent = ($("parent1Name").value || "").trim() || "Benjamin";
  if (t2) t2.textContent = ($("parent2Name").value || "").trim() || "Noémie";
}
$("parent1Name").addEventListener("input", refreshParentFoldTitles);
$("parent2Name").addEventListener("input", refreshParentFoldTitles);

function loadSettingsUI() {
  for (const [k, v] of Object.entries(state.settings)) {
    if ($(k)) $(k).value = v;
  }
  syncParentSelects();
  refreshParentFoldTitles();
}

$("saveSettings").onclick = () => {
  const oldP1 = state.settings.parent1Name;
  const oldP2 = state.settings.parent2Name;
  for (const k of Object.keys(state.settings)) {
    if ($(k)) state.settings[k] = $(k).value;
  }
  const newP1 = state.settings.parent1Name.trim() || "Benjamin";
  const newP2 = state.settings.parent2Name.trim() || "Noémie";
  state.settings.parent1Name = newP1;
  state.settings.parent2Name = newP2;

  if (oldP1 !== newP1 || oldP2 !== newP2) {
    state.shifts.forEach(s => {
      if (s.parent === oldP1) s.parent = newP1;
      else if (s.parent === oldP2) s.parent = newP2;
    });
    state.slots.forEach(s => {
      if (s.dropoff === oldP1) s.dropoff = newP1;
      else if (s.dropoff === oldP2) s.dropoff = newP2;
      if (s.pickup === oldP1) s.pickup = newP1;
      else if (s.pickup === oldP2) s.pickup = newP2;
    });
  }
  syncParentSelects();
  persist();
  notify("Paramètres enregistrés.");
};
