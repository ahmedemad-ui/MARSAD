// Status of each project in the summary answer (Dec 25), so other apps (GIE Pulse) show the same status as MARSAD:
// live, soon (with the opening day), closed or done. The same rules as src/lib/status.js: Settings dates win over the
// defaults below, which copy src/data/projects.js (keep the two in step when a project's dates change).
// It wraps onlyOpen_, which only the summary action uses; nothing else changes.
var STATUS_DEFAULTS_ = {
  'iot-eg': { liveNow: true, dates: { opens: '2026-12-06' } },
  'deeptech': { dates: { opens: '2026-12-25' } },
  'fanni': { quietDate: true, dates: { opens: '2027-07-01' } },
  'seaperch-na': { dates: { opens: '2026-12-04', closes: '2027-03-15', event: '2027-04-15' } },
  'minesweepers': { closedNow: true }, 'metal-monsters': { closedNow: true }, 'safe-ai': { closedNow: true },
  'iot-ae': { liveNow: true },
  'nasa': { dates: { opens: '2026-09-01', closes: '2026-11-13', done: '2026-11-15' } },
  'hackathon-ae': { closedNow: true }, 'tdra': { closedNow: true }, 'fintech': { closedNow: true }
};
function statusOf_(id) {
  var p = STATUS_DEFAULTS_[id] || {}, s = {};
  try { s = getSettings_(id) || {}; } catch (e) {}
  var d = {}, k;
  for (k in (p.dates || {})) d[k] = p.dates[k];
  for (k in (s.dates || {})) if (s.dates[k]) d[k] = s.dates[k];
  if (p.closedNow && !s.dates) return { key: 'closed' };
  if (p.liveNow && !s.dates) return { key: 'live' };
  var t = Date.now();
  if (d.done && t >= +new Date(d.done)) return { key: 'done' };
  if (d.closes && t >= +new Date(d.closes)) return { key: 'closed' };
  if (p.quietDate && d.opens && t < +new Date(d.opens)) return { key: 'closed' };
  if (d.opens && t < +new Date(d.opens)) return { key: 'soon', opens: d.opens };
  if (d.opens) return { key: 'live' };
  return { key: '' };
}
var onlyOpenBeforeStatus_ = onlyOpen_;
onlyOpen_ = function (map, user) {
  var src = onlyOpenBeforeStatus_(map, user), out = {};
  Object.keys(src).forEach(function (id) {
    var row = {}, x = src[id] || {};
    for (var k in x) row[k] = x[k];
    try { var st = statusOf_(id); row.status = st.key; if (st.opens) row.opens = st.opens; } catch (e) {}
    out[id] = row;
  });
  return out;
};

// ---------- Refresh data, fast (Ahmed, Dec 25) ----------
// The button used to redo the filtration of every open project and then drop every saved copy, so the phone waited
// one to two minutes and often gave up ("Load failed"). Now the button answers at once and the page keeps showing the
// saved numbers; a background run a moment later does the same work (filtration, then reading every open project's
// sheets again) and overwrites the saved copies, never emptying them first. The page asks every few seconds and shows
// the new numbers as soon as that run has finished. The automatic refresh every 15 minutes is unchanged.
refreshAll_ = function (user) {
  var queued = false;
  try {
    if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'refreshFilterBg'; })) {
      ScriptApp.newTrigger('refreshFilterBg').timeBased().after(1000).create();
    }
    queued = true;
  } catch (e) {}
  if (!queued) { // no background run possible: drop the saved copies, as before, so the next load reads again
    openIds_().forEach(function (id) { cacheDel_('proj:' + id); }); cacheDel_('summary');
  }
  return { ok: true, filtered: 0, busy: false, queued: queued, at: new Date().toISOString(), by: 'button' };
};
function refreshFilterBg() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'refreshFilterBg') ScriptApp.deleteTrigger(t); });
  var ids = openIds_(), lock = LockService.getScriptLock();
  if (lock.tryLock(30000)) { // the automatic refresh may be filtering right now: then it does the filtration and this run only rereads
    try {
      var owner = { email: Session.getEffectiveUser().getEmail(), owner: true, admin: true };
      ids.forEach(function (id) {
        try { var c = config_(id); if (c.filterMode && (c.filSheet || c.filSheetGp)) createFiltrationSheet_(owner, id, { update: true, auto: true }); } catch (e) {}
      });
    } finally { lock.releaseLock(); }
  }
  ids.forEach(function (id) { try { project_(id, true); } catch (e) {} });
  summary_(true);
  try { PropertiesService.getScriptProperties().setProperties({ LAST_REFRESH: new Date().toISOString(), LAST_REFRESH_BY: 'button' }); } catch (e) {}
  return ids.length;
}
