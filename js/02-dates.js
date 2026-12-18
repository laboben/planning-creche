/* Dates et heures : semaines ISO, périodes de réservation, calculs en minutes — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
// Période de réservation couverte par une date butoir (semaines ISO -> dates réelles)
function isoWeekMonday(year, week) {
  const jan4 = new Date(Date.UTC(year, 0, 4, 12));
  const dow = jan4.getUTCDay() || 7;
  return new Date(jan4.getTime() + ((1 - dow) + (week - 1) * 7) * 86400000);
}
function deadlinePeriods(dl) {
  const weeks = Array.isArray(dl.weeks) ? dl.weeks.filter(n => n >= 1 && n <= 53) : [];
  if (!weeks.length) return null;
  let year = Number(dl.year) || Number(String(dl.deadlineDate || "").slice(0, 4)) || new Date().getFullYear();
  const items = []; let prev = null;
  for (const w of weeks) { if (prev !== null && w < prev) year++; items.push({ w, y: year }); prev = w; }
  const ranges = [];
  for (const it of items) {
    const last = ranges[ranges.length - 1];
    const follows = last && ((it.y === last.endY && it.w === last.endW + 1) || (it.y === last.endY + 1 && it.w === 1 && last.endW >= 52));
    if (follows) { last.endW = it.w; last.endY = it.y; }
    else ranges.push({ startW: it.w, startY: it.y, endW: it.w, endY: it.y });
  }
  return ranges.map(r => {
    const start = isoWeekMonday(r.startY, r.startW);
    const end = new Date(isoWeekMonday(r.endY, r.endW).getTime() + 6 * 86400000);
    return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10),
             weeks: r.startW === r.endW ? `S${r.startW}` : `S${r.startW}–S${r.endW}` };
  });
}
function fmtPeriodDate(iso, withYear) {
  const o = { day: "numeric", month: "short" };
  if (withYear) o.year = "numeric";
  return new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", o).replace(/^1 /, "1er ");
}
// "4 janv. → 31 janv. 2027" (année affichée si elle change ou à la fin)
function periodShort(p) {
  const sameYear = p.start.slice(0, 4) === p.end.slice(0, 4);
  return `${fmtPeriodDate(p.start, !sameYear)} → ${fmtPeriodDate(p.end, true)}`;
}
// "du 4 janv. au 31 janv. 2027" (plusieurs périodes séparées par « et »)
function deadlinePeriodText(dl) {
  const ps = deadlinePeriods(dl);
  if (!ps) return String(dl.weeksLabel || "");
  return ps.map(p => {
    const sameYear = p.start.slice(0, 4) === p.end.slice(0, 4);
    return `du ${fmtPeriodDate(p.start, !sameYear)} au ${fmtPeriodDate(p.end, true)}`;
  }).join(" et ");
}
function deadlineChipsHtml(dl) {
  const ps = deadlinePeriods(dl);
  if (!ps) {
    return String(dl.weeksLabel || "").split(/\s*[,;]\s*/).filter(Boolean).map(w => `<span class="wk">${escapeHtml(w)}</span>`).join("");
  }
  return ps.map(p => `<span class="wk wk-period" title="Semaine(s) ISO ${escapeHtml(p.weeks)}">📅 ${escapeHtml(periodShort(p))}</span>`).join("");
}

function getISOWeek(dateObj) {
  const d = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function getMondayOfWeek(dateObj) {
  const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
}

function minutesOf(t) {
  if (!t || !String(t).includes(":")) return null;
  const [h, m] = String(t).split(":").map(Number);
  return isNaN(h) || isNaN(m) ? null : h * 60 + m;
}

function timeOf(m) {
  m = Math.max(0, Math.min(1439, Math.round(m)));
  return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
}

function addDaysIso(iso, delta) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + delta);
  return isoDate(d);
}

function diffDaysFromToday(targetIso) {
  const t0 = new Date(isoDate(new Date()) + "T12:00:00");
  const t1 = new Date(targetIso + "T12:00:00");
  return Math.round((t1 - t0) / 86400000);
}
