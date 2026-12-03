// Small local store for Settings until the backend saves them for everyone.
// Wrapped in try/catch because storage can be blocked (private mode, some webviews).

const KEY = 'marsad.settings.v1';
let cache = null;

function load() {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { cache = {}; }
  return cache;
}

export function getSettings(id) { return load()[id] || {}; }

export function setSettings(id, patch) {
  const all = load();
  all[id] = { ...(all[id] || {}), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* keep in memory */ }
  return all[id];
}

export function getApp() { return load()._app || { quoteSecondsIntro: 4, quoteSecondsHome: 15 }; }
export function setApp(patch) { return setSettings('_app', patch); }
