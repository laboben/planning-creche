/* Calendrier (mensuel et hebdomadaire) et tableau de bord — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
function renderCalendar() {
  $("calendarMonthPicker").value = activeCalendarMonth;
  if (currentCalendarView === "month") renderMonthGrid();
  else renderWeekGrid();
}

function renderMonthGrid() {
  const [y, m] = activeCalendarMonth.split("-").map(Number);
  const firstDay = new Date(y, m - 1, 1);
  $("currentPeriodLabel").textContent = firstDay.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  const p1 = state.settings.parent1Name || "Benjamin";
  const headers = ["Sem.", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
  let html = headers.map(h => `<div class="cal-header-day">${h}</div>`).join("");

  const startOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(y, m - 1, 1 - startOffset);
  const daysInMonth = new Date(y, m, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const todayIso = isoDate(new Date());

  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    if (i % 7 === 0) {
      html += `<div class="cal-week-num">S${getISOWeek(cellDate)}</div>`;
    }
    const currIso = isoDate(cellDate);
    const inMonth = cellDate.getMonth() === (m - 1);
    const isToday = currIso === todayIso;

    const dayShifts = state.shifts.filter(s => s.date === currIso);
    const daySlots = state.slots.filter(s => s.date === currIso && s.status !== "cancelled");
    const dayDeadlines = state.deadlines.filter(d => d.deadlineDate === currIso);
    const hasConflict = daySlots.some(s => s.conflicts && s.conflicts.length > 0);

    const isEmptyDay = !dayDeadlines.length && !dayShifts.length && !daySlots.length;
    const cReason = closureReason(currIso);
    const cRelay = (state.relays || []).find(r => r.id === currIso)?.who;
    const needsOther = cReason && !cRelay && dayShifts.some(x => x.type === "Travail") && computeNeedForDate(currIso);
    const dow = cellDate.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "");
    html += `<div data-date="${currIso}" class="cal-day ${!inMonth ? 'other-month' : ''} ${isToday ? 'today' : ''} ${dayDeadlines.length ? 'has-deadline' : ''} ${(hasConflict || needsOther) ? 'has-conflict' : ''} ${isEmptyDay ? 'is-empty' : ''} ${cReason && cReason !== 'week-end' ? 'closed-day' : ''}">
      <div class="cal-date-row">
        <span class="cal-dow">${dow}</span><span class="cal-date-num">${cellDate.getDate()}</span>
      </div><div class="cal-items">`;

    if (cReason && cReason !== "week-end") {
      html += `<div class="cal-badge closed" title="Crèche fermée : ${escapeHtml(cReason)}"><span class="t-full">🚫 ${escapeHtml(cReason)}</span><span class="t-short">🚫</span></div>`;
    }
    if (cRelay) {
      html += `<div class="cal-badge creche" title="Relais : ${escapeHtml(cRelay)}"><span class="t-full">🤝 ${escapeHtml(cRelay)}</span><span class="t-short">🤝</span></div>`;
    }
    if (needsOther) {
      html += `<div class="cal-badge conflict" title="Crèche fermée (${escapeHtml(cReason)}) : trouver un autre moyen de garde"><span class="t-full">⚠️ Garde à trouver</span><span class="t-short">⚠️</span></div>`;
    }

    dayDeadlines.forEach(dl => {
      html += `<div class="cal-badge deadline" title="Échéance crèche : réservation ${escapeHtml(deadlinePeriodText(dl))}"><span class="t-full">⏰ Butoir ${escapeHtml(dl.weeksLabel)}</span><span class="t-short">⏰<br>${escapeHtml(dl.weeksLabel)}</span></div>`;
    });

    dayShifts.forEach(s => {
      const isP1 = s.parent === p1;
      const isRest = s.type !== "Travail";
      const cls = isRest ? "rest" : (isP1 ? "ben" : "noe");
      const tag = s.parent.slice(0, 1).toUpperCase();
      html += `<div class="cal-badge ${cls}" title="${escapeHtml(s.parent)} : ${escapeHtml(s.type)} ${s.start || ''}-${s.end || ''}"><span class="t-full">[${tag}] ${isRest ? escapeHtml(s.type) : `${s.start.slice(0,5)}–${s.end.slice(0,5)}`}</span><span class="t-short">${isRest ? escapeHtml(s.type) : `${s.start.slice(0,5)}<br>${s.end.slice(0,5)}`}</span></div>`;
    });

    daySlots.forEach(s => {
      html += `<div class="cal-badge creche" title="Crèche : ${s.arrival}–${s.departure}"><span class="t-full">👶 ${s.arrival}–${s.departure}</span><span class="t-short">👶${s.arrival}<br>${s.departure}</span></div>`;
      if (s.conflicts && s.conflicts.length) {
        html += `<div class="cal-badge conflict" title="${escapeHtml(s.conflicts.join(', '))}"><span class="t-full">⚠️ Alerte horaire</span><span class="t-short">⚠️</span></div>`;
      }
    });

    eventsOnDate(currIso).forEach(e => { html += eventBadgeMonth(e); });

    html += `</div></div>`;
  }
  $("calendarGrid").innerHTML = html;
}

function renderWeekGrid() {
  const weekNum = getISOWeek(activeWeekStart);
  const weekEnd = new Date(activeWeekStart.getFullYear(), activeWeekStart.getMonth(), activeWeekStart.getDate() + 6);
  $("currentPeriodLabel").textContent = `Semaine S${weekNum} (${activeWeekStart.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} – ${weekEnd.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })})`;

  const p1 = state.settings.parent1Name || "Benjamin";
  const todayIso = isoDate(new Date());
  let html = "";

  for (let i = 0; i < 7; i++) {
    const d = new Date(activeWeekStart.getFullYear(), activeWeekStart.getMonth(), activeWeekStart.getDate() + i);
    const currIso = isoDate(d);
    const dayShifts = state.shifts.filter(s => s.date === currIso);
    const daySlots = state.slots.filter(s => s.date === currIso && s.status !== "cancelled");
    const dayDeadlines = state.deadlines.filter(dl => dl.deadlineDate === currIso);

    html += `<div data-date="${currIso}" class="week-col ${currIso === todayIso ? 'today' : ''}">
      <div class="week-col-head">
        <span>${d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" })}</span>
        <small>${d.toLocaleDateString("fr-FR", { month: "short" })}</small>
      </div>`;

    const wReason = closureReason(currIso);
    const wRelay = (state.relays || []).find(r => r.id === currIso)?.who;
    if (wReason && wReason !== "week-end") html += `<div class="week-block rest"><strong>🚫 Crèche fermée</strong><br>${escapeHtml(wReason)}</div>`;
    if (wRelay) html += `<div class="week-block creche">🤝 Relais : ${escapeHtml(wRelay)}</div>`;
    if (wReason && !wRelay && dayShifts.some(x => x.type === "Travail") && computeNeedForDate(currIso)) {
      html += `<div class="week-block conflict"><strong>⚠️ Garde à trouver</strong><br>Crèche fermée (${escapeHtml(wReason)})</div>`;
    }

    dayDeadlines.forEach(dl => {
      html += `<div class="week-block deadline"><strong>⏰ Date butoir crèche</strong><br>${escapeHtml(dl.weeksLabel)}</div>`;
    });

    dayShifts.forEach(s => {
      const isRest = s.type !== "Travail";
      const cls = isRest ? "rest" : (s.parent === p1 ? "ben" : "noe");
      html += `<div class="week-block ${cls}">
        <strong>${escapeHtml(s.parent)}</strong> · ${escapeHtml(s.type)}<br>
        ${s.start && s.end ? `${s.start} → ${s.end}` : "Journée complète"}
        ${s.note ? `<br><small>${escapeHtml(s.note)}</small>` : ""}
      </div>`;
    });

    daySlots.forEach(s => {
      html += `<div class="week-block creche">
        <strong>👶 Crèche (${slotStatusMeta(s.status).label})</strong><br>
        ${s.arrival} → ${s.departure}<br>
        <small>Dépôt : ${escapeHtml(s.dropoff)} · Récup : ${escapeHtml(s.pickup)}</small>
      </div>`;
      if (s.conflicts && s.conflicts.length) {
        html += `<div class="week-block conflict">⚠️ ${escapeHtml(s.conflicts.join(" · "))}</div>`;
      }
    });

    const dayEvents = eventsOnDate(currIso);
    dayEvents.forEach(e => { html += eventBlockWeek(e); });

    if (!dayDeadlines.length && !dayShifts.length && !daySlots.length && !dayEvents.length) {
      html += `<small class="muted" style="margin-top:8px">Aucun événement</small>`;
    }
    html += `</div>`;
  }
  $("weekGrid").innerHTML = html;
}

function renderDashboard() {
  const monthShifts = state.shifts.filter(s => s.date.startsWith(activeCalendarMonth));
  const monthSlots = state.slots.filter(s => s.date.startsWith(activeCalendarMonth) && s.status !== "cancelled");
  const todoSlots = state.slots.filter(s => s.status === "todo" || s.status === "change");
  const conflictSlots = monthSlots.filter(s => s.conflicts && s.conflicts.length > 0);

  $("statShifts").textContent = monthShifts.length;
  $("statSlots").textContent = monthSlots.length;
  $("statTodo").textContent = todoSlots.length;
  $("statConflicts").textContent = conflictSlots.length;

  const alerts = [];

  state.deadlines
    .filter(d => d.status !== "done")
    .sort((a, b) => a.deadlineDate.localeCompare(b.deadlineDate))
    .slice(0, 3)
    .forEach(dl => {
      const diff = diffDaysFromToday(dl.deadlineDate);
      const dateStr = new Date(dl.deadlineDate + "T12:00:00").toLocaleDateString("fr-FR");
      if (diff < 0) {
        alerts.push(`<div class="note bad">🚨 <strong>Échéance crèche dépassée (${dateStr})</strong> : réservation pour la période <strong>${escapeHtml(deadlinePeriodText(dl))}</strong> en retard de ${Math.abs(diff)} jour(s).</div>`);
      } else if (diff === 0) {
        alerts.push(`<div class="note bad">⏰ <strong>Dernier jour aujourd'hui (${dateStr})</strong> pour valider la réservation <strong>${escapeHtml(deadlinePeriodText(dl))}</strong> !</div>`);
      } else if (diff <= 7) {
        alerts.push(`<div class="note warning">🔔 <strong>Échéance crèche dans ${diff} jour(s) (${dateStr})</strong> : lot <strong>${escapeHtml(deadlinePeriodText(dl))}</strong> à réserver.</div>`);
      } else {
        alerts.push(`<div class="note">📅 Prochaine échéance crèche le <strong>${dateStr}</strong> (dans ${diff} jours) pour la période <strong>${escapeHtml(deadlinePeriodText(dl))}</strong>.</div>`);
      }
    });

  if (!state.deadlines.length) {
    alerts.push(`<div class="note warning">ℹ️ Aucun échéancier annuel configuré. Importez le fichier Excel de la crèche dans l'onglet <strong>Échéancier Annuel</strong>.</div>`);
  }

  if (conflictSlots.length) {
    alerts.push(`<div class="note bad">⚠️ <strong>${conflictSlots.length} conflit(s) d'horaires crèche</strong> détecté(s) sur ${activeCalendarMonth} (dépassement ouverture/fermeture).</div>`);
  }

  $("alertsContainer").innerHTML = alerts.join("");
}
