/* Besoin de garde : travail du jour, trajets, récupération, calcul automatique des créneaux — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
function workForDay(parent, date) {
  const prev = addDaysIso(date, -1);
  const intervals = [];
  let nightEnded = false;

  for (const s of state.shifts) {
    if (s.parent !== parent || s.type !== "Travail" || !s.start || !s.end) continue;
    const a = minutesOf(s.start), b = minutesOf(s.end);
    if (a == null || b == null) continue;

    if (s.date === date) {
      if (b > a) intervals.push({ start: a, end: b, night: false });
      else intervals.push({ start: a, end: 1440, night: true });
    }
    if (s.date === prev && b <= a) {
      intervals.push({ start: 0, end: b, night: true });
      nightEnded = true;
    }
  }
  if (!intervals.length) return null;
  return {
    start: Math.min(...intervals.map(x => x.start)),
    end: Math.max(...intervals.map(x => x.end)),
    nightEnded
  };
}

function commuteSetting(parent, direction) {
  const isP1 = parent === (state.settings.parent1Name || "Benjamin");
  const key = (direction === "toWork" ? "nurseryToWork" : "workToNursery") + (isP1 ? "Benjamin" : "Noemie");
  return Math.max(0, Number(state.settings[key] ?? 20));
}

function recoveryEnd(parent, date, work) {
  if (!work?.nightEnded) return 0;
  const prevIso = addDaysIso(date, -1);
  const night = state.shifts.find(s =>
    s.parent === parent && s.type === "Travail" && s.date === prevIso && s.start && s.end && minutesOf(s.end) <= minutesOf(s.start)
  );
  if (!night) return 0;
  const isP1 = parent === (state.settings.parent1Name || "Benjamin");
  const recHours = Number(state.settings[isP1 ? "recoveryBenjamin" : "recoveryNoemie"]) || 0;
  return minutesOf(night.end) + Math.max(0, recHours) * 60;
}

function computeNeedForDate(date) {
  const p1 = state.settings.parent1Name || "Benjamin";
  const p2 = state.settings.parent2Name || "Noémie";
  const open = minutesOf(state.settings.nurseryOpen) ?? 450;
  const close = minutesOf(state.settings.nurseryClose) ?? 1110;
  const homeToNursery = Number(state.settings.homeToNursery) || 15;
  const buffer = Number(state.settings.transmissionBuffer) || 20;
  const minDur = Number(state.settings.minDuration) || 0;
  const dressing = Number(state.settings.dressingMinutes) || 0;

  const w1 = workForDay(p1, date);
  const w2 = workForDay(p2, date);

  if (!w1 && !w2) return null;

  let dropParent, pickupParent, rawArrival, rawDeparture;
  const conflicts = [];

  if (w1 && w2) {
    const candidates = [{ name: p1, work: w1 }, { name: p2, work: w2 }];
    const dropCandidates = candidates.map(x => {
      const rec = recoveryEnd(x.name, date, x.work);
      const earliestDrop = rec > 0 ? rec + homeToNursery : 0;
      const latestDrop = x.work.start - dressing - commuteSetting(x.name, "toWork");
      return { ...x, latestDrop, earliestDrop };
    }).sort((a, b) => b.latestDrop - a.latestDrop);

    dropParent = dropCandidates[0];
    rawArrival = dropParent.latestDrop;

    const pickupCandidates = candidates.map(x => {
      const endWithWork = x.work.end + buffer + dressing + commuteSetting(x.name, "toNursery");
      const endWithRec = recoveryEnd(x.name, date, x.work) + homeToNursery;
      return { ...x, earliestPickup: Math.max(endWithWork, endWithRec) };
    }).sort((a, b) => a.earliestPickup - b.earliestPickup);

    pickupParent = pickupCandidates[0];
    rawDeparture = pickupParent.earliestPickup;
  } else {
    const working = w1 ? { name: p1, work: w1 } : { name: p2, work: w2 };
    const offName = w1 ? p2 : p1;
    const offNightWork = workForDay(offName, date);
    const offRecEnd = recoveryEnd(offName, date, offNightWork);

    if (offRecEnd > 0) {
      dropParent = { name: working.name };
      pickupParent = { name: offName };
      rawArrival = Math.max(open, working.work.start - dressing - commuteSetting(working.name, "toWork"));
      rawDeparture = Math.min(offRecEnd + homeToNursery, working.work.end + buffer + dressing + commuteSetting(working.name, "toNursery"));
    } else {
      return null;
    }
  }

  if (rawDeparture <= rawArrival) return null;

  if (rawArrival < open) conflicts.push(`Arrivée souhaitée (${timeOf(rawArrival)}) avant l'ouverture (${state.settings.nurseryOpen})`);
  if (rawDeparture > close) conflicts.push(`Départ souhaité (${timeOf(rawDeparture)}) après la fermeture (${state.settings.nurseryClose})`);

  const arrival = Math.max(open, rawArrival);
  let departure = Math.min(close, rawDeparture);

  if (departure - arrival < minDur && arrival + minDur <= close) {
    departure = arrival + minDur;
  }
  if (departure <= arrival) {
    return null;
  }

  return {
    date,
    theoreticalArrival: timeOf(arrival),
    theoreticalDeparture: timeOf(departure),
    arrival: timeOf(arrival),
    departure: timeOf(departure),
    confirmedArrival: "",
    confirmedDeparture: "",
    dropoff: dropParent.name,
    pickup: pickupParent.name,
    status: "todo",
    conflicts,
    autoGenerated: true
  };
}

function runAutoPlan() {
  const [y, m] = activeCalendarMonth.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  let created = 0, updated = 0, preserved = 0;

  for (let d = 1; d <= daysInMonth; d++) {
    const dateObj = new Date(y, m - 1, d);
    const dow = dateObj.getDay();
    if (dow === 0 || dow === 6) continue;
    const date = isoDate(dateObj);

    const existingIdx = state.slots.findIndex(s => s.date === date);
    const proposal = closureReason(date) ? null : computeNeedForDate(date);

    if (existingIdx !== -1) {
      const existing = state.slots[existingIdx];
      if (existing.status === "reserved" || existing.status === "change" || existing.status === "cancelled" || !existing.autoGenerated) {
        preserved++;
        continue;
      }
      if (proposal) {
        state.slots[existingIdx] = { ...existing, ...proposal };
        updated++;
      } else {
        state.slots.splice(existingIdx, 1);
      }
      continue;
    }

    if (proposal) {
      state.slots.push({ id: uuid(), ...proposal });
      created++;
    }
  }

  persist();
  const box = $("autoSummary");
  if (box) {
    box.classList.remove("hidden");
    box.textContent = `${created} créé(s), ${updated} mis à jour sur ${activeCalendarMonth}${preserved ? ` (${preserved} réservation(s) confirmée(s)/manuelle(s) conservée(s))` : ""}.`;
  }
  notify(`${created + updated} créneau(x) calculé(s) sur ${activeCalendarMonth}.`);
}

$("autoPlan").onclick = runAutoPlan;

$("clearDrafts").onclick = () => {
  state.slots = state.slots.filter(s => !(s.autoGenerated && s.status === "todo"));
  persist();
  notify("Propositions non réservées supprimées.");
};
