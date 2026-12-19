/* Saisie rapide d'un poste depuis le calendrier — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
let quickDate = "";

function drawQuickList() {
  drawQuickEvents();
  $("quickList").innerHTML = state.shifts.filter(x => x.date === quickDate).map(x =>
    `<div class="entry"><span>${escapeHtml(x.parent)} ${escapeHtml(x.start || x.type)}${x.end ? "–" + escapeHtml(x.end) : ""}</span><span><button type="button" class="secondary small" onclick="editShift('${x.id}')">Modifier</button> <button type="button" class="danger small" onclick="deleteShift('${x.id}');drawQuickList()">Supprimer</button></span></div>`).join("");
}

function quickShift(model) {
  const parent = $("quickParent").value;
  model.click();
  if (!model.getAttribute("onclick").includes("Name")) $("parent").value = parent;
  const who = $("parent").value;
  if (state.shifts.some(x => x.date === quickDate && x.parent === who && x.start === $("shiftStart").value)) {
    notify("Ce poste est déjà saisi.", "warn");
    return;
  }
  $("shiftDate").value = quickDate;
  $("addShift").click();
  $("quickParent").value = who;
  drawQuickList();
}

document.addEventListener("click", e => {
  const cell = e.target.closest("[data-date]");
  if (!cell) return;
  quickDate = cell.dataset.date;
  $("quickTitle").textContent = new Date(quickDate + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  $("quickParent").innerHTML = $("parent").innerHTML;
  $("quickModels").innerHTML = "";
  document.querySelectorAll('[onclick^="useModel"]').forEach(model => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "small";
    b.textContent = model.textContent;
    b.onclick = () => quickShift(model);
    $("quickModels").appendChild(b);
  });
  drawQuickList();
  $("quickAdd").showModal();
});
