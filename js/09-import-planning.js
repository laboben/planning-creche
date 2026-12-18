/* Import de plannings Excel / CSV (mappage des colonnes, préréglages) — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
let pendingImportRows = [];
let pendingHeaders = [];

function renderImportPresets() {
  const sel = $("importPreset");
  sel.innerHTML = `<option value="auto">Détection automatique</option>` +
    state.importPresets.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
}

function parseCsvFallback(text) {
  const sep = text.includes(";") ? ";" : ",";
  return text.split(/\r?\n/).filter(l => l.trim() !== "").map(line =>
    line.split(sep).map(cell => cell.replace(/^"|"$/g, "").trim())
  );
}

$("planningFile").onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    let rows = [];
    if (file.name.toLowerCase().endsWith(".csv")) {
      const txt = await file.text();
      rows = parseCsvFallback(txt);
    } else {
      const XLSXLib = await ensureXLSX();
      const buf = await file.arrayBuffer();
      const wb = XLSXLib.read(buf, { type: "array", cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      rows = XLSXLib.utils.sheet_to_json(ws, { header: 1, defval: "" });
    }
    if (rows.length < 2) {
      notify("Le fichier est vide ou ne contient pas d'en-têtes.", "err");
      return;
    }
    pendingHeaders = rows[0].map((h, i) => String(h || `Colonne ${i + 1}`).trim());
    pendingImportRows = rows.slice(1).filter(r => r.some(cell => String(cell).trim() !== ""));

    populateMappingSelects();
    autoDetectMapping();
    $("importMappingBox").classList.remove("hidden");
    refreshImportPreview();
  } catch (err) {
    notify("Erreur lors de la lecture du fichier : " + err.message, "err");
  }
};

function populateMappingSelects() {
  const opts = `<option value="-1">— Ignorer —</option>` +
    pendingHeaders.map((h, i) => `<option value="${i}">${escapeHtml(h)}</option>`).join("");
  ["mapDate", "mapStart", "mapEnd", "mapType", "mapParent", "mapNote"].forEach(id => {
    $(id).innerHTML = opts;
  });
}

function autoDetectMapping() {
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  pendingHeaders.forEach((h, i) => {
    const n = norm(h);
    if (n.includes("date") || n.includes("jour")) $("mapDate").value = i;
    else if (n.includes("debut") || n.includes("start") || n.includes("arrivee")) $("mapStart").value = i;
    else if (n.includes("fin") || n.includes("end") || n.includes("depart")) $("mapEnd").value = i;
    else if (n.includes("type") || n.includes("poste") || n.includes("statut") || n.includes("code")) $("mapType").value = i;
    else if (n.includes("parent") || n.includes("nom") || n.includes("agent")) $("mapParent").value = i;
    else if (n.includes("lieu") || n.includes("note") || n.includes("remarque") || n.includes("service")) $("mapNote").value = i;
  });
}

function saveImportPreset() {
  const name = $("presetName").value.trim();
  if (!name) {
    notify("Indiquez un nom pour mémoriser ce format.", "warn");
    return;
  }
  state.importPresets.push({
    id: uuid(),
    name,
    mapping: {
      date: $("mapDate").value,
      start: $("mapStart").value,
      end: $("mapEnd").value,
      type: $("mapType").value,
      parent: $("mapParent").value,
      note: $("mapNote").value
    }
  });
  persist();
  renderImportPresets();
  notify(`Format "${name}" mémorisé.`);
}

function applyImportPreset(presetId) {
  if (presetId === "auto") {
    autoDetectMapping();
    refreshImportPreview();
    return;
  }
  const p = state.importPresets.find(x => x.id === presetId);
  if (!p) return;
  $("mapDate").value = p.mapping.date;
  $("mapStart").value = p.mapping.start;
  $("mapEnd").value = p.mapping.end;
  $("mapType").value = p.mapping.type;
  $("mapParent").value = p.mapping.parent;
  $("mapNote").value = p.mapping.note;
  refreshImportPreview();
}

function parseExcelDate(val) {
  if (val instanceof Date && !isNaN(val)) return isoDate(val);
  if (typeof val === "number" && val > 20000) {
    const d = new Date(Math.round((val - 25569) * 86400 * 1000));
    return isoDate(d);
  }
  const s = String(val || "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const fr = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/);
  if (fr) {
    const y = fr[3].length === 2 ? "20" + fr[3] : fr[3];
    return `${y}-${fr[2].padStart(2, '0')}-${fr[1].padStart(2, '0')}`;
  }
  return null;
}

function parseExcelTime(val) {
  if (val instanceof Date && !isNaN(val)) {
    return `${String(val.getHours()).padStart(2,'0')}:${String(val.getMinutes()).padStart(2,'0')}`;
  }
  if (typeof val === "number" && val >= 0 && val < 1) {
    const totalMins = Math.round(val * 1440);
    return timeOf(totalMins);
  }
  const s = String(val || "").trim().toLowerCase().replace("h", ":");
  const m = s.match(/^(\d{1,2}):(\d{1,2})/);
  if (m) return `${m[1].padStart(2, '0')}:${m[2].padStart(2, '0')}`;
  return "";
}

function normalizeShiftType(rawType, start, end) {
  const t = String(rawType || "").trim().toLowerCase();
  if (t.includes("repos") || t === "r" || t === "rh") return "Repos";
  if (t.includes("conge") || t.includes("congé") || t === "ca" || t === "rtt") return "Congé";
  if (t.includes("abs") || t.includes("maladie")) return "Absence";
  if (start && end) return "Travail";
  if (t) return "Travail";
  return "Autre";
}

function buildParsedImportList() {
  const iDate = Number($("mapDate").value);
  const iStart = Number($("mapStart").value);
  const iEnd = Number($("mapEnd").value);
  const iType = Number($("mapType").value);
  const iParent = Number($("mapParent").value);
  const iNote = Number($("mapNote").value);
  const defaultParent = $("importParent").value;

  return pendingImportRows.map((row, idx) => {
    const date = iDate >= 0 ? parseExcelDate(row[iDate]) : null;
    const start = iStart >= 0 ? parseExcelTime(row[iStart]) : "";
    const end = iEnd >= 0 ? parseExcelTime(row[iEnd]) : "";
    const rawType = iType >= 0 ? row[iType] : "";
    const type = normalizeShiftType(rawType, start, end);
    const parentRaw = iParent >= 0 ? String(row[iParent] || "").trim() : "";
    const parent = parentRaw || defaultParent;
    const note = iNote >= 0 ? String(row[iNote] || "").trim() : (rawType && type === "Travail" ? String(rawType).trim() : "");

    const isDuplicate = date && state.shifts.some(s =>
      s.parent === parent && s.date === date && s.type === type && (s.start || "") === start && (s.end || "") === end
    );

    return { line: idx + 2, date, parent, type, start, end, note, valid: Boolean(date), isDuplicate };
  });
}

function refreshImportPreview() {
  const parsed = buildParsedImportList();
  const validCount = parsed.filter(x => x.valid && !x.isDuplicate).length;
  const dupCount = parsed.filter(x => x.isDuplicate).length;
  const errCount = parsed.filter(x => !x.valid).length;

  $("importStats").innerHTML = `<strong>${validCount}</strong> nouveau(x) poste(s) prêt(s) · <strong>${dupCount}</strong> doublon(s) ignoré(s) · <strong>${errCount}</strong> ligne(s) sans date valide.`;

  const sample = parsed.slice(0, 12);
  $("importPreviewTable").innerHTML = `<table>
    <thead><tr><th>Ligne</th><th>Parent</th><th>Date</th><th>Type</th><th>Horaires</th><th>Note</th><th>État</th></tr></thead>
    <tbody>
      ${sample.map(r => `<tr>
        <td>${r.line}</td>
        <td>${escapeHtml(r.parent)}</td>
        <td>${r.date || '<span style="color:#922e2e">Invalide</span>'}</td>
        <td>${escapeHtml(r.type)}</td>
        <td>${r.start && r.end ? `${r.start}–${r.end}` : "—"}</td>
        <td>${escapeHtml(r.note)}</td>
        <td>${!r.valid ? '<span class="pill issue">Erreur</span>' : r.isDuplicate ? '<span class="pill todo">Doublon</span>' : '<span class="pill reserved">OK</span>'}</td>
      </tr>`).join("")}
    </tbody>
  </table>`;
}

function confirmPlanningImport() {
  const parsed = buildParsedImportList().filter(x => x.valid && !x.isDuplicate);
  if (!parsed.length) {
    notify("Aucun nouveau poste valide à importer.", "warn");
    return;
  }
  parsed.forEach(r => {
    state.shifts.push({
      id: uuid(),
      parent: r.parent,
      date: r.date,
      type: r.type,
      start: r.start,
      end: r.end,
      note: r.note
    });
  });
  activeCalendarMonth = parsed[0].date.slice(0, 7);
  cancelPlanningImport();
  persist();
  notify(`${parsed.length} poste(s) importé(s) avec succès.`);
}

function cancelPlanningImport() {
  pendingImportRows = [];
  pendingHeaders = [];
  $("planningFile").value = "";
  $("importMappingBox").classList.add("hidden");
}
