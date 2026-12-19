/* Événements : rendez-vous, vacances, loisirs… affichés dans le calendrier SANS effet sur les besoins de garde — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
// Ces événements sont volontairement isolés : ni computeNeedForDate(), ni le calcul automatique,
// ni les alertes de fermeture ne les lisent. Ils servent uniquement à l'organisation de la famille.

const EVENT_CATEGORIES = {
  rdv: { emoji: "📌", label: "Rendez-vous" },
  loisir: { emoji: "🎉", label: "Loisir / sortie" },
  vacances: { emoji: "🏖️", label: "Vacances / congés famille" },
  autre: { emoji: "🗓️", label: "Autre" }
};

let editingEventId = null;
let showPastEvents = false;

function eventCategory(e) {
  return EVENT_CATEGORIES[e.category] || EVENT_CATEGORIES.autre;
}
function eventWhoLabel(e) {
  if (e.who === "p1") return state.settings.parent1Name || "Benjamin";
  if (e.who === "p2") return state.settings.parent2Name || "Noémie";
  return "Famille";
}
function eventLastDate(e) {
  return e.endDate && e.endDate > e.date ? e.endDate : e.date;
}
function eventIsTimed(e) {
  return !e.allDay && !!e.start && eventLastDate(e) === e.date;
}
function eventTimeText(e) {
  return eventIsTimed(e) ? `${e.start}${e.end ? "–" + e.end : ""}` : "";
}
// Événements qui tombent un jour donné (multi-jours inclus), triés : journée entière d'abord, puis par heure
function eventsOnDate(iso) {
  return (state.events || [])
    .filter(e => e.date <= iso && eventLastDate(e) >= iso)
    .sort((a, b) => (eventIsTimed(a) ? a.start : "") .localeCompare(eventIsTimed(b) ? b.start : "") || String(a.title).localeCompare(String(b.title)));
}
function eventTooltip(e) {
  const range = eventLastDate(e) !== e.date ? ` (du ${fmtPeriodDate(e.date, false)} au ${fmtPeriodDate(eventLastDate(e), true)})` : "";
  return `${eventCategory(e).label} · ${eventWhoLabel(e)} : ${e.title}${range}${eventTimeText(e) ? " " + eventTimeText(e) : ""}${e.note ? " — " + e.note : ""}`;
}

// ===== Affichage dans le calendrier =====
function eventBadgeMonth(e) {
  const cat = eventCategory(e);
  const time = eventTimeText(e);
  const sub = eventIsTimed(e) ? e.start : e.title;
  return `<div class="cal-badge event" title="${escapeHtml(eventTooltip(e))}"><span class="t-full">${cat.emoji} ${time ? escapeHtml(e.start) + " " : ""}${escapeHtml(e.title)}</span><span class="t-short">${cat.emoji}<span class="ev-sub">${escapeHtml(sub)}</span></span></div>`;
}
function eventBlockWeek(e) {
  const cat = eventCategory(e);
  const time = eventTimeText(e);
  const multi = eventLastDate(e) !== e.date ? `<br><small>du ${escapeHtml(fmtPeriodDate(e.date, false))} au ${escapeHtml(fmtPeriodDate(eventLastDate(e), true))}</small>` : "";
  return `<div class="week-block event"><strong>${cat.emoji} ${escapeHtml(e.title)}</strong><br>${escapeHtml(eventWhoLabel(e))}${time ? " · " + escapeHtml(time) : ""}${multi}${e.note ? `<br><small>${escapeHtml(e.note)}</small>` : ""}</div>`;
}

// ===== Formulaire =====
function toggleEventTimes() {
  const off = $("evAllDay").checked;
  document.querySelectorAll(".ev-time").forEach(el => el.classList.toggle("hidden", off));
}
$("evAllDay").onchange = toggleEventTimes;

function resetEventForm() {
  editingEventId = null;
  $("evTitle").value = "";
  $("evCategory").value = "rdv";
  $("evWho").value = "all";
  $("evEndDate").value = "";
  $("evAllDay").checked = false;
  $("evStart").value = "";
  $("evEnd").value = "";
  $("evNote").value = "";
  $("evSave").textContent = "Ajouter l'événement";
  $("evCancel").classList.add("hidden");
  toggleEventTimes();
}

$("evSave").onclick = () => {
  const title = $("evTitle").value.trim();
  const date = $("evDate").value;
  const endDate = $("evEndDate").value;
  if (!title) { notify("Donnez un titre à l'événement.", "warn"); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { notify("Veuillez sélectionner une date valide.", "warn"); return; }
  if (endDate && endDate < date) { notify("La date de fin doit être après la date de début.", "warn"); return; }

  const allDay = $("evAllDay").checked || !$("evStart").value;
  const ev = {
    id: editingEventId || uuid(),
    title,
    category: $("evCategory").value,
    who: $("evWho").value,
    date,
    endDate: endDate && endDate > date ? endDate : "",
    allDay,
    start: allDay ? "" : $("evStart").value,
    end: allDay ? "" : $("evEnd").value,
    note: $("evNote").value.trim()
  };
  state.events = state.events || [];
  if (editingEventId) {
    state.events = state.events.map(x => (x.id === editingEventId ? ev : x));
  } else {
    state.events.push(ev);
  }
  const wasEditing = !!editingEventId;
  activeCalendarMonth = date.slice(0, 7);
  resetEventForm();
  persist();
  notify(wasEditing ? "Événement modifié." : "Événement enregistré.");
};

$("evCancel").onclick = resetEventForm;

function openEventsForm() {
  switchTab("plannings");
  $("eventsFold").open = true;
}

function editEvent(id) {
  const e = (state.events || []).find(x => x.id === id);
  if (!e) return;
  if ($("quickAdd").open) $("quickAdd").close();
  openEventsForm();
  editingEventId = id;
  $("evTitle").value = e.title;
  $("evCategory").value = e.category || "autre";
  $("evWho").value = e.who || "all";
  $("evDate").value = e.date;
  $("evEndDate").value = e.endDate || "";
  $("evAllDay").checked = !!e.allDay;
  $("evStart").value = e.start || "";
  $("evEnd").value = e.end || "";
  $("evNote").value = e.note || "";
  $("evSave").textContent = "Enregistrer les modifications";
  $("evCancel").classList.remove("hidden");
  toggleEventTimes();
  $("eventsFold").scrollIntoView({ behavior: "smooth", block: "start" });
}

function deleteEvent(id) {
  state.events = (state.events || []).filter(x => x.id !== id);
  if (editingEventId === id) resetEventForm();
  persist();
  if ($("quickAdd").open) drawQuickList();
  notify("Événement supprimé.");
}

// Depuis la fenêtre d'un jour du calendrier
function newEventOnDay() {
  const d = quickDate;
  $("quickAdd").close();
  resetEventForm();
  openEventsForm();
  $("evDate").value = d;
  $("eventsFold").scrollIntoView({ behavior: "smooth", block: "start" });
  $("evTitle").focus({ preventScroll: true });
}

function drawQuickEvents() {
  const list = eventsOnDate(quickDate);
  $("quickEvents").innerHTML = list.map(e =>
    `<div class="entry"><span>${eventCategory(e).emoji} ${escapeHtml(e.title)}${eventTimeText(e) ? " · " + escapeHtml(eventTimeText(e)) : ""}</span><span><button type="button" class="secondary small" onclick="editEvent('${e.id}')">Modifier</button> <button type="button" class="danger small" onclick="deleteEvent('${e.id}')">X</button></span></div>`
  ).join("");
}

// ===== Liste =====
function renderEvents() {
  // Liste « Pour qui ? » avec les prénoms actuels (la sélection est conservée)
  const who = $("evWho");
  const keep = who.value || "all";
  who.innerHTML = `<option value="all">Toute la famille</option><option value="p1">${escapeHtml(state.settings.parent1Name || "Benjamin")}</option><option value="p2">${escapeHtml(state.settings.parent2Name || "Noémie")}</option>`;
  who.value = keep;

  const todayIso = isoDate(new Date());
  const all = (state.events || []).slice();
  const upcoming = all.filter(e => eventLastDate(e) >= todayIso).sort((a, b) => a.date.localeCompare(b.date));
  const past = all.filter(e => eventLastDate(e) < todayIso).sort((a, b) => b.date.localeCompare(a.date));
  const shown = showPastEvents ? upcoming.concat(past) : upcoming;

  $("evHint").textContent = upcoming.length
    ? `${upcoming.length} à venir · sans effet sur les besoins de garde`
    : "Rendez-vous, vacances, loisirs · sans effet sur les besoins de garde";

  $("evList").innerHTML = shown.map(e => {
    const dt = new Date(e.date + "T12:00:00");
    const dow = dt.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "");
    const mon = dt.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "");
    const cat = eventCategory(e);
    const multi = eventLastDate(e) !== e.date;
    const when = multi
      ? `📅 ${fmtPeriodDate(e.date, false)} → ${fmtPeriodDate(eventLastDate(e), true)}`
      : (eventIsTimed(e) ? `🕒 ${eventTimeText(e)}` : "📅 Journée entière");
    const isPast = eventLastDate(e) < todayIso;
    const whoCls = e.who === "p1" ? " ben" : e.who === "p2" ? " noe" : "";
    return `<article class="entry dl-entry st-event${isPast ? " is-past" : ""}">
      <div class="dl-tile" aria-hidden="true"><span class="dl-dow">${dow}</span><strong>${dt.getDate()}</strong><span class="dl-mon">${mon}</span></div>
      <div class="dl-main">
        <div class="dl-head"><div><span class="dl-lbl">${escapeHtml(cat.label)}</span><h3>${cat.emoji} ${escapeHtml(e.title)}</h3></div></div>
        <div class="dl-weeks"><span class="wk${whoCls}">${escapeHtml(eventWhoLabel(e))}</span><span class="wk wk-when">${escapeHtml(when)}</span></div>
        ${e.note ? `<p>${escapeHtml(e.note)}</p>` : ""}
      </div>
      <div class="dl-actions actions">
        <button type="button" class="secondary small" onclick="editEvent('${e.id}')">Modifier</button>
        <button type="button" class="danger small" onclick="deleteEvent('${e.id}')" aria-label="Supprimer l'événement">X</button>
      </div>
    </article>`;
  }).join("") || `<p class="sub">Aucun événement à venir.</p>`;

  const pastBtn = $("evTogglePast");
  pastBtn.classList.toggle("hidden", !past.length);
  pastBtn.textContent = showPastEvents ? "Masquer les événements passés" : `Afficher les événements passés (${past.length})`;
}

$("evTogglePast").onclick = () => { showPastEvents = !showPastEvents; renderEvents(); };
$("evDate").value = isoDate(new Date());
