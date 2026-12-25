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
// The button used to redo the filtration and then drop every saved copy, so the next page load had to read every
// project's sheets again, the closed ones too (one to two minutes) and phones often gave up with "Load failed". Now the button does the
// filtration and rereads only the open projects, overwriting the saved copies (never emptying them first), so any page
// opened meanwhile still loads at once. It filters only a project that has new or removed registrations, and if the
// automatic refresh is filtering right now, this press only rereads.
// The page never waits for an error: if this answer is late or lost, it keeps the numbers on screen and shows the new
// ones as soon as they are saved.
refreshAll_ = function (user) { return refreshRun_('button'); };
function refreshRun_(by) {
  var ids = openIds_(), lock = LockService.getScriptLock();
  if (lock.tryLock(5000)) {
    try {
      var owner = { email: Session.getEffectiveUser().getEmail(), owner: true, admin: true };
      var P = PropertiesService.getScriptProperties();
      ids.forEach(function (id) {
        try {
          var c = config_(id);
          if (!(c.filterMode && (c.filSheet || c.filSheetGp))) return;
          // Filter only when a team registered or a row was removed since the last filtration (the same check as the
          // automatic refresh), because filtering takes most of the time and changes nothing otherwise.
          var rows = warmRows_(c), was = String(P.getProperty('WARM_FIL_' + id) || '|0').split('|');
          if (rows === was[0]) return;
          createFiltrationSheet_(owner, id, { update: true, auto: true });
          P.setProperty('WARM_FIL_' + id, rows + '|' + Date.now());
        } catch (e) {}
      });
    } finally { lock.releaseLock(); }
  }
  // Read each open project again and put its line on Home's saved copy straight away (the same fields as summary_),
  // keeping every other line as it is: no second pass over the projects, closed ones included.
  var home = cacheGet_('summary') || {};
  ids.forEach(function (id) {
    try { var c = config_(id); if (!c.sheet) return; var p = project_(id, true); if (p) home[id] = homeLine_(p); }
    catch (e) { if (!home[id]) home[id] = { error: 'Could not read the sheet.' }; }
  });
  try { cachePut_('summary', home, 2100); } catch (e) {}
  var at = new Date().toISOString();
  try { PropertiesService.getScriptProperties().setProperties({ LAST_REFRESH: at, LAST_REFRESH_BY: by }); } catch (e) {}
  return { ok: true, filtered: ids.length, busy: false, at: at, by: by };
}
// One project's line on Home: the same fields that summary_ (Code.gs) puts there.
function homeLine_(p) {
  return { teams: p.teams, people: p.people, girlsPct: p.girlsPct, boysPct: p.boysPct, byTrack: p.byTrack, byLevel: p.byLevel, weekNew: p.weekNew, prevWeekNew: p.prevWeekNew, pending: p.pending, promised: p.promised, questions: p.questions || null, updated: p.updated, lastYearLive: p.lastYearLive || null, byDay: p.byDay,
    approved: p.matching ? p.matching.sure : null, toCheck: p.matching ? p.matching.review + p.matching.notFound : 0, ideaToCheck: p.ideaToCheck || 0, linked: true };
}
// Left from an earlier version of the button: a background run that may still be queued.
function refreshFilterBg() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'refreshFilterBg') ScriptApp.deleteTrigger(t); });
  return refreshRun_('button');
}

// ---------- One filtration sheet for both levels (Dec 25) ----------
// A filtration sheet made for GP and STEM has both tabs in one sheet. Settings can end up holding its link only as the
// STEM sheet (Deep Tech: no school had registered yet, so the STEM tab was not there and nothing after filtration showed).
// Then the GP tab is read from that same sheet, as in Egypt AI & IoT.
var configMainOneSheet_ = config_;
config_ = function (id) {
  var c = configMainOneSheet_(id);
  if (c && c.filSheet && !c.filSheetGp && c.filTabGp && c.filTabGp !== c.filTab) c.filSheetGp = c.filSheet;
  return c;
};

// ---------- One name for one university (Dec 25) ----------
// A university typed two ways ("alryada university ..." and "Al-Ryada University ...") showed as two universities when
// one spelling had no saved name yet. A team whose name has no governorate takes the name and governorate of another
// team whose name is the same once spaces, dashes and "Al" are ignored. Egypt AI & IoT and Deep Tech only, as Orgs.gs.
function orgCompact_(s) { return String(s || '').toLowerCase().replace(/\bal[\s\-]+/g, 'al').replace(/[^a-z0-9\u0621-\u064a]/g, ''); }
function sameOrgName_(teams) {
  var best = {};
  teams.forEach(function (t) { if (t.orgName && t.orgGov) { var k = t.level + '|' + orgCompact_(t.orgName); if (!best[k]) best[k] = { name: t.orgName, gov: t.orgGov }; } });
  teams.forEach(function (t) { if (t.orgName && !t.orgGov) { var b = best[t.level + '|' + orgCompact_(t.orgName)]; if (b) { t.orgName = b.name; t.orgGov = b.gov; } } });
}
var projectMainSameOrg_ = project_;
project_ = function (id, rebuild) {
  var out = projectMainSameOrg_(id, rebuild);
  if (out && out.lists && out.lists.teams && (id === 'iot-eg' || id === 'deeptech')) { try { sameOrgName_(out.lists.teams); } catch (e) {} }
  return out;
};
