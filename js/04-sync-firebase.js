/* Sauvegarde locale et synchronisation Firebase (fusion à trois voies) — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
const FB_CONFIG_KEY = "planningCrecheFirebaseConfig";
const FB_SESSION_KEY = "planningCrecheFirebaseSession";

const FB_DEFAULTS = { projectId: "planning-creche", apiKey: "AIzaSyDLiV4kGd-Gv6Cia03f2PxyoRaR9IGmHWg", householdId: "10062026" };
let fbConfig = { ...FB_DEFAULTS };
try {
  const rawCfg = JSON.parse(localStorage.getItem(FB_CONFIG_KEY) || "null");
  if (rawCfg && typeof rawCfg === "object") {
    fbConfig = {
      projectId: FB_DEFAULTS.projectId,
      apiKey: FB_DEFAULTS.apiKey,
      householdId: FB_DEFAULTS.householdId
    };
  }
} catch {}

let fbSession = null;
try {
  const rawSess = JSON.parse(localStorage.getItem(FB_SESSION_KEY) || "null");
  if (rawSess && rawSess.idToken) {
    fbSession = rawSess;
  }
} catch {}

let pushDebounceTimer = null;
let isSyncing = false;

function updateSyncBadge(label, type = "ok", detailText = "") {
  const pill = $("syncStatusPill");
  if (pill) {
    pill.textContent = label;
    pill.style.background = type === "err" ? "#fde7e7" : type === "warn" ? "#fff1d6" : type === "ok" ? "#e1f5e9" : "#ffffff22";
    pill.style.color = type === "err" ? "#8e2424" : type === "warn" ? "#72501a" : type === "ok" ? "#1b5e39" : "#fff";
  }
  const note = $("syncDetailNote");
  if (note && detailText) {
    note.textContent = detailText;
    note.className = "note" + (type === "err" ? " bad" : type === "warn" ? " warning" : type === "ok" ? " good" : "");
  }
}

function hasFirebaseEndpoint() {
  return Boolean(fbConfig.projectId && fbConfig.apiKey);
}

function isFirebaseAuthenticated() {
  return Boolean(hasFirebaseEndpoint() && fbSession && fbSession.idToken);
}

function saveFirebaseSession(sess) {
  if (sess && sess.idToken) {
    const expiresAt = sess.expiresAt || (Math.floor(Date.now() / 1000) + (Number(sess.expiresIn || 3600)));
    fbSession = {
      idToken: sess.idToken,
      refreshToken: sess.refreshToken || fbSession?.refreshToken || "",
      localId: sess.localId || fbSession?.localId || "",
      email: sess.email || fbSession?.email || "",
      expiresAt
    };
    localStorage.setItem(FB_SESSION_KEY, JSON.stringify(fbSession));
  } else {
    fbSession = null;
    localStorage.removeItem(FB_SESSION_KEY);
  }
  loadFirebaseUI();
}

function saveLocalState(markUpdated = true) {
  if (markUpdated) {
    state.updatedAt = new Date().toISOString();
  } else if (!state.updatedAt) {
    state.updatedAt = new Date(0).toISOString();
  }
  localStorage.setItem("planningCrecheMVP", JSON.stringify(state));
}

function persist(shouldPush = true) {
  saveLocalState(shouldPush);
  renderAll();
  if (shouldPush && isFirebaseAuthenticated()) {
    schedulePushToFirebase();
  }
}

function schedulePushToFirebase() {
  if (!isFirebaseAuthenticated()) return;
  updateSyncBadge("⏳ À synchroniser…", "warn");
  clearTimeout(pushDebounceTimer);
  pushDebounceTimer = setTimeout(() => {
    pushToFirebase(false);
  }, 600);
}

async function refreshFirebaseTokenIfNeeded() {
  if (!hasFirebaseEndpoint() || !fbSession?.refreshToken) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (fbSession.expiresAt && fbSession.expiresAt - nowSec > 90) {
    return true;
  }
  try {
    const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(fbConfig.apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "refresh_token",
        refresh_token: fbSession.refreshToken
      })
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (data?.id_token) {
      saveFirebaseSession({
        idToken: data.id_token,
        refreshToken: data.refresh_token || fbSession.refreshToken,
        localId: data.user_id || fbSession.localId,
        email: fbSession.email,
        expiresIn: Number(data.expires_in || 3600)
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function getFirestoreDocUrl() {
  const docId = fbConfig.householdId || fbSession?.localId || "default";
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbConfig.projectId)}/databases/(default)/documents/households/${encodeURIComponent(docId)}`;
}

function applyRemotePayload(remotePayload, remoteUpdatedAt) {
  if (!remotePayload || typeof remotePayload !== "object" || !Array.isArray(remotePayload.shifts)) {
    return;
  }
  state = {
    ...defaultState,
    ...remotePayload,
    settings: { ...defaultState.settings, ...(remotePayload.settings || {}) },
    shifts: remotePayload.shifts || [],
    slots: remotePayload.slots || [],
    deadlines: remotePayload.deadlines || [],
    events: remotePayload.events || [],
    importPresets: remotePayload.importPresets || [],
    updatedAt: remoteUpdatedAt || remotePayload.updatedAt || new Date().toISOString()
  };
  saveLocalState(false);
  loadSettingsUI();
  renderAll();
}

const SYNC_BASE_KEY = "planningCrecheSyncBase";
let syncAgain = false;

function mergeStates(base, local, remote) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const pick = (b, l, r) => (b === undefined ? (r !== undefined ? r : l) : same(l, b) ? r : l);
  const out = { ...remote, ...local, settings: {} };
  for (const k of new Set([...Object.keys(local.settings || {}), ...Object.keys(remote.settings || {})])) {
    out.settings[k] = pick(base?.settings?.[k], local.settings?.[k], remote.settings?.[k]);
  }
  for (const col of ["shifts", "slots", "deadlines", "events", "importPresets", "closures", "relays", "models"]) {
    const map = list => new Map((list || []).map(x => [x.id, x]));
    const b = map(base?.[col]), l = map(local[col]), r = map(remote[col]);
    out[col] = [...new Set([...l.keys(), ...r.keys()])]
      .map(id => pick(b.get(id), l.get(id), r.get(id))).filter(Boolean);
  }
  return out;
}

async function syncWithFirebase(silent = true, attempt = 0) {
  if (!isFirebaseAuthenticated()) {
    updateSyncBadge("🔒 Déconnecté", "warn", "Connectez-vous pour synchroniser.");
    return;
  }
  if (!navigator.onLine) {
    updateSyncBadge("📵 Hors ligne", "warn", "Modifications enregistrées sur cet appareil.");
    return;
  }
  if (isSyncing) { syncAgain = true; return; }
  isSyncing = true;
  let retry = false;
  updateSyncBadge("🔄 Synchro…", "warn");
  try {
    await refreshFirebaseTokenIfNeeded();
    const auth = { "Authorization": "Bearer " + fbSession.idToken };
    const res = await fetch(getFirestoreDocUrl(), { headers: auth, cache: "no-store" });
    if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
    const doc = res.ok ? await res.json() : null;
    const text = doc?.fields?.payloadJson?.stringValue;
    const remote = text ? JSON.parse(text) : null;
    const baseKey = SYNC_BASE_KEY + ":" + getFirestoreDocUrl();
    if (remote) {
      state = mergeStates(JSON.parse(localStorage.getItem(baseKey) || "null"), state, remote);
      saveLocalState(false);
      loadSettingsUI();
      renderAll();
    }
    const sent = JSON.stringify(state);
    if (sent !== text) {
      const condition = doc ? `currentDocument.updateTime=${encodeURIComponent(doc.updateTime)}` : "currentDocument.exists=false";
      const url = `${getFirestoreDocUrl()}?updateMask.fieldPaths=payloadJson&updateMask.fieldPaths=updatedAt&updateMask.fieldPaths=ownerUid&${condition}`;
      const put = await fetch(url, {
        method: "PATCH",
        headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ fields: {
          payloadJson: { stringValue: sent },
          updatedAt: { stringValue: new Date().toISOString() },
          ownerUid: { stringValue: fbSession.localId || "" }
        } })
      });
      if (!put.ok) {
        retry = [400, 409, 412].includes(put.status) && attempt < 3;
        if (!retry) throw new Error(`HTTP ${put.status}`);
      }
    }
    if (!retry) {
      localStorage.setItem(baseKey, sent);
      updateSyncBadge("✅ Synchronisé", "ok", `Synchronisé à ${new Date().toLocaleTimeString("fr-FR")}.`);
      if (!silent) notify("Planning synchronisé.");
    }
  } catch (err) {
    updateSyncBadge("⚠️ Erreur synchro", "err", `Erreur de synchronisation (${err.message}).`);
    if (!silent) notify("Erreur de synchronisation : " + err.message, "err");
  } finally {
    isSyncing = false;
  }
  if (retry) return syncWithFirebase(silent, attempt + 1);
  if (syncAgain) { syncAgain = false; return syncWithFirebase(true); }
}

const pullFromFirebase = syncWithFirebase;
const pushToFirebase = syncWithFirebase;

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && isFirebaseAuthenticated()) syncWithFirebase(true);
});
