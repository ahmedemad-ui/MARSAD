/**
 * MARSAD backend — Google Apps Script web app, running as Ahmed (View access on the project sheets).
 * Every request carries a Google ID token from a company account (gie.xyz / gie.ae).
 *
 * Who sees what
 *   - Overview-only people (Settings → "Overview only", e.g. senior management): numbers and charts only.
 *     No More details, no names, phones or emails, no money. Enforced HERE, not only in the app.
 *   - Everyone else with a company account: everything, including the follow-up lists with contacts.
 *   - Admins (script property ADMINS): can also change Settings.
 * Never sent to anyone: ID numbers / ID pictures, IP addresses.
 *
 * Script properties: CLIENT_ID (OAuth web client id) · ADMINS (comma-separated emails) · DATA_SHEET (set by setup()).
 * Run setup() once: it creates the "MARSAD — Data" sheet (kit shipping log) in Ahmed's Drive.
 */

var DOMAINS = ['gie.xyz', 'gie.ae'];
// Overview-only people (Settings can add more).
var DEFAULT_VIEWERS = ['tarek.salah@gie.xyz', 'm.aboud@gie.xyz'];

// ---------- per-project reading rules (Settings can override any of these) ----------
var PRESETS = {
  'seaperch-na': {
    sheet: 'https://docs.google.com/spreadsheets/d/1MGiLkhQWDOL8SWrRkbGw6nowfLjL86yJukVXTLyA7xw',
    teamsTab: 'Supervisor Registration', team: 'Team Name', track: 'Competition class',
    paidId: 'Order ID',            // robotics: paid = has an order ID (even 0 with a voucher)
    status: 'Status', amount: 'Amount', currency: 'EGP', usdRate: 54,
    country: 'Country', place: 'State/Province', city: 'City', kit: 'Do you need a SeaPerch kit?', kitType: 'Which kit?',
    date: 'Date', email: ['Email'], supervisor: 'Full name', phone: 'Phone', org: 'School or organisation',
    testFields: ['Team Name', 'School or organisation', 'Organisation'],
    fee: { registration: 250, kits: { 'Drive pack': 140, 'Kit without battery': 170, 'Full kit': 200 }, currency: 'USD' },
    // "Which kit?" is saved by the form as an option number. Settings → kit numbers can change this.
    kitMap: { '1385': 'Drive pack', '1386': 'Kit without battery', '1387': 'Full kit' },
    membersTab: 'Members Data Information', membersTeam: 'Team Name', membersCount: 'How many team members? (1–4)',
    memberGender: /^Member \d+ Gender$/,
    contactTab: 'Contact Us Responses', contactDate: 'Date',
    target: 45, lastYear: 35
  }
};
// Same model as SeaPerch for the other robotics competitions (paid = order ID, kits shipped to paying teams).
// Sheet links and column names come in Settings when the new forms open; fees are per class in EGP.
// Closed for now, but they have kits: kit columns and kit prices go in Settings when the forms open.
PRESETS['minesweepers'] = { kind: 'robotics', paidId: 'Order ID', amount: 'Amount', currency: 'EGP', target: 50, lastYear: 49,
  fee: { byTrack: { Scouts: 5000, Junior: 10000, Academia: 10000 }, kits: {}, currency: 'EGP' } };
PRESETS['metal-monsters'] = { kind: 'robotics', paidId: 'Order ID', amount: 'Amount', currency: 'EGP', target: 50, lastYear: 20,
  fee: { byTrack: { 'Light weight': 5000, 'Mid weight': 10000 }, kits: {}, currency: 'EGP' } };
// Idea competitions: no payment. Teams apply; the best ideas are selected into the after-filtration sheet and move up.
// stages: in order. A later stage (semi-final, final, winner) can come from a column in the filtration sheet (stage).
// Fanni Mobtaker also ships kits, only to approved teams (kitFor: 'approved').
// Approved = the team is in the "after filtration" sheet (Settings → Filtration sheet link; linked by a shared column).
PRESETS['fanni'] = { kind: 'ideas', stages: ['Registered', 'Approved', 'Semi-final', 'Final', 'Winner'], approvedStage: 'Approved', kitFor: 'approved', target: 3300, lastYear: 3000 };
// Open now (Dec 2026). Super admins see every project; management and the team see only the open ones.
// Settings → "Open now" can change this list.
// Egypt Deep Tech + Egypt AI & IoT: idea competitions in two levels — STEM (school) and GP (university, graduation projects).
// A column in the sheet says school or university (Settings → "School / university column"; found by name otherwise).
// Targets this year: GP 250–300 · STEM 200–250 (a range). No payment, no Order ID. Kits are free (Kits plan in More details).
PRESETS['deeptech'] = { kind: 'ideas', stages: ['Registered', 'Approved'], approvedStage: 'Approved', dedupe: true, dedupeKeep: 'last', filterMode: 'egypt', levels: true,
  targetRange: { GP: [250, 300], STEM: [200, 250] }, lastYear: 473 };
PRESETS['iot-eg'] = { kind: 'ideas', stages: ['Registered', 'Approved'], approvedStage: 'Approved', dedupe: true, dedupeKeep: 'last', filterMode: 'egypt', levels: true,
  sheet: 'https://docs.google.com/spreadsheets/d/1nrKhhC-NO95w2NK32NK0nozjLRQJP3EXLXPiZTv-9iY',
  teamsTab: /2026\s*[-–\/]\s*2027|٢٠٢٦\s*[-–\/]\s*٢٠٢٧/,
  gpSheet: 'https://docs.google.com/spreadsheets/d/1GPMIcgiKsWZ_Z2qU8fO6AdbAwWtFAJ-2PjMoiueMt9Q',
  gpTab: /2026\s*[-–\/]\s*2027|٢٠٢٦\s*[-–\/]\s*٢٠٢٧/,
  targetRange: { GP: [250, 300], STEM: [200, 250] }, lastYear: 757 };
PRESETS['iot-ae'] = { kind: 'ideas', dedupe: true, dedupeKeep: 'last', filterMode: 'uae', lastYear: 524, target: 576 };
var OPEN_NOW = ['seaperch-na', 'deeptech', 'iot-eg'];
var VIEWS = ['admin', 'management', 'team'];
var NAMES = { 'seaperch-na': 'SeaPerch North Africa', 'minesweepers': 'Minesweepers', 'metal-monsters': 'Metal Monsters', 'fanni': 'Fanni Mobtaker', 'deeptech': 'Deep Tech Geeks Egypt', 'iot-eg': 'Egypt AI & IoT', 'iot-ae': 'UAE AI & IoT Challenge' };
// Kits plan (free kits, filled by the team): robotics + Fanni + Deep Tech + IoT. Teams pipeline: robotics only.
var KIT_PLAN = ['seaperch-na', 'minesweepers', 'metal-monsters', 'fanni', 'deeptech', 'iot-eg', 'iot-ae'];
var ROBOTICS = ['seaperch-na', 'minesweepers', 'metal-monsters'];

function doPost(e) {
  var out;
  try {
    var req = JSON.parse(e.postData.contents || '{}');
    var user = verify_(req.idToken);
    roles_(user, req.viewAs);
    switch (req.action) {
      case 'me': out = { ok: true, email: user.email, admin: user.admin, viewer: user.viewer, view: user.view, superAdmin: user.superAdmin, open: openIds_() }; break;
      case 'summary': if (req.fresh) cacheDel_('summary'); out = { ok: true, projects: onlyOpen_(summary_(), user), updated: new Date().toISOString() }; break;
      case 'project': canSee_(user, req.id); if (req.fresh) { cacheDel_('proj:' + req.id); cacheDel_('summary'); } out = { ok: true, project: forUser_(project_(req.id), user) }; break;
      case 'refresh': allIds_().forEach(function (i) { cacheDel_('proj:' + i); }); cacheDel_('summary'); out = { ok: true }; break;
      case 'draftReply': canSee_(user, req.id); if (user.viewer) throw new Error('Team only.'); out = { ok: true, draft: draftReply_(req.id, req.msg || {}) }; break;
      case 'sendReply': canSee_(user, req.id); if (user.viewer) throw new Error('Team only.'); out = sendReply_(user, req.id, req.msg || {}, req.subject, req.body, false); break;
      case 'markReplied': canSee_(user, req.id); if (user.viewer) throw new Error('Team only.'); markMsg_(req.id, req.mid, user.email, 'by hand'); out = { ok: true }; break;
      case 'analysis': canSee_(user, req.id); out = { ok: true, analysis: analysis_(req.id, !!req.fresh) }; break;
      case 'markKit': canSee_(user, req.id); out = markKit_(user, req.id, req.key, req.shipped, req.note); break;
      case 'confirmMatch': canSee_(user, req.id); out = confirmMatch_(user, req.id, req.filId, req.regKey); break;
      case 'report': out = report_(user, req.ids || [], req.part || 'overview'); break;
      case 'pdf': out = pdf_(req.name, req.html); break;
      case 'voiceSession': out = voiceSession_(user); break;
      case 'saveSettings': out = saveSettings_(user, req.id, req.settings); break;
      case 'kitPlan': canSee_(user, req.id); out = kitPlanSave_(user, req.id, req.row || {}); break;
      case 'pipeline': canSee_(user, req.id); out = pipelineSave_(user, req.id, req.row || {}, !!req.remove); break;
      case 'interested': canSee_(user, req.id); out = interestedSave_(user, req.id, req.row || {}, !!req.remove); break;
      case 'createFiltrationSheet': canSee_(user, req.id); if (user.viewer) throw new Error('Team only.'); out = createFiltrationSheet_(user, req.id); break;
      default: out = { ok: false, error: 'Unknown action' };
    }
  } catch (err) {
    out = { ok: false, error: String(err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- auth & roles ----------
function verify_(idToken) {
  if (!idToken) throw new Error('Sign in with your GIE account.');
  var cache = CacheService.getScriptCache();
  var key = 'tok:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken));
  var hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  var isAt = /^ya29\./.test(idToken);
  var url = isAt
    ? 'https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(idToken)
    : 'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken);
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('Session expired. Sign in again.');
  var t = JSON.parse(res.getContentText());
  var clientId = PropertiesService.getScriptProperties().getProperty('CLIENT_ID');
  var allowed = (clientId ? clientId.split(',').map(function (x) { return x.trim(); }) : [])
    .concat(['84802906543-tuicm7gdkkkhv4gunt9ec7656cdlgori.apps.googleusercontent.com'])
    .filter(Boolean);
  var aud = t.aud || t.azp || '';
  if (allowed.length && allowed.indexOf(aud) < 0 && allowed.indexOf(t.azp || '') < 0) throw new Error('Wrong app.');
  if (String(t.email_verified) !== 'true') throw new Error('Email not verified.');
  var domain = String(t.email || '').split('@')[1] || '';
  if (DOMAINS.indexOf(domain.toLowerCase()) < 0) throw new Error('Use your GIE account (gie.xyz or gie.ae).');
  var user = { email: t.email, name: t.given_name || t.name || '' };
  cache.put(key, JSON.stringify(user), 600);
  return user;
}

// Three views: admin (super admin: every project, Settings) · management (overview only, open projects)
// · team (everything about the open projects). A super admin can try the other two with viewAs.
function roles_(user, viewAs) {
  user.superAdmin = isAdmin_(user.email);
  user.admin = user.superAdmin;
  user.viewer = !user.superAdmin && isViewer_(user.email);
  if (user.superAdmin && (viewAs === 'management' || viewAs === 'team')) { user.admin = false; user.viewer = viewAs === 'management'; }
  user.view = user.admin ? 'admin' : user.viewer ? 'management' : 'team';
  return user;
}
function openIds_() {
  var o = getSettings_('_app').open;
  return Array.isArray(o) && o.length ? o : OPEN_NOW;
}
function canSee_(user, id) {
  if (!user.admin && openIds_().indexOf(id) < 0) throw new Error('This project is not open now.');
}
function onlyOpen_(map, user) {
  if (user.admin) return map;
  var open = openIds_(), out = {};
  Object.keys(map).forEach(function (k) { if (open.indexOf(k) >= 0) out[k] = map[k]; });
  return out;
}

function isAdmin_(email) {
  var list = (PropertiesService.getScriptProperties().getProperty('ADMINS') || '').toLowerCase().split(',');
  return list.map(function (s) { return s.trim(); }).indexOf(String(email).toLowerCase()) >= 0;
}
function isViewer_(email) {
  return DEFAULT_VIEWERS.concat(getSettings_('_app').viewers || []).map(function (s) { return String(s).trim().toLowerCase(); }).indexOf(String(email).toLowerCase()) >= 0;
}

// ---------- settings ----------
function getSettings_(id) {
  var raw = PropertiesService.getScriptProperties().getProperty('settings:' + id);
  return raw ? JSON.parse(raw) : {};
}
function saveSettings_(user, id, settings) {
  if (!user.admin) throw new Error('Only admins can change Settings.');
  if (!/^[a-z0-9_-]+$/.test(id || '')) throw new Error('Bad project id.');
  var merged = Object.assign(getSettings_(id), settings || {});
  PropertiesService.getScriptProperties().setProperty('settings:' + id, JSON.stringify(merged));
  cacheDel_('proj:' + id); cacheDel_('summary');
  return { ok: true };
}
function config_(id) {
  var s = getSettings_(id), app = getSettings_('_app');
  var c = Object.assign({}, PRESETS[id] || {}, s);
  if (s.regSheet && sheetId_(s.regSheet)) c.sheet = s.regSheet; // a bad link in Settings never hides the agreed sheet
  if (s.regSheetGp && sheetId_(s.regSheetGp)) c.gpSheet = s.regSheetGp;
  if (s.usdRate) c.usdRate = +s.usdRate;
  if (s.kitNumbers) { c.kitMap = Object.assign({}, c.kitMap || {}); String(s.kitNumbers).split(/[\n,;]+/).forEach(function (l) { var m = l.match(/(\d{3,})\s*[=:→-]+\s*(.+)/); if (m) c.kitMap[m[1]] = m[2].trim(); }); }
  c.filSheet = s.filSheet && sheetId_(s.filSheet) ? s.filSheet : (PRESETS[id] || {}).filSheet;
  c.filSheetGp = s.filSheetGp && sheetId_(s.filSheetGp) ? s.filSheetGp : (PRESETS[id] || {}).filSheetGp;
  ['filTeam', 'filEmail', 'member1Email', 'filMember1Email', 'filTab', 'filTabGp', 'level', 'teamsTab', 'gpTab'].forEach(function (k) { if (s[k]) c[k] = s[k]; });
  c.confirmed = (c.filSheet || c.filSheetGp) ? matches_(id) : {};
  c.hideTests = app.hideTests !== false;
  return c;
}

// ---------- compressed chunked cache (handles 20,000+ rows cleanly past 100KB CacheService limit) ----------
function cachePut_(key, val, ttl) {
  try {
    var cache = CacheService.getScriptCache();
    var json = JSON.stringify(val);
    var blob = Utilities.zip([Utilities.newBlob(json, 'text/plain', 'd.json')]);
    var b64 = Utilities.base64Encode(blob.getBytes());
    var CHUNK = 90000;
    if (b64.length <= CHUNK) { cache.put(key, JSON.stringify({ z: b64 }), ttl || 300); return; }
    var chunks = [], map = {};
    for (var i = 0; i < b64.length; i += CHUNK) {
      var ck = key + '_c' + i;
      chunks.push(ck); map[ck] = b64.slice(i, i + CHUNK);
    }
    map[key] = JSON.stringify({ chunks: chunks });
    cache.putAll(map, ttl || 300);
  } catch (e) { /* non-fatal */ }
}
function cacheGet_(key) {
  try {
    var cache = CacheService.getScriptCache(), raw = cache.get(key);
    if (!raw) return null;
    var meta = JSON.parse(raw), b64 = meta.z;
    if (!b64 && meta.chunks) {
      var got = cache.getAll(meta.chunks);
      var parts = meta.chunks.map(function (ck) { return got[ck]; });
      if (parts.some(function (x) { return !x; })) return null;
      b64 = parts.join('');
    }
    if (!b64) return null;
    var bytes = Utilities.base64Decode(b64);
    var unzipped = Utilities.unzip(Utilities.newBlob(bytes, 'application/zip'));
    return JSON.parse(unzipped[0].getDataAsString());
  } catch (e) { return null; }
}
function cacheDel_(key) {
  try {
    var cache = CacheService.getScriptCache(), raw = cache.get(key);
    if (raw) {
      var meta = JSON.parse(raw);
      if (meta && meta.chunks) { cache.removeAll([key].concat(meta.chunks)); return; }
    }
    cache.remove(key);
  } catch (e) { /* ignore */ }
}

// ---------- reading sheets (memoized per execution + fast getValues) ----------
var SS_MEMO_ = {};
function sheetId_(x) { var m = String(x || '').match(/\/d\/([-\w]{25,})/) || String(x || '').trim().match(/^([-\w]{25,})$/); return m ? m[1] : ''; }
function openSheet_(x) {
  var id = sheetId_(x);
  if (!id) throw new Error('The sheet link in Settings is not a Google Sheets link: "' + String(x || '').slice(0, 60) + '"');
  if (!SS_MEMO_[id]) SS_MEMO_[id] = SpreadsheetApp.openById(id);
  return SS_MEMO_[id];
}
function cellStr_(v) {
  if (v == null || v === '') return '';
  if (v instanceof Date) return Utilities.formatDate(v, 'Africa/Cairo', 'dd/MM/yyyy HH:mm:ss');
  return String(v);
}
function readTab_(url, tab) {
  var ss = openSheet_(url);
  var sh = null;
  if (tab instanceof RegExp) {
    sh = ss.getSheets().filter(function (s) { return tab.test(s.getName()); })[0] || null;
    if (!sh) throw new Error('Tab matching ' + tab + ' not found.');
  } else if (tab) {
    var want = String(tab).trim().toLowerCase();
    sh = ss.getSheetByName(tab) || ss.getSheets().filter(function (s) { return s.getName().trim().toLowerCase() === want; })[0] || null;
    if (!sh) throw new Error('Tab not found: ' + tab);
  } else {
    sh = ss.getSheets()[0];
  }
  var values = sh.getDataRange().getValues();
  if (!values.length) return [];
  var heads = values.shift().map(function (h) { return String(h).split('|')[0].trim(); }); // Forminator "Label|type-n"
  var out = [];
  for (var r = 0; r < values.length; r++) {
    var row = values[r], empty = true, o = {};
    for (var i = 0; i < heads.length; i++) {
      var s = cellStr_(row[i]);
      if (empty && s.trim() !== '') empty = false;
      o[heads[i]] = s;
    }
    if (!empty) out.push(o);
  }
  return out;
}

function project_(id) {
  var out = cacheGet_('proj:' + id);
  if (!out) {
    var c = config_(id);
    if (!c.sheet && !c.gpSheet) return null;
    var teams = c.sheet ? readTab_(c.sheet, c.teamsTab) : [];
    if (c.gpSheet) {
      teams.forEach(function (r) { r._srcLevel = 'STEM'; });
      var gpRows = readTab_(c.gpSheet, c.gpTab);
      gpRows.forEach(function (r) { r._srcLevel = 'GP'; });
      teams = teams.concat(gpRows);
    }
    var headMap = {};
    teams.slice(0, 2).concat(teams.slice(-1)).forEach(function (r) { Object.keys(r || {}).forEach(function (k) { if (k !== '_srcLevel') headMap[k] = true; }); });
    autoCols_(Object.keys(headMap), c);
    var members = c.sheet && c.membersTab ? readTab_(c.sheet, c.membersTab) : [];
    var contacts = null;
    if (c.sheet && c.contactTab) { try { contacts = readTab_(c.sheet, c.contactTab); } catch (e) { contacts = null; } } // tab may not exist
    var filtered = null;
    if (c.filSheet) { try { filtered = readTab_(c.filSheet, c.filTab); } catch (e) { filtered = null; } }
    if (c.filSheetGp) {
      try { var fGp = readTab_(c.filSheetGp, c.filTabGp || c.filTab); filtered = (filtered || []).concat(fGp); } catch (e) { /* optional */ }
    }
    out = summarize_(teams, members, c, new Date(), contacts, filtered);
    cachePut_('proj:' + id, out, 300);
  }
  var tabs = dataTabs_(id);
  applyShipping_(out, tabs.ship); // always fresh, single Data sheet open
  applyMessages_(id, out, tabs.msg);
  if (KIT_PLAN.indexOf(id) >= 0) out.kitPlan = tabs.kitPlan;
  if (ROBOTICS.indexOf(id) >= 0) {
    applyPipeline_(out, tabs.pipeline);
    applyInterested_(out, tabs.interested);
  }
  return out;
}

function allIds_() {
  var ids = Object.keys(PRESETS).concat(Object.keys(PropertiesService.getScriptProperties().getProperties())
    .filter(function (k) { return k.indexOf('settings:') === 0 && k !== 'settings:_app'; }).map(function (k) { return k.slice(9); }));
  return ids.filter(function (v, i) { return ids.indexOf(v) === i; });
}
function summary_() {
  var hit = cacheGet_('summary');
  if (hit) return hit;
  var out = {};
  allIds_().forEach(function (id) {
    var c = config_(id);
    if (!c.sheet) return;
    try { var p = project_(id); if (p) out[id] = { teams: p.teams, people: p.people, girlsPct: p.girlsPct, byTrack: p.byTrack, byLevel: p.byLevel, weekNew: p.weekNew, prevWeekNew: p.prevWeekNew, pending: p.pending, promised: p.promised, questions: p.questions || null, updated: p.updated }; }
    catch (e) { out[id] = { error: 'Could not read the sheet.' }; }
  });
  cachePut_('summary', out, 300);
  return out;
}
// Optional 5-min background warm trigger (run installWarmTrigger() once in Apps Script) so Home, projects & AI load instantly.
function warmAll() {
  cacheDel_('summary');
  openIds_().forEach(function (id) {
    try { cacheDel_('proj:' + id); project_(id); analysis_(id, false); } catch (e) {}
  });
  summary_();
}
function installWarmTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'warmAll') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('warmAll').timeBased().everyMinutes(5).create();
  return 'ok';
}

// ---------- kit shipping log (MARSAD — Data → tab "Kits") ----------
function setup() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('DATA_SHEET')) return p.getProperty('DATA_SHEET');
  var ss = SpreadsheetApp.create('MARSAD — Data');
  var sh = ss.getSheets()[0]; sh.setName('Kits');
  sh.appendRow(['Project', 'Team key', 'Team', 'Shipped', 'Shipped on', 'By', 'Note']);
  sh.setFrozenRows(1);
  p.setProperty('DATA_SHEET', ss.getId());
  return ss.getId();
}
// Team decisions on uncertain matches (tab "Matches" in MARSAD — Data).
function dataTab_(name, head) {
  var id = PropertiesService.getScriptProperties().getProperty('DATA_SHEET') || setup();
  var ss = SpreadsheetApp.openById(id), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); }
  return sh;
}
function matches_(projectId) {
  var m = {};
  try { dataTab_('Matches', ['Project', 'Filtration row', 'Registration team', 'By', 'On']).getDataRange().getValues().slice(1).forEach(function (r) { if (r[0] === projectId) m[String(r[1])] = String(r[2]); }); } catch (e) { /* no data sheet yet */ }
  return m;
}
function confirmMatch_(user, projectId, filId, regKey) {
  if (user.viewer) throw new Error('Not allowed.');
  var sh = dataTab_('Matches', ['Project', 'Filtration row', 'Registration team', 'By', 'On']), rows = sh.getDataRange().getValues();
  var row = [projectId, String(filId), String(regKey || 'none'), user.email, new Date()];
  for (var i = 1; i < rows.length; i++) if (rows[i][0] === projectId && String(rows[i][1]) === String(filId)) { sh.getRange(i + 1, 1, 1, 5).setValues([row]); cacheDel_('proj:' + projectId); return { ok: true }; }
  sh.appendRow(row); cacheDel_('proj:' + projectId);
  return { ok: true };
}
function kitsSheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('DATA_SHEET') || setup();
  return SpreadsheetApp.openById(id).getSheetByName('Kits');
}
function shipping_(projectId) {
  var rows = kitsSheet_().getDataRange().getValues().slice(1), m = {};
  rows.forEach(function (r) { if (r[0] === projectId) m[String(r[1])] = { shipped: r[3] === true || r[3] === 'TRUE', on: r[4] ? Utilities.formatDate(new Date(r[4]), 'Africa/Cairo', 'yyyy-MM-dd') : '', by: r[5], note: r[6] }; });
  return m;
}
function markKit_(user, projectId, key, shipped, note) {
  if (user.viewer) throw new Error('Not allowed.');
  if (!key) throw new Error('Missing team.');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = kitsSheet_(), rows = sh.getDataRange().getValues();
    var team = ((project_(projectId).lists || {}).teams || []).filter(function (t) { return t.key === String(key); })[0];
    var row = [projectId, String(key), team ? team.team : '', !!shipped, shipped ? new Date() : '', user.email, note || ''];
    for (var i = 1; i < rows.length; i++) if (rows[i][0] === projectId && String(rows[i][1]) === String(key)) { sh.getRange(i + 1, 1, 1, row.length).setValues([row]); return { ok: true }; }
    sh.appendRow(row);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

// ---------- Kits plan, pipeline & interested (MARSAD — Data → tabs "KitPlan", "Pipeline", "Interested") ----------
var KIT_HEAD = ['Project', 'Team key', 'Team', 'Kit type', 'Needed', 'Missing', 'Contact needed', 'Done', 'Note', 'By', 'On'];
var PIPE_HEAD = ['Project', 'Id', 'Contact name', 'Phone', 'Email', 'Team name', 'Center name', 'Teams', 'Added by', 'Added on'];
var INT_HEAD = ['Project', 'Id', 'Contact name', 'Phone', 'Email', 'Team name', 'Center name', 'Teams', 'Added by', 'Added on'];
function dataBook_() {
  var id = PropertiesService.getScriptProperties().getProperty('DATA_SHEET') || setup();
  return SpreadsheetApp.openById(id);
}
function rowsFromSheet_(sh, head, projectId) {
  if (!sh) return [];
  return sh.getDataRange().getValues().slice(1).filter(function (r) { return r[0] === projectId; }).map(function (r) {
    var o = {}; head.forEach(function (h, i) { var v = r[i]; o[h] = v instanceof Date ? Utilities.formatDate(v, 'Africa/Cairo', 'yyyy-MM-dd') : v; }); return o;
  });
}
function dataTabs_(projectId) {
  var ss = dataBook_();
  var ship = {}, msg = { sh: null, m: {} };
  var shKits = ss.getSheetByName('Kits');
  if (shKits) shKits.getDataRange().getValues().slice(1).forEach(function (r) {
    if (r[0] === projectId) ship[String(r[1])] = { shipped: r[3] === true || r[3] === 'TRUE', on: r[4] ? Utilities.formatDate(new Date(r[4]), 'Africa/Cairo', 'yyyy-MM-dd') : '', by: r[5], note: r[6] };
  });
  var shMsg = ss.getSheetByName('Messages');
  if (!shMsg) { shMsg = ss.insertSheet('Messages'); shMsg.appendRow(MSG_HEAD); shMsg.setFrozenRows(1); }
  msg.sh = shMsg;
  var mv = shMsg.getDataRange().getValues();
  for (var i = 1; i < mv.length; i++) if (mv[i][0] === projectId) msg.m[String(mv[i][1])] = { row: i + 1, seen: mv[i][2], replied: mv[i][3] === true || mv[i][3] === 'TRUE', on: mv[i][4], by: mv[i][5], how: mv[i][6] };
  return {
    ship: ship,
    msg: msg,
    kitPlan: KIT_PLAN.indexOf(projectId) >= 0 ? rowsFromSheet_(ss.getSheetByName('KitPlan'), KIT_HEAD, projectId) : [],
    pipeline: ROBOTICS.indexOf(projectId) >= 0 ? rowsFromSheet_(ss.getSheetByName('Pipeline'), PIPE_HEAD, projectId) : [],
    interested: ROBOTICS.indexOf(projectId) >= 0 ? rowsFromSheet_(ss.getSheetByName('Interested'), INT_HEAD, projectId) : []
  };
}
function sheetRows_(tab, head, projectId) {
  try { return rowsFromSheet_(dataTab_(tab, head), head, projectId); } catch (e) { return []; }
}
function upsert_(tab, head, projectId, key, row) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = dataTab_(tab, head), rows = sh.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) if (rows[i][0] === projectId && String(rows[i][1]) === String(key)) {
      if (!row) { sh.deleteRow(i + 1); return { ok: true }; }
      sh.getRange(i + 1, 1, 1, row.length).setValues([row]); return { ok: true };
    }
    if (row) sh.appendRow(row);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function kitPlanSave_(user, projectId, r) {
  if (user.viewer) throw new Error('Not allowed.');
  if (KIT_PLAN.indexOf(projectId) < 0) throw new Error('No kits for this project.');
  if (!r.key) throw new Error('Missing team.');
  return upsert_('KitPlan', KIT_HEAD, projectId, r.key, [projectId, String(r.key), String(r.team || ''), String(r.kit || ''), +r.needed || 0, +r.missing || 0,
    !!r.contact, !!r.done, String(r.note || '').slice(0, 300), user.email, new Date()]);
}
function pipelineSave_(user, projectId, r, remove) {
  if (user.viewer) throw new Error('Not allowed.');
  if (ROBOTICS.indexOf(projectId) < 0) throw new Error('The pipeline is for robotics projects.');
  var id = r.id || Utilities.getUuid().slice(0, 8);
  if (remove) return upsert_('Pipeline', PIPE_HEAD, projectId, id, null);
  if (!String(r.contact || '').trim() || !String(r.team || r.center || '').trim()) throw new Error('Add the contact name and the team or center name.');
  var res = upsert_('Pipeline', PIPE_HEAD, projectId, id, [projectId, id, String(r.contact).slice(0, 120), String(r.phone || '').slice(0, 40), String(r.email || '').slice(0, 120),
    String(r.team || '').slice(0, 120), String(r.center || '').slice(0, 120), Math.max(1, +r.teams || 1), user.email, new Date()]);
  cacheDel_('summary');
  res.id = id; return res;
}
function interestedSave_(user, projectId, r, remove) {
  if (user.viewer) throw new Error('Not allowed.');
  if (ROBOTICS.indexOf(projectId) < 0) throw new Error('Interested teams is for robotics projects.');
  var id = r.id || Utilities.getUuid().slice(0, 8);
  if (remove) return upsert_('Interested', INT_HEAD, projectId, id, null);
  if (!String(r.contact || '').trim() || !String(r.team || r.center || '').trim()) throw new Error('Add the contact name and the team or center name.');
  var res = upsert_('Interested', INT_HEAD, projectId, id, [projectId, id, String(r.contact).slice(0, 120), String(r.phone || '').slice(0, 40), String(r.email || '').slice(0, 120),
    String(r.team || '').slice(0, 120), String(r.center || '').slice(0, 120), Math.max(1, +r.teams || 1), user.email, new Date()]);
  res.id = id; return res;
}

// ---------- one-page PDF report ----------
function report_(user, ids, part) {
  if (part === 'details' && user.viewer) throw new Error('Not allowed.');
  if (!user.admin) ids = ids.filter(function (id) { return openIds_().indexOf(id) >= 0; });
  var blocks = ids.map(function (id) { var p = forUser_(project_(id), user); return p ? reportHtml_(id, p, part) : ''; }).join('');
  var date = Utilities.formatDate(new Date(), 'Africa/Cairo', 'd MMM yyyy, HH:mm');
  var html = '<html><head><style>body{font-family:Arial,sans-serif;color:#14161a;margin:28px}h1{font-size:22px;margin:0}h2{font-size:17px;margin:22px 0 6px;border-bottom:2px solid #14161a;padding-bottom:4px}'
    + '.sub{color:#555;font-size:11px;margin:4px 0 14px}table{border-collapse:collapse;width:100%;font-size:11px;margin:6px 0 10px}td,th{border-bottom:1px solid #ddd;padding:5px 4px;text-align:left}th{color:#555}'
    + '.k{display:inline-block;width:23%;margin:0 1% 8px 0;vertical-align:top}.k b{display:block;font-size:22px}.k span{font-size:10px;color:#555}.bar{background:#eee;height:8px}.bar i{display:block;height:8px;background:#5B3FD9}.t{font-size:11px;margin:4px 0}</style></head><body>'
    + '<h1>MARSAD — ' + (part === 'details' ? 'Project details' : 'Management overview') + '</h1><p class="sub">' + date + ' · Prepared by ' + esc_(user.email) + '</p>' + blocks + '</body></html>';
  var name = 'MARSAD ' + (part === 'details' ? 'details' : 'overview') + ' ' + Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd') + '.pdf';
  var pdf = Utilities.newBlob(html, 'text/html', 'r.html').getAs('application/pdf').setName(name);
  return { ok: true, name: name, base64: Utilities.base64Encode(pdf.getBytes()) };
}

// ---------- voice assistant: one-time Gemini Live token (same way as GIE Pulse) ----------
// Script property GEMINI_KEY (its own free-tier project, no billing) never leaves this script.
// The app picks the model itself (pinned: Gemini 4 Live, 3.8 as fallback). VOICE_DAILY caps sessions per person per day.
function voiceSession_(user) {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('GEMINI_KEY');
  if (!key) throw new Error('voice_not_configured');
  var cache = CacheService.getScriptCache();
  var qk = 'vq_' + Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyyMMdd') + '_' + user.email;
  var n = Number(cache.get(qk) || 0), max = Number(props.getProperty('VOICE_DAILY') || 80);
  if (n >= max) throw new Error('voice_daily_limit');
  cache.put(qk, String(n + 1), 21600);
  var now = Date.now();
  var res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1alpha/auth_tokens', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
    payload: JSON.stringify({ uses: 1, expireTime: new Date(now + 30 * 60000).toISOString(), newSessionExpireTime: new Date(now + 2 * 60000).toISOString() })
  });
  if (res.getResponseCode() !== 200) throw new Error('voice_token_failed ' + res.getResponseCode());
  var t = JSON.parse(res.getContentText());
  return { ok: true, token: t.name, voice: props.getProperty('GEMINI_VOICE') || 'Charon',
    url: 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained' };
}

// A report built in the app (only what this person already sees on screen) → PDF.
function pdf_(name, html) {
  html = String(html || '');
  if (!html || html.length > 1500000) throw new Error('This report is too large to send as one PDF.');
  html = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<(iframe|object|embed)[\s\S]*?>/gi, '');
  var file = String(name || 'MARSAD report').replace(/[^\w .\-\u0600-\u06FF]/g, '').slice(0, 90) + ' ' + Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd') + '.pdf';
  var pdf = Utilities.newBlob(html, 'text/html', 'r.html').getAs('application/pdf').setName(file);
  return { ok: true, name: file, base64: Utilities.base64Encode(pdf.getBytes()) };
}

// =====================================================================
// Pure part (no Google services) — also run by tests/summarize.test.mjs
// =====================================================================

var TEST_WORD = /(^|[^a-z])(test|gie)([^a-z]|$)|تجرب[ةه]|تست/i;   // a team / person / school named "test", "GIE", or "تجربة"

// A row is a test when any email is @gie.xyz / @gie.ae (or starts with test@), or team / supervisor / school / org says "test" or "GIE".
// Enabled by default so test rows never pollute live numbers.
function isTest_(row, c) {
  var emailCols = (c.email || []).concat(c.member1Email ? [c.member1Email] : [])
    .concat(Object.keys(row || {}).filter(function (k) { return /e-?mail|البريد/i.test(k); }));
  for (var i = 0; i < emailCols.length; i++) {
    var em = String(row[emailCols[i]] || '').trim();
    if (/@gie\.(xyz|ae)\b/i.test(em) || /^test@/i.test(em)) return true;
  }
  var nameCols = (c.testFields || []).concat([c.team, c.supervisor, c.org].filter(Boolean));
  return nameCols.some(function (k) { return TEST_WORD.test(String(row[k] || '').trim()); });
}

function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }

function parseDate_(s) {
  var m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // dd/mm/yyyy (Forminator)
  return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
}
function iso_(d) { return d ? d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) : ''; }

function count_(rows, fn) {
  var m = {};
  rows.forEach(function (r) { var k = fn(r); if (k) m[k] = (m[k] || 0) + 1; });
  return m;
}

function cleanTrack_(s) { return String(s || '').replace(/\s*class\s*$/i, '').replace(/\s*school\s*$/i, '').trim() || 'Not set'; }

// Egyptian governorates: Arabic or English spellings → one English name. Anything else → "Needs review".
var GOVS = {
  'Cairo': ['cairo', 'القاهرة', 'القاهره'], 'Giza': ['giza', 'الجيزة', 'الجيزه'], 'Alexandria': ['alexandria', 'alex', 'الإسكندرية', 'الاسكندرية', 'اسكندرية', 'الاسكندريه'],
  'Qalyubia': ['qalyubia', 'qaliubiya', 'القليوبية'], 'Sharqia': ['sharqia', 'sharkia', 'الشرقية'], 'Dakahlia': ['dakahlia', 'dakahleya', 'الدقهلية'],
  'Gharbia': ['gharbia', 'الغربية'], 'Monufia': ['monufia', 'menofia', 'المنوفية'], 'Beheira': ['beheira', 'البحيرة'], 'Kafr El Sheikh': ['kafr el sheikh', 'kafr elsheikh', 'كفر الشيخ'],
  'Damietta': ['damietta', 'دمياط'], 'Port Said': ['port said', 'بورسعيد', 'بور سعيد'], 'Ismailia': ['ismailia', 'الإسماعيلية', 'الاسماعيلية'], 'Suez': ['suez', 'السويس'],
  'Fayoum': ['fayoum', 'faiyum', 'الفيوم'], 'Beni Suef': ['beni suef', 'بني سويف'], 'Minya': ['minya', 'المنيا'], 'Assiut': ['assiut', 'asyut', 'أسيوط', 'اسيوط'],
  'Sohag': ['sohag', 'سوهاج'], 'Qena': ['qena', 'قنا'], 'Luxor': ['luxor', 'الأقصر', 'الاقصر'], 'Aswan': ['aswan', 'أسوان', 'اسوان'],
  'Red Sea': ['red sea', 'hurghada', 'البحر الأحمر', 'البحر الاحمر', 'الغردقة'], 'New Valley': ['new valley', 'الوادي الجديد'], 'Matrouh': ['matrouh', 'marsa matrouh', 'مطروح'],
  'North Sinai': ['north sinai', 'شمال سيناء'], 'South Sinai': ['south sinai', 'جنوب سيناء']
};
function governorate_(state, city) {
  var txt = (String(state || '') + ' | ' + String(city || '')).toLowerCase();
  for (var g in GOVS) if (GOVS[g].some(function (w) { return txt.indexOf(w) >= 0; })) return g;
  return 'Needs review';
}

// Kit: "Do you need a kit?" = No → No kit. Yes → type from the "Which kit?" text, Settings kitMap
// (form option value → name), or worked out from the amount: amount (EGP) = (registration + kit) × dollar rate.
function kitOf_(r, c) {
  if (!/^y|نعم/i.test(String(r[c.kit] || ''))) return 'No kit';
  var t = String(r[c.kitType] || '').trim();
  if (c.kitMap && c.kitMap[t]) return c.kitMap[t];
  var num = (t.match(/\d{3,}/) || [])[0];
  if (num && c.kitMap && c.kitMap[num]) return c.kitMap[num];
  if (/drive/i.test(t)) return 'Drive pack';
  if (/without|no batt/i.test(t)) return 'Kit without battery';
  if (/full/i.test(t)) return 'Full kit';
  var amt = parseFloat(String(r[c.amount] || '').replace(/[^\d.]/g, '')) || 0, f = c.fee;
  if (amt > 0 && f && c.usdRate) {
    var usd = amt / c.usdRate, best = null;
    Object.keys(f.kits).forEach(function (k) { var d = Math.abs(usd - (f.registration + f.kits[k])) / (f.registration + f.kits[k]); if (d < .03 && (!best || d < best.d)) best = { k: k, d: d }; });
    if (best) return best.k;
  }
  return 'Kit type unknown';
}

function s_target_(c) {
  if (c.target) return +c.target;
  if (c.targetRange) return Object.keys(c.targetRange).reduce(function (n, k) { return n + c.targetRange[k][0]; }, 0); // the low end of the range
  return c.lastYear ? Math.round(c.lastYear * 1.1) : null;
}

// New sheets (Deep Tech, AI & IoT…): when Settings does not name a column, find it by its header.
function autoCols_(heads, c) {
  var find = function (re, not) { return heads.filter(function (h) { return re.test(h) && !(not && not.test(h)); })[0]; };
  if (!c.team) c.team = find(/team\s*name|اسم الفريق|^team$/i);
  if (!c.email || !c.email.length) { var e = find(/e-?mail|البريد/i, /member\s*[2-9]/i); if (e) c.email = [e]; }
  if (!c.supervisor) c.supervisor = find(/supervisor|leader|full\s*name|المشرف|الاسم/i, /team/i);
  if (!c.phone) c.phone = find(/phone|mobile|whats|رقم|موبايل|تليفون/i);
  if (!c.date) c.date = find(/^date$|timestamp|submission time|التاريخ/i);
  if (!c.org) c.org = find(/school|universit|organi[sz]ation|مدرسة|جامعة/i, /school or university|level|category/i);
  if (c.levels && !c.level) c.level = find(/school or university|university or school|level|category|education|المرحلة|مدرسة أم جامعة|نوع المشاركة/i);
  if (!c.track) c.track = find(/track|class|category|المسار/i);
  if (!c.place) c.place = find(/governorate|state|province|محافظ/i);
  if (!c.city) c.city = find(/city|المدينة/i);
  if (!c.idea) c.idea = find(/idea|project\s*(description|title|summary|name)|abstract|solution|الفكرة|وصف المشروع|ملخص/i, /team/i);
  if (!c.gradYear) c.gradYear = find(/grad|graduation|academic\s*year|study\s*year|تخرج|سنة التخرج|الفرقة|السنة الدراسية/i);
  if (!c.memberGender) { var g = heads.filter(function (h) { return /gender|الجنس|النوع/i.test(h); }); if (g.length) c.memberGender = new RegExp('^(' + g.map(function (h) { return h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')$'); }
  return c;
}
// STEM (school) or GP (university / graduation project), from source tag, school-or-university column, or track.
function levelOf_(r, c) {
  if (r && r._srcLevel) return r._srcLevel;
  var t = String((c.level && r[c.level]) || r[c.track] || '').toLowerCase();
  if (/univ|grad|college|جامع|تخرج|كلية|\bgp\b/.test(t)) return 'GP';
  if (/school|stem|مدرس|ثانو|high|prep/.test(t)) return 'STEM';
  return t ? 'Not set' : '';
}

// Pick a column by name pattern (Contact Us forms differ per project).
function pick_(row, re) { for (var k in row) if (re.test(k)) return row[k]; return ''; }

// Deduplicate across multiple keys (team+email, email+member1, team+phone).
// When keepLast=true, keep the LATEST registration (someone re-registering to update team/member details).
function dedupeRows_(rows, c) {
  var keysOf = function (r) {
    var tm = normName_(r[c.team]);
    var em = normEmail_((c.email || []).map(function (e) { return r[e]; }).filter(String)[0]);
    var m1 = normEmail_(c.member1Email ? r[c.member1Email] : '');
    var ph = String(r[c.phone] || '').replace(/\D+/g, '').slice(-10);
    var out = [];
    if (tm && em) out.push('te:' + tm + '|' + em);
    if (em && m1) out.push('em:' + em + '|' + m1);
    if (tm && ph.length >= 8) out.push('tp:' + tm + '|' + ph);
    return out;
  };
  var keepLast = c.dedupeKeep === 'last';
  var ordered = keepLast ? rows.slice().reverse() : rows;
  var seen = {}, kept = [], dups = 0;
  ordered.forEach(function (r) {
    var ks = keysOf(r);
    if (!ks.length) { kept.push(r); return; }
    if (ks.some(function (k) { return seen[k]; })) { dups++; return; }
    ks.forEach(function (k) { seen[k] = true; });
    kept.push(r);
  });
  if (keepLast) kept.reverse();
  return { rows: kept, duplicates: dups };
}

// Automated filtration rules for Egypt (Deep Tech / AI & IoT) and UAE (UAE AI & IoT).
var AI_IDEA_RE = /\b(ai|ml|dl|nlp|llm|iot|aiot|cv|cnn|rnn|gan|rag|iot|smart|neural|deep\s*tech|deep\s*learning|machine\s*learning|artificial\s*intelligence|computer\s*vision|robotics?|robot|sensor|embedded|arduino|esp32|raspberry|fpga|autonomous|drone|quantum|biotech|nanotech|blockchain|cyber|cloud|predictive|automation|detect|diagnosis|classify|recognition|intelligent)\b|ذكاء\s*اصطناع|تعلم\s*(الآلة|آلي|عميق)|انترنت\s*الاشياء|إنترنت\s*الأشياء|ذكي|روبوت|مستشعر|حساس|شبكات\s*عصبية|رؤية\s*حاسوبية|معالجة\s*اللغة|أتمتة|ديب\s*تك|تقنية\s*عميقة|تشخيص|تنبؤ/i;
var STEM_RE = /\b(stem|alobour\s*stem|obour\s*stem|maadi\s*stem|october\s*stem)\b|ستيم|شتيم|المتفوقين\s*(للعلوم|في\s*العلوم)?/i;
var NON_STEM_RE = /\b(language|official|experimental|international|national|american|british|igcse|ib|azhar|technical|industrial|prep|primary)\b|لغات|تجريب|رسمي|خاصة|خاص|دولي|أزهر|ثانوية\s*عامة|صناعي|فني/i;
var EGYPT_STEM_CITIES = /\b(obour|maadi|october|alexandria|dakahlia|kafr\s*el\s*sheikh|assiut|ismailia|gharbia|menofia|monufia|red\s*sea|qena|sohag|luxor|sharkia|sharqia|fayoum|beni\s*suef|minya|qalyubia|sadat|new\s*cairo)\b|العبور|المعادي|اكتوبر|أكتوبر|اسكندرية|الإسكندرية|الدقهلية|كفر\s*الشيخ|اسيوط|أسيوط|الاسماعيلية|الإسماعيلية|الغربية|المنوفية|البحر\s*الأحمر|قنا|سوهاج|الاقصر|الأقصر|الشرقية|الفيوم|بني\s*سويف|المنيا|القليوبية|السادات|القاهرة\s*الجديدة/i;

function ideaTextOf_(r, c) {
  if (c.idea && r[c.idea]) return String(r[c.idea]);
  return Object.keys(r).filter(function (k) { return /idea|project|title|desc|abstract|solution|فكرة|مشروع|ملخص/i.test(k) && !/team\s*name|اسم الفريق/i.test(k); })
    .map(function (k) { return String(r[k] || ''); }).join(' ').trim();
}
function gradYearOf_(r, c) {
  var txt = c.gradYear && r[c.gradYear] ? String(r[c.gradYear]) : Object.keys(r).filter(function (k) { return /grad|year|تخرج|الفرقة|السنة/i.test(k); }).map(function (k) { return String(r[k] || ''); }).join(' ');
  return txt.trim();
}
function classifyRow_(r, c, aiVerdict) {
  var mode = c.filterMode;
  if (!mode) return { ok: true, yellow: false, reasons: [], bucket: 'ready' };
  var ideaTxt = ideaTextOf_(r, c);
  var ideaOk = aiVerdict != null ? !!aiVerdict : (ideaTxt.length >= 6 && AI_IDEA_RE.test(ideaTxt));
  var reasons = [], yellow = false, bucket = 'ready';
  if (!ideaOk) {
    reasons.push(mode === 'uae' ? 'Idea needs AI/smart review' : 'Idea not clearly AI / Deep Tech');
    yellow = true; bucket = 'unrelated';
  }
  if (mode === 'egypt') {
    var lv = levelOf_(r, c);
    if (lv === 'STEM') {
      var org = String(r[c.org] || '').trim();
      if (STEM_RE.test(org)) { /* confirmed STEM */ }
      else if (NON_STEM_RE.test(org) || !org) {
        reasons.push('Not a STEM school');
        yellow = true; if (bucket === 'ready') bucket = 'non_stem';
      } else if (EGYPT_STEM_CITIES.test(org) || org.length < 30) {
        reasons.push('Need review to confirm school');
        yellow = true; if (bucket === 'ready') bucket = 'school_review';
      } else {
        reasons.push('Need review to confirm school');
        yellow = true; if (bucket === 'ready') bucket = 'school_review';
      }
    } else if (lv === 'GP') {
      var gy = gradYearOf_(r, c);
      if (gy) {
        var has2027 = /2027|٢٠٢٧|fourth|4th|final|senior|رابع|بكالوريوس/i.test(gy);
        var hasOther = /202[0-689]|203\d|٢٠٢[٠-٦٨٩]|1st|2nd|3rd|first|second|third|freshman|sophomore|junior|اولى|أولى|تانية|ثانية|تالتة|ثالثة/i.test(gy);
        if (hasOther && !has2027) {
          reasons.push('GP graduation year is not 2027');
          yellow = true; if (bucket === 'ready') bucket = 'not_2027';
        }
      }
    }
  }
  return { ok: reasons.length === 0, yellow: yellow, reasons: reasons, bucket: bucket };
}
function autoFilter_(rows, c) {
  if (!c.filterMode) return null;
  var counts = { total: rows.length, passed: 0, unrelated: 0, nonStem: 0, schoolReview: 0, notGrad2027: 0, flagged: 0 };
  var items = rows.map(function (r, idx) {
    var res = classifyRow_(r, c, null);
    if (res.ok) counts.passed++;
    else {
      counts.flagged++;
      if (res.bucket === 'unrelated') counts.unrelated++;
      else if (res.bucket === 'non_stem') counts.nonStem++;
      else if (res.bucket === 'school_review') counts.schoolReview++;
      else if (res.bucket === 'not_2027') counts.notGrad2027++;
    }
    return { i: idx, ok: res.ok, yellow: res.yellow, bucket: res.bucket, reasons: res.reasons };
  });
  return { mode: c.filterMode, counts: counts, items: items };
}

function summarize_(teamRows, memberRows, c, now, contactRows, filteredRows) {
  var hidden = 0;
  var rows = teamRows.filter(function (r) { if (c.hideTests && isTest_(r, c)) { hidden++; return false; } return true; });
  // Same team sent twice → counted once (robotics use order ID instead). Idea competitions keep the latest submission.
  var duplicates = 0;
  if (c.dedupe) {
    var dd = dedupeRows_(rows, c);
    rows = dd.rows; duplicates = dd.duplicates;
  }
  var isPaid = c.paidId ? function (r) { return /^\d+$/.test(String(r[c.paidId] || '').trim()); }
    : function (r) { return !c.status || String(r[c.status] || '').trim().toLowerCase() === String(c.paidValue || '').toLowerCase(); };
  var paid = rows.filter(isPaid), pending = rows.filter(function (r) { return !isPaid(r); });

  // members joined by team name (paid teams only)
  var paidNames = {}; paid.forEach(function (r) { paidNames[String(r[c.team] || '').trim().toLowerCase()] = true; });
  var people = 0, girls = 0, gendered = 0, withMembers = {}, perTeam = {};
  var countRow = function (m, nm) {
    var keys = Object.keys(m).filter(function (k) { return c.memberGender && c.memberGender.test(k); });
    var t = perTeam[nm] || (perTeam[nm] = { people: 0, girls: 0 });
    var n = parseInt(m[c.membersCount], 10) || keys.filter(function (k) { return m[k]; }).length;
    people += n; t.people += n;
    keys.forEach(function (k) { var g = String(m[k] || '').toLowerCase(); if (!g) return; gendered++; if (/female|girl|أنثى|انثى|بنت/.test(g)) { girls++; t.girls++; } });
  };
  (memberRows || []).forEach(function (m) {
    var nm = String(m[c.membersTeam] || '').trim().toLowerCase();
    if (!paidNames[nm]) return;
    withMembers[nm] = true;
    countRow(m, nm);
  });
  // No members tab (most idea forms): the genders are on the team's own row.
  if (!(memberRows || []).length && c.memberGender) paid.forEach(function (r) { countRow(r, String(r[c.team] || '').trim().toLowerCase()); });

  var weekAgo = now.getTime() - 7 * 864e5, twoWeeks = now.getTime() - 14 * 864e5;
  var day = function (r) { var d = parseDate_(r[c.date]); return d ? d.getTime() : 0; };
  var egypt = function (r) { return /egypt|مصر/i.test(String(r[c.country] || 'Egypt')); };
  var income = c.amount ? paid.reduce(function (s, r) { return s + (parseFloat(String(r[c.amount]).replace(/[^\d.]/g, '')) || 0); }, 0) : null;

  // stages (idea competitions). Approved = matched FOR SURE to a row of the after-filtration sheet
  // (see matchFiltration_: at least two details must agree; anything less goes to the team for review).
  var match = filteredRows ? matchFiltration_(rows, filteredRows, c, c.confirmed || {}) : null;
  var autoFil = !filteredRows && c.filterMode ? autoFilter_(rows, c) : null;
  var filOf = function (r) { return match ? match.byReg[rows.indexOf(r)] || null : null; };
  var stageOf = function (r) {
    if (!c.stages) return '';
    var f = filOf(r);
    var later = String((f && c.stage ? f[c.stage] : (!match && c.stage ? r[c.stage] : '')) || '').trim().toLowerCase();
    if (later) { // exact name first, then the longest stage name inside the text ("semi-final" is not "final")
      var hit = c.stages.filter(function (st) { return st.toLowerCase() === later; })[0]
        || c.stages.slice(1).filter(function (st) { return later.indexOf(st.toLowerCase()) >= 0; }).sort(function (x, y) { return y.length - x.length; })[0];
      if (hit && hit !== c.stages[0]) return hit;
    }
    if (f) return c.approvedStage || c.stages[1];
    if (autoFil) {
      var af = autoFil.items[rows.indexOf(r)];
      if (af && af.ok) return c.approvedStage || c.stages[1];
    }
    return c.stages[0];
  };
  var approvedIdx = c.stages && c.approvedStage ? c.stages.indexOf(c.approvedStage) : -1;
  var isApproved = function (r) { return approvedIdx >= 0 && c.stages.indexOf(stageOf(r)) >= approvedIdx; };
  var kitFor = function (r, isP) {
    if (c.kitFor === 'approved') return isApproved(r) ? (c.kit ? kitOf_(r, c) : 'Kit') : '';
    return c.kit && isP ? kitOf_(r, c) : '';
  };

  // one record per team — the app filters these for every drill-down
  var record = function (r, isP) {
    return {
      key: String(r[c.paidId] || r['Submission ID'] || r[c.team] || ''), paid: isP,
      team: r[c.team] || '', track: cleanTrack_(r[c.track]), date: iso_(parseDate_(r[c.date])),
      country: String(r[c.country] || '').trim(), governorate: c.place && egypt(r) ? governorate_(r[c.place], r[c.city]) : '',
      stage: stageOf(r), kit: kitFor(r, isP), members: isP ? !!withMembers[String(r[c.team] || '').trim().toLowerCase()] : null,
      level: c.levels ? levelOf_(r, c) : '', people: (perTeam[String(r[c.team] || '').trim().toLowerCase()] || {}).people || null,
      girls: (perTeam[String(r[c.team] || '').trim().toLowerCase()] || {}).girls || 0,
      supervisor: r[c.supervisor] || '', phone: r[c.phone] || '', email: (c.email || []).map(function (k) { return r[k]; }).filter(String)[0] || '',
      org: r[c.org] || '', amount: c.amount ? (parseFloat(String(r[c.amount]).replace(/[^\d.]/g, '')) || 0) : null
    };
  };
  var teams = paid.map(function (r) { return record(r, true); }).concat(pending.map(function (r) { return record(r, false); }));
  var paidRecs = teams.filter(function (t) { return t.paid; });
  var start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var questions = contactRows ? contactRows.map(function (r) {
    var d = parseDate_(r[c.contactDate]);
    return { date: iso_(d), t: d ? d.getTime() : 0, name: pick_(r, /name/i), email: pick_(r, /mail/i), phone: pick_(r, /phone|mobile/i), subject: pick_(r, /subject|topic/i), message: pick_(r, /message|question|details/i) };
  }) : null;

  return {
    teams: paid.length,
    pending: pending.length,
    hiddenTests: hidden,
    duplicates: duplicates,
    byLevel: c.levels ? count_(paidRecs, function (t) { return t.level; }) : null,
    targetRange: c.targetRange || null,
    people: people || null,
    girls: gendered ? girls : null,
    girlsPct: gendered ? Math.round(girls / gendered * 100) : null,
    byTrack: count_(paid, function (r) { return cleanTrack_(r[c.track]); }),
    byCountry: c.country ? count_(paid, function (r) { return String(r[c.country] || 'Not set').trim(); }) : {},
    byGovernorate: c.place ? count_(paid.filter(egypt), function (r) { return governorate_(r[c.place], r[c.city]); }) : {},
    kits: count_(paidRecs, function (t) { return t.kit; }),
    funnel: c.stages ? c.stages.map(function (st, i) { return { stage: st, n: paidRecs.filter(function (t) { return c.stages.indexOf(t.stage) >= i; }).length }; }) : null,
    byDay: count_(paidRecs, function (t) { return t.date; }),
    weekNew: paid.filter(function (r) { return day(r) >= weekAgo; }).length,
    prevWeekNew: paid.filter(function (r) { return day(r) >= twoWeeks && day(r) < weekAgo; }).length,
    income: income, currency: c.currency || null, usdRate: c.usdRate || null,
    target: s_target_(c), lastYear: c.lastYear || null,
    questions: questions ? {
      total: questions.length,
      today: questions.filter(function (q) { return q.t >= start; }).length,
      yesterday: questions.filter(function (q) { return q.t >= start - 864e5 && q.t < start; }).length,
      week: questions.filter(function (q) { return q.t >= start - 6 * 864e5; }).length
    } : null,
    lists: { teams: teams, questions: questions || [], review: match ? match.review : [], notFound: match ? match.notFound : [] },
    matching: match ? { sure: match.sure, review: match.review.length, notFound: match.notFound.length, keys: match.keys } : null,
    autoFiltration: autoFil ? { mode: autoFil.mode, counts: autoFil.counts } : null,
    updated: now.toISOString()
  };
}

// ---------- matching the after-filtration sheet to registrations ----------
// A team counts as approved only when we are sure it is the same team: at least TWO details agree
// (team name, supervisor email, first member's email — whichever both sheets have), and no other team fits as well.
// One detail only, two teams fitting equally, or nothing at all → listed for the team to check ("Same team" / "Not this team").
function normEmail_(v) { return String(v || '').trim().toLowerCase(); }
function normName_(v) {
  return String(v || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/\bteam\b|فريق/g, '').replace(/[^a-z0-9\u0600-\u06FF]+/g, '').trim();
}
function matchKeys_(c) {
  if (c.matchKeys && c.matchKeys.length) return c.matchKeys;
  return [{ label: 'Team name', reg: c.team, fil: c.filTeam || c.team, kind: 'name' },
          { label: 'Supervisor email', reg: (c.email || [])[0], fil: c.filEmail || (c.email || [])[0], kind: 'email' },
          { label: 'First member email', reg: c.member1Email, fil: c.filMember1Email || c.member1Email, kind: 'email' }].filter(function (k) { return k.reg && k.fil; });
}
function matchFiltration_(regRows, filRows, c, confirmed) {
  var keys = matchKeys_(c);
  var val = function (row, k, side) { var v = row[side === 'reg' ? k.reg : k.fil]; return k.kind === 'email' ? normEmail_(v) : normName_(v); };
  var regKey = function (r) { return String(r[c.paidId] || r['Submission ID'] || r[c.team] || ''); };
  var filId = function (f) { return keys.map(function (k) { return val(f, k, 'fil'); }).join('|'); };
  var brief = function (row, side) { var o = {}; keys.forEach(function (k) { o[k.label] = row[side === 'reg' ? k.reg : k.fil] || ''; }); return o; };
  var regByKey = {}; regRows.forEach(function (r, i) { regByKey[regKey(r)] = i; });
  var byReg = {}, review = [], notFound = [], sure = 0, taken = {};
  filRows.forEach(function (f) {
    var id = filId(f); if (!id.replace(/\|/g, '')) return;
    var dec = confirmed[id];
    if (dec && dec !== 'none' && regByKey[dec] != null) { byReg[regByKey[dec]] = f; taken[regByKey[dec]] = true; sure++; return; }
    var scored = regRows.map(function (r, i) {
      var same = keys.filter(function (k) { var a = val(r, k, 'reg'), b = val(f, k, 'fil'); return a && b && a === b; }).map(function (k) { return k.label; });
      var differ = keys.filter(function (k) { var a = val(r, k, 'reg'), b = val(f, k, 'fil'); return a && b && a !== b; }).map(function (k) { return k.label; });
      return { i: i, n: same.length, same: same, differ: differ };
    }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n || a.differ.length - b.differ.length; });
    var top = scored[0], second = scored[1];
    var need = Math.min(2, keys.length);
    if (dec === 'none') { notFound.push({ id: id, filtration: brief(f, 'fil'), reason: 'Marked as not in registration' }); return; }
    if (top && top.n >= need && top.differ.length === 0 && !(second && second.n === top.n) && !taken[top.i]) {
      byReg[top.i] = f; taken[top.i] = true; sure++; return;
    }
    if (!top) { notFound.push({ id: id, filtration: brief(f, 'fil'), reason: 'No registration has these details' }); return; }
    review.push({ id: id, filtration: brief(f, 'fil'),
      reason: taken[top.i] ? 'Another approved row already matched this team' : second && second.n === top.n ? 'Two teams fit equally' : top.differ.length ? 'Some details match, but ' + top.differ.join(' and ') + (top.differ.length > 1 ? ' differ' : ' differs') : 'Only ' + top.same.join(' and ') + ' match',
      candidates: scored.slice(0, 3).map(function (x) { return { key: regKey(regRows[x.i]), registration: brief(regRows[x.i], 'reg'), same: x.same, differ: x.differ }; }) });
  });
  return { byReg: byReg, review: review, notFound: notFound, sure: sure, keys: keys.map(function (k) { return k.label; }) };
}

// Kit shipping state from the MARSAD log onto each team that needs a kit.
function applyShipping_(p, ship) {
  if (!p || !p.lists) return p;
  var need = 0, shipped = 0;
  p.lists.teams.forEach(function (t) {
    if (!t.paid || !t.kit || t.kit === 'No kit' || t.kit === 'Has a kit') return;
    need++;
    var s = ship[t.key];
    t.shipped = !!(s && s.shipped); t.shippedOn = s && s.shipped ? s.on : ''; t.shipNote = s ? s.note || '' : '';
    if (t.shipped) shipped++;
  });
  p.kitShipping = { need: need, shipped: shipped, left: need - shipped };
  return p;
}

// Teams pipeline (robotics): teams that told us they will register. Each one stays "promised" until a team with
// the same team name, center name or contact email shows up in the registration sheet.
function applyPipeline_(p, rows) {
  if (!p || !p.lists) return p;
  var names = {}, emails = {};
  p.lists.teams.forEach(function (t) { names[normName_(t.team)] = true; names[normName_(t.org)] = true; emails[normEmail_(t.email)] = true; });
  delete names['']; delete emails[''];
  p.pipeline = rows.map(function (r) {
    var done = !!(names[normName_(r['Team name'])] || (r['Center name'] && names[normName_(r['Center name'])]) || emails[normEmail_(r.Email)]);
    return { id: r.Id, contact: r['Contact name'], phone: r.Phone, email: r.Email, team: r['Team name'], center: r['Center name'], teams: +r.Teams || 1, by: r['Added by'], on: r['Added on'], registered: done };
  });
  p.promised = p.pipeline.filter(function (x) { return !x.registered; }).reduce(function (n, x) { return n + x.teams; }, 0);
  return p;
}

// Teams interested (robotics): early leads who expressed interest before committing to register.
function applyInterested_(p, rows) {
  if (!p || !p.lists) return p;
  var names = {}, emails = {};
  p.lists.teams.forEach(function (t) { names[normName_(t.team)] = true; names[normName_(t.org)] = true; emails[normEmail_(t.email)] = true; });
  delete names['']; delete emails[''];
  p.interested = rows.map(function (r) {
    var done = !!(names[normName_(r['Team name'])] || (r['Center name'] && names[normName_(r['Center name'])]) || emails[normEmail_(r.Email)]);
    return { id: r.Id, contact: r['Contact name'], phone: r.Phone, email: r.Email, team: r['Team name'], center: r['Center name'], teams: +r.Teams || 1, by: r['Added by'], on: r['Added on'], registered: done };
  });
  return p;
}

// Overview-only people get numbers and charts only: no names, contacts, money or More details.
function forUser_(p, user) {
  if (!p || !user.viewer) return p;
  var safe = JSON.parse(JSON.stringify(p));
  ['income', 'currency', 'usdRate', 'kits', 'kitShipping', 'questions', 'hiddenTests', 'byCountry', 'kitPlan', 'pipeline', 'interested'].forEach(function (k) { delete safe[k]; });
  delete safe.matching;
  safe.lists = { teams: safe.lists.teams.map(function (t) { return { key: t.key, paid: t.paid, team: t.team, track: t.track, date: t.date, governorate: t.governorate, level: t.level, stage: t.stage, people: t.people, girls: t.girls }; }), questions: [] };
  safe.limited = true;
  return safe;
}

function reportHtml_(id, p, part) {
  var name = NAMES[id] || id, h = '<h2>' + esc_(name) + '</h2>';
  var k = function (v, l) { return '<div class="k"><b>' + esc_(v) + '</b><span>' + esc_(l) + '</span></div>'; };
  var table = function (map) { return '<table>' + Object.keys(map || {}).sort(function (a, b) { return map[b] - map[a]; }).map(function (x) { return '<tr><td>' + esc_(x) + '</td><td style="text-align:right">' + map[x] + '</td></tr>'; }).join('') + '</table>'; };
  if (part !== 'details') {
    if (p.target) h += '<p class="t">' + p.teams + ' of ' + p.target + ' target (' + Math.round(p.teams / p.target * 100) + '%)' + (p.lastYear ? ' · last year ' + p.lastYear : '') + '</p><div class="bar"><i style="width:' + Math.min(100, Math.round(p.teams / p.target * 100)) + '%"></i></div><br>';
    h += k(p.teams, 'paid teams') + k(p.weekNew, 'new this week') + k(p.pending, 'registered, not paid') + k(p.girlsPct == null ? '—' : p.girlsPct + '%', 'girls');
    h += '<p class="t"><b>By class</b></p>' + table(p.byTrack);
    return h;
  }
  var t = p.lists.teams, row = function (x) { return '<tr><td>' + esc_(x.team) + '</td><td>' + esc_(x.supervisor) + '</td><td>' + esc_(x.phone) + '</td><td>' + esc_(x.email) + '</td><td>' + esc_(x.track) + '</td></tr>'; };
  var head = '<tr><th>Team</th><th>Supervisor</th><th>Mobile</th><th>Email</th><th>Class</th></tr>';
  h += k(p.income == null ? '—' : Math.round(p.income).toLocaleString() + ' ' + (p.currency || ''), 'income') + k(p.kitShipping ? p.kitShipping.left : '—', 'kits left to ship') + k(p.questions ? p.questions.today : '—', 'questions today') + k(p.pending, 'not paid yet');
  h += '<p class="t"><b>Kits by type</b></p>' + table(p.kits);
  var left = t.filter(function (x) { return x.paid && x.kit && x.kit !== 'No kit' && x.kit !== 'Has a kit' && !x.shipped; });
  if (left.length) h += '<p class="t"><b>Kits not shipped yet</b></p><table>' + head + left.map(row).join('') + '</table>';
  var noMem = t.filter(function (x) { return x.paid && !x.members; });
  if (noMem.length) h += '<p class="t"><b>Paid, team names not added</b></p><table>' + head + noMem.map(row).join('') + '</table>';
  var notPaid = t.filter(function (x) { return !x.paid; });
  if (notPaid.length) h += '<p class="t"><b>Registered, not paid</b></p><table>' + head + notPaid.map(row).join('') + '</table>';
  return h;
}

if (typeof module !== 'undefined') module.exports = { autoCols_: autoCols_, levelOf_: levelOf_, applyPipeline_: applyPipeline_, applyInterested_: applyInterested_, matchFiltration_: matchFiltration_, dedupeRows_: dedupeRows_, classifyRow_: classifyRow_, autoFilter_: autoFilter_, summarize_: summarize_, isTest_: isTest_, governorate_: governorate_, kitOf_: kitOf_, applyShipping_: applyShipping_, forUser_: forUser_, reportHtml_: reportHtml_, PRESETS: PRESETS };

// ---------- website messages (Contact us): first seen, replied, auto-reply ----------
// The Contact us tab has no date column, so MARSAD writes down the day it first saw each message
// (MARSAD — Data → "Messages"). Replied = answered from MARSAD (by hand or automatically).
var MSG_HEAD = ['Project', 'Message id', 'First seen', 'Replied', 'Replied on', 'Replied by', 'How', 'Subject'];
function msgId_(q) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, [q.email, q.name, q.message].join('|'))).slice(0, 16); }
function msgLog_(projectId) {
  var sh = dataTab_('Messages', MSG_HEAD), v = sh.getDataRange().getValues(), m = {};
  for (var i = 1; i < v.length; i++) if (v[i][0] === projectId) m[String(v[i][1])] = { row: i + 1, seen: v[i][2], replied: v[i][3] === true || v[i][3] === 'TRUE', on: v[i][4], by: v[i][5], how: v[i][6] };
  return { sh: sh, m: m };
}
function applyMessages_(id, out, preloaded) {
  var qs = out.lists && out.lists.questions; if (!qs || !qs.length) return;
  var L = preloaded;
  if (!L) { try { L = msgLog_(id); } catch (e) { return; } }
  var today = new Date(), add = [];
  qs.forEach(function (q) {
    q.id = msgId_(q);
    var r = L.m[q.id];
    if (!r) { r = { seen: today, replied: false }; L.m[q.id] = r; add.push([id, q.id, today, false, '', '', '', '']); }
    var d = r.seen instanceof Date ? r.seen : new Date(r.seen);
    if (!q.t) { q.t = d.getTime(); q.date = iso_(d); }
    q.replied = !!r.replied; q.repliedOn = r.on instanceof Date ? iso_(r.on) : String(r.on || ''); q.repliedBy = r.by || ''; q.how = r.how || '';
  });
  if (add.length) L.sh.getRange(L.sh.getLastRow() + 1, 1, add.length, MSG_HEAD.length).setValues(add);
  var start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  out.questions = {
    total: qs.length,
    today: qs.filter(function (q) { return q.t >= start; }).length,
    yesterday: qs.filter(function (q) { return q.t >= start - 864e5 && q.t < start; }).length,
    week: qs.filter(function (q) { return q.t >= start - 6 * 864e5; }).length,
    replied: qs.filter(function (q) { return q.replied; }).length,
    waiting: qs.filter(function (q) { return !q.replied; }).length,
    auto: qs.filter(function (q) { return q.how === 'auto'; }).length
  };
}
function markMsg_(id, mid, by, how, subject) {
  var L = msgLog_(id), r = L.m[mid], row = [id, mid, r ? r.seen : new Date(), true, new Date(), by, how, subject || ''];
  if (r) L.sh.getRange(r.row, 1, 1, row.length).setValues([row]); else L.sh.appendRow(row);
  cacheDel_('proj:' + id); cacheDel_('summary');
}

// Gemini (text) — fast mode does a single attempt with no sleep so UI never hangs; normal mode retries once on 429/503.
function gemini_(prompt, json, fast) {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_KEY');
  if (!key) throw new Error('GEMINI_KEY is not set.');
  var preferred = PropertiesService.getScriptProperties().getProperty('GEMINI_TEXT_MODEL');
  var models = fast
    ? [preferred || 'gemini-2.5-flash']
    : (preferred ? [preferred] : []).concat(['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest'])
      .filter(function (v, i, a) { return v && a.indexOf(v) === i; });
  var lastCode = 0, tries = fast ? 1 : 2;
  for (var m = 0; m < models.length; m++) {
    for (var attempt = 0; attempt < tries; attempt++) {
      var res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + models[m] + ':generateContent', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
        payload: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: json ? { responseMimeType: 'application/json', temperature: 0.2 } : { temperature: 0.4 } })
      });
      lastCode = res.getResponseCode();
      if (lastCode === 200) {
        var t = JSON.parse(res.getContentText()), txt = (((t.candidates || [])[0] || {}).content || { parts: [] }).parts.map(function (x) { return x.text || ''; }).join('');
        return json ? JSON.parse(txt.replace(/^```json|```$/g, '').trim()) : txt;
      }
      if (!fast && (lastCode === 503 || lastCode === 429)) Utilities.sleep(350 * (attempt + 1));
      else break;
    }
  }
  throw new Error('AI is busy (' + lastCode + ').');
}

// Reply settings per project: replyFrom (the competition's address, must be a "Send mail as" address in Gmail),
// replyCc (always in CC), knowledge (handbook, links, dates…), autoReply (on/off).
function replyCfg_(id) {
  var s = getSettings_(id);
  return { from: String(s.replyFrom || '').trim(), cc: String(s.replyCc || '').split(/[\s,;]+/).filter(function (x) { return /@/.test(x); }).join(','),
    knowledge: String(s.knowledge || '').trim(), auto: !!s.autoReply, name: NAMES[id] || id };
}
// Read the message, decide if the facts given are enough, and write the reply quickly (fast single-attempt + instant template fallback).
// sure=false → MARSAD does not send it by itself (a person answers).
function draftReply_(id, q) {
  var c = replyCfg_(id), ck = 'draft:' + id + ':' + (q.id || msgId_(q));
  var hit = CacheService.getScriptCache().get(ck);
  if (hit) try { return JSON.parse(hit); } catch (e) {}
  var first = String(q.name || 'there').trim().split(/\s+/)[0] || 'there';
  var subj = 'Re: ' + (q.subject || 'Your message to ' + c.name);
  var prompt = 'You answer emails for the competition "' + c.name + '" (organised by GIE). Read the message from the website contact form carefully.\n'
    + 'FACTS YOU MAY USE (the only source of truth):\n' + (c.knowledge || '(none)') + '\n\n'
    + 'MESSAGE\nFrom: ' + (q.name || '') + ' <' + (q.email || '') + '>\nSubject: ' + (q.subject || '') + '\n' + (q.message || '') + '\n\n'
    + 'Rules: answer ONLY with the facts above; never invent dates, prices, links or promises. Reply in the language of the message (Arabic or English). '
    + 'Warm, short, professional; greet the person by first name; end with "Best regards,\\n' + c.name + ' Team". '
    + 'sure = true only if every question in the message is fully answered by the facts AND the message is a normal question (not a complaint, refund, payment problem, partnership, media, legal, or anything sensitive or unclear). '
    + 'Return JSON: {"sure": boolean, "why": "one short line", "subject": "Re: <short subject fitting the message>", "body": "plain text reply"}';
  var out;
  try {
    var d = gemini_(prompt, true, true);
    out = { sure: !!d.sure, why: String(d.why || ''), subject: String(d.subject || subj), body: String(d.body || '') };
  } catch (e) {
    out = {
      sure: false,
      why: 'AI draft busy — instant template ready to edit',
      subject: subj,
      body: 'Hi ' + first + ',\n\nThank you for reaching out to ' + c.name + '.\n\n'
        + (c.knowledge ? 'Here are the key competition details:\n' + c.knowledge.split('\n').slice(0, 4).join('\n') + '\n\n' : '')
        + 'Best regards,\n' + c.name + ' Team'
    };
  }
  try { CacheService.getScriptCache().put(ck, JSON.stringify(out), 3600); } catch (e) {}
  return out;
}
function sendReply_(user, id, q, subject, body, auto) {
  if (!q.email || !/@/.test(q.email)) throw new Error('This message has no email address.');
  var c = replyCfg_(id), opt = { name: c.name, htmlBody: String(body || '').split(/\n/).map(function (l) { return esc_(l); }).join('<br>') };
  if (c.cc) opt.cc = c.cc;
  if (c.from) {
    var allowed = GmailApp.getAliases().map(function (a) { return a.toLowerCase(); });
    var primary = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
    if (primary) allowed.push(primary);
    if (allowed.indexOf(c.from.toLowerCase()) < 0) {
      throw new Error(c.from + ' is not added as a "Send mail as" address in Gmail yet. Add it in Gmail → Settings → Accounts and Import → Send mail as.');
    }
    opt.from = c.from; opt.replyTo = c.from;
  }
  GmailApp.sendEmail(q.email, subject || 'Re: your message', String(body || ''), opt);
  markMsg_(id, q.id || msgId_(q), auto ? 'MARSAD (auto)' : user.email, auto ? 'auto' : 'by hand', subject);
  return { ok: true, from: c.from || Session.getEffectiveUser().getEmail(), to: q.email, cc: c.cc || '' };
}
// Run once from Apps Script editor if needed to grant GmailApp sending/alias permissions.
function checkMailAuth() {
  return { email: Session.getEffectiveUser().getEmail(), aliases: GmailApp.getAliases() };
}
// Time trigger (every 15 minutes): answer the messages the facts fully cover; leave the rest for a person.
// Run installAutoReply() once from the editor.
function autoReply() {
  allIds_().forEach(function (id) {
    var c = replyCfg_(id); if (!c.auto || !c.knowledge) return;
    var p; try { cacheDel_('proj:' + id); p = project_(id); } catch (e) { return; }
    var qs = ((p && p.lists && p.lists.questions) || []).filter(function (q) { return !q.replied && q.email && q.t > Date.now() - 14 * 864e5; }).slice(0, 10);
    qs.forEach(function (q) {
      try { var d = draftReply_(id, q); if (d.sure && d.body) sendReply_({ email: 'auto' }, id, q, d.subject, d.body, true); } catch (e) { console.log(id + ' ' + e); }
    });
  });
}
function installAutoReply() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'autoReply') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('autoReply').timeBased().everyMinutes(15).create();
  return 'ok';
}

// ---------- AI Agent analysis (per project, cached 12 hours, deterministic PMP fallback on AI busy) ----------
function pmpFallbackAnalysis_(facts) {
  var v = facts.teams || 0, tgt = facts.target || 0, pct = tgt ? Math.round(v / tgt * 100) : 0;
  var pending = facts.notPaidYet || 0, promised = facts.promised || 0;
  var govs = Object.keys(facts.byGovernorate || {}).filter(function (g) { return g !== 'Needs review'; });
  var tracks = Object.entries ? Object.keys(facts.byTrack || {}).map(function (k) { return [k, facts.byTrack[k]]; }).sort(function (a, b) { return b[1] - a[1]; }) : [];
  var topTrack = tracks[0];
  var strengths = [
    tgt ? ('Current acquisition stands at ' + v + ' teams (' + pct + '% of ' + tgt + ' target)' + (promised ? ' plus ' + promised + ' promised in pipeline.' : '.')) : (v + ' teams registered so far.'),
    topTrack ? ('Strongest segment is "' + topTrack[0] + '" with ' + topTrack[1] + ' teams (' + (v ? Math.round(topTrack[1] / v * 100) : 0) + '% share).') : 'Registration distribution across segments is being tracked.',
    facts.girlsPct != null ? ('Female participation is ' + facts.girlsPct + '% across ' + (facts.members || 0) + ' registered members.') : 'Member gender breakdown will enrich once member forms are submitted.'
  ];
  var legacy = [
    facts.lastYear ? ('Builds directly on last year\'s cohort of ' + facts.lastYear + ' teams, strengthening GIE\'s recurring school and university pipeline.') : 'Establishes a structured, trackable baseline of schools, supervisors, and participants for future seasons.',
    govs.length ? ('Active reach across ' + govs.length + ' governorate(s), expanding regional STEM & innovation footprint.') : 'Creates reusable outreach contacts across schools and centers.'
  ];
  var weaknesses = [];
  if (pending > 0) weaknesses.push(pending + ' team(s) started registration but have not completed payment yet — immediate conversion opportunity.');
  if (govs.length > 0 && govs.length < 10) weaknesses.push('Geographic concentration in ' + govs.length + ' governorate(s); other governorates remain under-penetrated.');
  if (facts.websiteMessages && facts.websiteMessages.waiting > 0) weaknesses.push(facts.websiteMessages.waiting + ' website inquiry(ies) are still waiting for a reply.');
  if (!weaknesses.length) weaknesses.push('Early-phase S-curve volume: student competitions typically concentrate sign-ups near the closing deadline, requiring proactive pipeline tracking.');
  var fix = [];
  if (pending > 0) fix.push('Run direct phone/WhatsApp follow-up on all ' + pending + ' unpaid registrations to convert warm leads.');
  if (facts.websiteMessages && facts.websiteMessages.waiting > 0) fix.push('Clear the ' + facts.websiteMessages.waiting + ' pending website inquiries using verified competition facts.');
  fix.push('Track weekly school/university outreach commitments in the pipeline rather than relying solely on linear daily averages.');
  var grow = [
    'Leverage top-performing ' + (topTrack ? topTrack[0] : 'active') + ' supervisors and alumni ambassadors for peer referrals.',
    'Target under-represented governorates with focused info sessions and ready-to-share competition handbooks.',
    'Package early traction metrics and female participation (' + (facts.girlsPct != null ? facts.girlsPct + '%' : 'tracked') + ') for sponsor outreach.'
  ];
  return {
    headline: facts.project + ' — ' + v + ' teams' + (tgt ? ' (' + pct + '% of target)' : '') + ' · Executive Data Analysis',
    strengths: strengths, legacy: legacy, weaknesses: weaknesses, fix: fix, grow: grow,
    fallback: true, at: new Date().toISOString()
  };
}

function analysis_(id, fresh) {
  var cache = CacheService.getScriptCache(), key = 'ai:' + id;
  if (!fresh) { var hit = cache.get(key); if (hit) return JSON.parse(hit); }
  var p = project_(id) || {}, c = config_(id);
  var facts = { project: NAMES[id] || id, kind: c.kind || 'robotics', teams: p.teams, notPaidYet: p.pending, promised: p.promised || 0, target: s_target_(c), targetRange: c.targetRange || null, lastYear: c.lastYear || null,
    newThisWeek: p.weekNew, weekBefore: p.prevWeekNew, byTrack: p.byTrack, byLevel: p.byLevel, byGovernorate: p.byGovernorate, byCountry: p.byCountry,
    girlsPct: p.girlsPct, members: p.people, kits: p.kits, funnel: p.funnel, autoFiltration: p.autoFiltration || null, websiteMessages: p.questions };
  var prompt = 'You are a PMP-certified project management & data analyst for GIE (Egypt), which runs student competitions. Using ONLY these numbers, write an executive, scientific analysis for senior management.\n' + JSON.stringify(facts) + '\n'
    + 'Context: Student competitions follow a late-wave S-curve where most registrations arrive near the deadline; evaluate momentum, conversion gaps, geographic/track balance, and risk fairly.\n'
    + 'No outside sources, no other countries\' projects, no invented numbers. Plain English, concise bullet points. '
    + 'Return JSON: {"headline": "one sharp executive line", "strengths": [3-4 lines], "legacy": [2-3 lines: what this project builds over the years for GIE and the students], '
    + '"weaknesses": [3-4 lines], "fix": [3-4 concrete PMP actions to fix risks/gaps], "grow": [3-4 concrete ways to reach more schools, students and sponsors]}';
  var a;
  try {
    a = gemini_(prompt, true, true);
    a.at = new Date().toISOString();
    cache.put(key, JSON.stringify(a), 43200);
  } catch (e) {
    a = pmpFallbackAnalysis_(facts);
    cache.put(key, JSON.stringify(a), 300);
  }
  return a;
}

// ---------- Automated filtration Google Sheet export (on Drive, shared with requester) ----------
function aiCheckIdeasBatch_(rows, c) {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_KEY');
  if (!key || !rows.length) return {};
  var verdicts = {};
  var batchSize = 35;
  for (var i = 0; i < rows.length && i < 210; i += batchSize) {
    var slice = rows.slice(i, i + batchSize).map(function (r, idx) {
      return { i: i + idx, team: String(r[c.team] || ''), idea: ideaTextOf_(r, c).slice(0, 350) };
    });
    var rule = c.filterMode === 'uae'
      ? 'true if the idea uses AI, machine learning, smart tech, IoT, robotics, or intelligent automation; false if clearly unrelated or empty.'
      : 'true if the idea is related to AI or Deep Tech (ML, IoT, robotics, biotech, nanotech, quantum, advanced hardware/software engineering); false if clearly unrelated or empty.';
    var prompt = 'Classify each student competition idea. ' + rule + ' Return JSON array of {"i": number, "ok": boolean}.\n' + JSON.stringify(slice);
    try {
      var res = gemini_(prompt, true);
      if (Array.isArray(res)) res.forEach(function (x) { if (x && typeof x.i === 'number') verdicts[x.i] = !!x.ok; });
    } catch (e) { /* fall back to keyword classification for this batch */ }
  }
  return verdicts;
}

function writeFilteredTab_(ss, name, headers, rows, opts) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clear();
  var outHeaders = opts.withCheck ? ['Approved?', 'Filtration Status', 'Notes'].concat(headers) : headers;
  sh.appendRow(outHeaders);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, outHeaders.length).setFontWeight('bold').setBackground('#14161A').setFontColor('#FFFFFF');
  if (!rows.length) return sh;
  var data = rows.map(function (item) {
    var r = item.row || item;
    var base = headers.map(function (h) { return r[h] != null ? r[h] : ''; });
    return opts.withCheck ? [!!item.ok, item.ok ? 'Approved' : 'Needs Review', (item.reasons || []).join(' · ')].concat(base) : base;
  });
  sh.getRange(2, 1, data.length, outHeaders.length).setValues(data);
  if (opts.withCheck) {
    sh.getRange(2, 1, data.length, 1).insertCheckboxes();
    rows.forEach(function (item, idx) {
      if (item.yellow) sh.getRange(idx + 2, 1, 1, outHeaders.length).setBackground('#FFF3B0');
    });
  } else if (opts.highlightAllYellow) {
    sh.getRange(2, 1, data.length, outHeaders.length).setBackground('#FFF3B0');
  }
  return sh;
}

function buildOneFiltrationSheet_(user, id, label, sheetUrl, tabName, srcLevel, baseCfg) {
  var raw = readTab_(sheetUrl, tabName);
  if (!raw.length) return null;
  var c = Object.assign({}, baseCfg);
  if (srcLevel) raw.forEach(function (r) { r._srcLevel = srcLevel; });
  var heads = Object.keys(raw[0]).filter(function (k) { return k !== '_srcLevel'; });
  autoCols_(heads, c);
  var rows = raw.filter(function (r) { return !(c.hideTests && isTest_(r, c)); });
  var dd = dedupeRows_(rows, c);
  rows = dd.rows;
  var aiVerdicts = aiCheckIdeasBatch_(rows, c);
  var classified = rows.map(function (r, idx) {
    var cl = classifyRow_(r, c, aiVerdicts[idx]);
    return { row: r, ok: cl.ok, yellow: cl.yellow, bucket: cl.bucket, reasons: cl.reasons };
  });
  var title = (NAMES[id] || id) + (label ? ' (' + label + ')' : '') + ' — Filtration ' + Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm');
  var ss = SpreadsheetApp.create(title);
  var first = ss.getSheets()[0]; first.setName('All (Review)');
  writeFilteredTab_(ss, 'All (Review)', heads, classified, { withCheck: true });

  var ready = classified.filter(function (x) { return x.ok; }).map(function (x) { return x.row; });
  var unrelated = classified.filter(function (x) { return x.bucket === 'unrelated'; }).map(function (x) { return x.row; });
  writeFilteredTab_(ss, 'Unrelated ideas', heads, unrelated, { highlightAllYellow: true });

  if (c.filterMode === 'egypt') {
    if (!srcLevel || srcLevel === 'STEM') {
      writeFilteredTab_(ss, 'Need review to confirm school', heads, classified.filter(function (x) { return x.bucket === 'school_review'; }).map(function (x) { return x.row; }), { highlightAllYellow: true });
      writeFilteredTab_(ss, 'Non-STEM schools', heads, classified.filter(function (x) { return x.bucket === 'non_stem'; }).map(function (x) { return x.row; }), {});
    }
    if (!srcLevel || srcLevel === 'GP') {
      writeFilteredTab_(ss, 'Not 2027 GP', heads, classified.filter(function (x) { return x.bucket === 'not_2027'; }).map(function (x) { return x.row; }), {});
    }
  }
  writeFilteredTab_(ss, 'Ready after filtration', heads, ready, {});
  if (user && user.email) { try { ss.addEditor(user.email); } catch (e) { /* non-blocking if same owner */ } }
  return {
    id: ss.getId(), url: ss.getUrl(), title: title,
    counts: { total: classified.length, duplicatesRemoved: dd.duplicates, ready: ready.length, unrelated: unrelated.length, flagged: classified.filter(function (x) { return !x.ok; }).length }
  };
}

function createFiltrationSheet_(user, id) {
  var c = config_(id);
  if (!c.sheet && !c.gpSheet) throw new Error('Add the registration sheet link in Settings first.');
  if (!c.filterMode) throw new Error('Automated filtration sheet export is configured for Egypt AI & IoT, Deep Tech, and UAE AI & IoT.');
  if (c.gpSheet) {
    var stem = c.sheet ? buildOneFiltrationSheet_(user, id, 'STEM', c.sheet, c.teamsTab, 'STEM', c) : null;
    var gp = buildOneFiltrationSheet_(user, id, 'GP', c.gpSheet, c.gpTab, 'GP', c);
    if (!stem && !gp) throw new Error('No registrations found in the sheets.');
    return { ok: true, dual: true, stem: stem, gp: gp };
  }
  var single = buildOneFiltrationSheet_(user, id, '', c.sheet, c.teamsTab, '', c);
  if (!single) throw new Error('No registrations found in the sheet.');
  return Object.assign({ ok: true }, single);
}
