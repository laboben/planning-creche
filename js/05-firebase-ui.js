/* Interface de connexion et de synchronisation Firebase — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
async function authenticateFirebase(mode) {
  fbConfig = {
    projectId: ($("fbProjectId").value || "").trim(),
    apiKey: ($("fbApiKey").value || "").trim(),
    householdId: ($("fbHouseholdId").value || "").trim()
  };
  localStorage.setItem(FB_CONFIG_KEY, JSON.stringify(fbConfig));

  const email = ($("fbEmail").value || "").trim();
  const password = $("fbPassword").value || "";
  if (!hasFirebaseEndpoint()) {
    notify("Renseignez d'abord le Project ID et la Web API Key Firebase.", "warn");
    return;
  }
  if (!email || !password) {
    notify("Saisissez votre adresse e-mail et votre mot de passe.", "warn");
    return;
  }

  const action = mode === "signup" ? "signUp" : "signInWithPassword";
  const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${encodeURIComponent(fbConfig.apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `HTTP ${res.status}`);
    }
    saveFirebaseSession({
      idToken: data.idToken,
      refreshToken: data.refreshToken,
      localId: data.localId,
      email: data.email || email,
      expiresIn: Number(data.expiresIn || 3600)
    });
    $("fbPassword").value = "";
    notify(mode === "signup" ? "Compte Firebase créé et connecté." : "Connexion Firebase réussie.");
    await pullFromFirebase(false);
  } catch (err) {
    notify("Authentification Firebase impossible : " + err.message, "err");
  }
}

function loadFirebaseUI() {
  if ($("fbProjectId")) $("fbProjectId").value = fbConfig.projectId || "";
  if ($("fbApiKey")) $("fbApiKey").value = fbConfig.apiKey || "";
  if ($("fbHouseholdId")) $("fbHouseholdId").value = fbConfig.householdId || "";

  const loggedIn = isFirebaseAuthenticated();
  if ($("authLoggedOutBox")) $("authLoggedOutBox").classList.toggle("hidden", loggedIn);
  if ($("authLoggedInBox")) $("authLoggedInBox").classList.toggle("hidden", !loggedIn);

  if (loggedIn) {
    if ($("fbUserEmail")) $("fbUserEmail").textContent = fbSession.email || "Utilisateur connecté";
    if ($("fbUserIdLabel")) $("fbUserIdLabel").textContent = `UID : ${fbSession.localId || "—"} · Document : households/${fbConfig.householdId || fbSession.localId}`;
    updateSyncBadge("✅ Connecté", "ok", `Connecté à Firebase avec ${fbSession.email || "votre compte"}.`);
  } else if (hasFirebaseEndpoint()) {
    updateSyncBadge("🔒 Déconnecté", "warn", "Project ID et API Key enregistrés : connectez-vous avec votre e-mail et mot de passe.");
  } else {
    updateSyncBadge("☁️ Local uniquement", "local", "Mode local actif : renseignez le Project ID et la Web API Key Firebase, puis connectez-vous.");
  }
}

$("saveFbEndpoint").onclick = () => {
  fbConfig = {
    projectId: ($("fbProjectId").value || "").trim(),
    apiKey: ($("fbApiKey").value || "").trim(),
    householdId: ($("fbHouseholdId").value || "").trim()
  };
  localStorage.setItem(FB_CONFIG_KEY, JSON.stringify(fbConfig));
  loadFirebaseUI();
  notify("Paramètres Firebase enregistrés.");
};

$("signInFb").onclick = () => authenticateFirebase("signin");
$("signUpFb").onclick = () => authenticateFirebase("signup");

$("syncNowFb").onclick = async () => {
  if (!isFirebaseAuthenticated()) {
    notify("Connectez-vous d'abord à votre compte Firebase.", "warn");
    return;
  }
  await pullFromFirebase(false);
};

$("signOutFb").onclick = () => {
  saveFirebaseSession(null);
  notify("Déconnecté de Firebase (données locales conservées).");
};

$("disconnectFb").onclick = () => {
  fbConfig = { ...FB_DEFAULTS };
  localStorage.removeItem(FB_CONFIG_KEY);
  saveFirebaseSession(null);
  notify("Configuration Firebase réinitialisée.");
};

window.addEventListener("online", () => {
  if (isFirebaseAuthenticated()) pullFromFirebase(true);
});
window.addEventListener("focus", () => {
  if (isFirebaseAuthenticated()) pullFromFirebase(true);
});
setInterval(() => {
  if (isFirebaseAuthenticated() && document.visibilityState === "visible") {
    pullFromFirebase(true);
  }
}, 45000);
