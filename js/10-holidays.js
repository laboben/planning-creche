/* Jours fériés français (dont lundi de Pentecôte) et jours de fermeture de la crèche — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
// ===== Jours fériés français & jours de fermeture de la crèche =====
const _holidayCache = {};
function frenchHolidays(year) {
  if (_holidayCache[year]) return _holidayCache[year];
  // Pâques (algorithme de Meeus/Jones/Butcher)
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  const easter = Date.UTC(year, month - 1, day, 12);
  const plus = n => new Date(easter + n * 86400000).toISOString().slice(0, 10);
  const fixed = (mm, dd) => `${year}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
  const map = {};
  map[fixed(1, 1)] = "Jour de l'An";
  map[plus(1)] = "Lundi de Pâques";
  map[fixed(5, 1)] = "Fête du Travail";
  map[fixed(5, 8)] = "Victoire 1945";
  map[plus(39)] = "Ascension";
  map[plus(50)] = "Lundi de Pentecôte";
  map[fixed(7, 14)] = "Fête nationale";
  map[fixed(8, 15)] = "Assomption";
  map[fixed(11, 1)] = "Toussaint";
  map[fixed(11, 11)] = "Armistice 1918";
  map[fixed(12, 25)] = "Noël";
  _holidayCache[year] = map;
  return map;
}
function holidayName(iso) {
  return frenchHolidays(Number(String(iso).slice(0, 4)))[iso] || null;
}
// Raison de fermeture de la crèche pour une date (null si ouverte)
function closureReason(iso) {
  const dow = new Date(iso + "T12:00:00").getDay();
  if (dow === 0 || dow === 6) return "week-end";
  const h = holidayName(iso);
  if (h) return h;
  if ((state.closures || []).some(c => c.id === iso)) return "fermeture exceptionnelle";
  return null;
}
