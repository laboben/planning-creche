/* Utilitaires généraux : sélecteur $, dates du jour, identifiants, échappement HTML, chargement de la bibliothèque Excel — Planning Crèche (script classique, chargé dans l'ordre défini par index.html) */
const $ = id => document.getElementById(id);
const today = new Date();
const isoDate = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const uuid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

let xlsxLoaderPromise = null;
function ensureXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (xlsxLoaderPromise) return xlsxLoaderPromise;
  xlsxLoaderPromise = new Promise((resolve, reject) => {
    const urls = [
      "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"
    ];
    let idx = 0;
    function tryLoad() {
      if (idx >= urls.length) {
        reject(new Error("Impossible de charger la bibliothèque Excel."));
        return;
      }
      const s = document.createElement("script");
      s.src = urls[idx++];
      s.onload = () => window.XLSX ? resolve(window.XLSX) : tryLoad();
      s.onerror = () => tryLoad();
      document.head.appendChild(s);
    }
    tryLoad();
  });
  return xlsxLoaderPromise;
}
