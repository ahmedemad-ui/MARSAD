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
PRESETS['deeptech'] = { kind: 'ideas', stages: ['Registered', 'Approved'], approvedStage: 'Approved', dedupe: true, levels: true,
  targetRange: { GP: [250, 300], STEM: [200, 250] }, lastYear: 473 };
PRESETS['iot-eg'] = { kind: 'ideas', stages: ['Registered', 'Approved'], approvedStage: 'Approved', dedupe: true, levels: true,
  targetRange: { GP: [250, 300], STEM: [200, 250] }, lastYear: 757 };
PRESETS['iot-ae'] = { kind: 'ideas', dedupe: true, lastYear: 524, target: 576 };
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
      case 'summary': if (req.fresh) CacheService.getScriptCache().remove('summary'); out = { ok: true, projects: onlyOpen_(summary_(), user) }; break;
      case 'project': canSee_(user, req.id); if (req.fresh) CacheService.getScriptCache().removeAll(['proj:' + req.id, 'summary']); out = { ok: true, project: forUser_(project_(req.id), user) }; break;
      case 'refresh': CacheService.getScriptCache().removeAll(allIds_().map(function (i) { return 'proj:' + i; }).concat(['summary'])); out = { ok: true }; break;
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
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('Session expired. Sign in again.');
  var t = JSON.parse(res.getContentText());
  var clientId = PropertiesService.getScriptProperties().getProperty('CLIENT_ID');
  if (clientId && clientId.split(',').map(function (x) { return x.trim(); }).concat(['84802906543-tuicm7gdkkkhv4gunt9ec7656cdlgori.apps.googleusercontent.com']).indexOf(t.aud) < 0) throw new Error('Wrong app.');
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
  CacheService.getScriptCache().removeAll(['proj:' + id, 'summary']);
  return { ok: true };
}
function config_(id) {
  var s = getSettings_(id), app = getSettings_('_app');
  var c = Object.assign({}, PRESETS[id] || {}, s);
  if (s.regSheet && sheetId_(s.regSheet)) c.sheet = s.regSheet; // a bad link in Settings never hides the agreed sheet
  if (s.usdRate) c.usdRate = +s.usdRate;
  if (s.kitNumbers) { c.kitMap = Object.assign({}, c.kitMap || {}); String(s.kitNumbers).split(/[\n,;]+/).forEach(function (l) { var m = l.match(/(\d{3,})\s*[=:→-]+\s*(.+)/); if (m) c.kitMap[m[1]] = m[2].trim(); }); }
  c.filSheet = s.filSheet && sheetId_(s.filSheet) ? s.filSheet : (PRESETS[id] || {}).filSheet;
  ['filTeam', 'filEmail', 'member1Email', 'filMember1Email', 'filTab', 'level', 'teamsTab'].forEach(function (k) { if (s[k]) c[k] = s[k]; });
  c.confirmed = matches_(id);
  c.hideTests = !!app.hideTests;
  return c;
}

// ---------- reading sheets ----------
// A sheet link from Settings may be a full link, a link without https://, or just the sheet ID.
// Anything else gives a clear message instead of Google's "Invalid argument: url".
function sheetId_(x) { var m = String(x || '').match(/\/d\/([-\w]{25,})/) || String(x || '').trim().match(/^([-\w]{25,})$/); return m ? m[1] : ''; }
function openSheet_(x) {
  var id = sheetId_(x);
  if (!id) throw new Error('The sheet link in Settings is not a Google Sheets link: "' + String(x || '').slice(0, 60) + '"');
  return SpreadsheetApp.openById(id);
}
function readTab_(url, tab) {
  var ss = openSheet_(url);
  var sh = tab ? ss.getSheetByName(tab) : ss.getSheets()[0];
  if (!sh) throw new Error('Tab not found: ' + tab);
  var values = sh.getDataRange().getDisplayValues();
  var heads = values.shift().map(function (h) { return String(h).split('|')[0].trim(); }); // Forminator "Label|type-n"
  return values.filter(function (r) { return r.join('').trim() !== ''; }).map(function (r) {
    var o = {}; heads.forEach(function (h, i) { o[h] = r[i]; }); return o;
  });
}

function project_(id) {
  var cache = CacheService.getScriptCache(), hit = cache.get('proj:' + id), out;
  if (hit) out = JSON.parse(hit);
  else {
    var c = config_(id);
    if (!c.sheet) return null;
    var teams = readTab_(c.sheet, c.teamsTab);
    autoCols_(teams[0] ? Object.keys(teams[0]) : [], c);
    var members = c.membersTab ? readTab_(c.sheet, c.membersTab) : [];
    var contacts = null;
    if (c.contactTab) { try { contacts = readTab_(c.sheet, c.contactTab); } catch (e) { contacts = null; } } // tab may not exist
    var filtered = null;
    if (c.filSheet) { try { filtered = readTab_(c.filSheet, c.filTab); } catch (e) { filtered = null; } }
    out = summarize_(teams, members, c, new Date(), contacts, filtered);
    try { cache.put('proj:' + id, JSON.stringify(out), 120); } catch (e) { /* too large for cache: fine */ }
  }
  applyShipping_(out, shipping_(id)); // always fresh
  applyMessages_(id, out);
  if (KIT_PLAN.indexOf(id) >= 0) out.kitPlan = sheetRows_('KitPlan', KIT_HEAD, id);
  if (ROBOTICS.indexOf(id) >= 0) applyPipeline_(out, sheetRows_('Pipeline', PIPE_HEAD, id));
  return out;
}

function allIds_() {
  var ids = Object.keys(PRESETS).concat(Object.keys(PropertiesService.getScriptProperties().getProperties())
    .filter(function (k) { return k.indexOf('settings:') === 0 && k !== 'settings:_app'; }).map(function (k) { return k.slice(9); }));
  return ids.filter(function (v, i) { return ids.indexOf(v) === i; });
}
function summary_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('summary');
  if (hit) return JSON.parse(hit);
  var ids = Object.keys(PRESETS).concat(Object.keys(PropertiesService.getScriptProperties().getProperties())
    .filter(function (k) { return k.indexOf('settings:') === 0 && k !== 'settings:_app'; })
    .map(function (k) { return k.slice(9); }));
  var out = {};
  ids.filter(function (v, i) { return ids.indexOf(v) === i; }).forEach(function (id) {
    try { var p = project_(id); if (p) out[id] = { teams: p.teams, people: p.people, girlsPct: p.girlsPct, byTrack: p.byTrack, byLevel: p.byLevel, weekNew: p.weekNew, prevWeekNew: p.prevWeekNew, pending: p.pending, promised: p.promised, questions: p.questions || null }; }
    catch (e) { out[id] = { error: 'Could not read the sheet.' }; }
  });
  cache.put('summary', JSON.stringify(out), 120);
  return out;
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
  for (var i = 1; i < rows.length; i++) if (rows[i][0] === projectId && String(rows[i][1]) === String(filId)) { sh.getRange(i + 1, 1, 1, 5).setValues([row]); CacheService.getScriptCache().remove('proj:' + projectId); return { ok: true }; }
  sh.appendRow(row); CacheService.getScriptCache().remove('proj:' + projectId);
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

// ---------- Kits plan & teams pipeline (MARSAD — Data → tabs "KitPlan" and "Pipeline") ----------
var KIT_HEAD = ['Project', 'Team key', 'Team', 'Kit type', 'Needed', 'Missing', 'Contact needed', 'Done', 'Note', 'By', 'On'];
var PIPE_HEAD = ['Project', 'Id', 'Contact name', 'Phone', 'Email', 'Team name', 'Center name', 'Teams', 'Added by', 'Added on'];
function sheetRows_(tab, head, projectId) {
  try {
    return dataTab_(tab, head).getDataRange().getValues().slice(1).filter(function (r) { return r[0] === projectId; }).map(function (r) {
      var o = {}; head.forEach(function (h, i) { var v = r[i]; o[h] = v instanceof Date ? Utilities.formatDate(v, 'Africa/Cairo', 'yyyy-MM-dd') : v; }); return o;
    });
  } catch (e) { return []; }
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
  CacheService.getScriptCache().remove('summary');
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

var TEST_WORD = /(^|[^a-z])(test|gie)([^a-z]|$)/i;   // a team / school named "test" or "GIE"

// A row is a test when any email is a GIE address, or the team / school / organisation says "test" or "GIE".
// Only applied when Settings → "Hide test registrations" is on (off by default, so IT tests count while we check the numbers).
function isTest_(row, c) {
  var emails = (c.email || []).map(function (k) { return String(row[k] || ''); });
  if (emails.some(function (e) { return /@gie\.(xyz|ae)\s*$/i.test(e); })) return true;
  return (c.testFields || [c.team]).some(function (k) { return TEST_WORD.test(String(row[k] || '').trim()); });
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

// Kit: "Do you need a kit?" = No → Has a kit. Yes → type from the "Which kit?" text, Settings kitMap
// (form option value → name), or worked out from the amount: amount (EGP) = (registration + kit) × dollar rate.
function kitOf_(r, c) {
  if (!/^y|نعم/i.test(String(r[c.kit] || ''))) return 'Has a kit';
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
  if (!c.memberGender) { var g = heads.filter(function (h) { return /gender|الجنس|النوع/i.test(h); }); if (g.length) c.memberGender = new RegExp('^(' + g.map(function (h) { return h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')$'); }
  return c;
}
// STEM (school) or GP (university / graduation project), from the school-or-university column or the track.
function levelOf_(r, c) {
  var t = String((c.level && r[c.level]) || r[c.track] || '').toLowerCase();
  if (/univ|grad|college|جامع|تخرج|كلية|\bgp\b/.test(t)) return 'GP';
  if (/school|stem|مدرس|ثانو|high|prep/.test(t)) return 'STEM';
  return t ? 'Not set' : '';
}

// Pick a column by name pattern (Contact Us forms differ per project).
function pick_(row, re) { for (var k in row) if (re.test(k)) return row[k]; return ''; }

function summarize_(teamRows, memberRows, c, now, contactRows, filteredRows) {
  var hidden = 0;
  var rows = teamRows.filter(function (r) { if (c.hideTests && isTest_(r, c)) { hidden++; return false; } return true; });
  // Same team sent twice (same team name + same email) → counted once. Robotics use the order ID instead.
  var duplicates = 0;
  if (c.dedupe) {
    var seen = {};
    rows = rows.filter(function (r) {
      var k = normName_(r[c.team]) + '|' + normEmail_((c.email || []).map(function (e) { return r[e]; }).filter(String)[0]);
      if (k === '|') return true;
      if (seen[k]) { duplicates++; return false; }
      seen[k] = true; return true;
    });
  }
  var isPaid = c.paidId ? function (r) { return String(r[c.paidId] || '').trim() !== ''; }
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
    if (!t.paid || !t.kit || t.kit === 'Has a kit') return;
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

// Overview-only people get numbers and charts only: no names, contacts, money or More details.
function forUser_(p, user) {
  if (!p || !user.viewer) return p;
  var safe = JSON.parse(JSON.stringify(p));
  ['income', 'currency', 'usdRate', 'kits', 'kitShipping', 'questions', 'hiddenTests', 'byCountry', 'kitPlan', 'pipeline'].forEach(function (k) { delete safe[k]; });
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
  var left = t.filter(function (x) { return x.paid && x.kit && x.kit !== 'Has a kit' && !x.shipped; });
  if (left.length) h += '<p class="t"><b>Kits not shipped yet</b></p><table>' + head + left.map(row).join('') + '</table>';
  var noMem = t.filter(function (x) { return x.paid && !x.members; });
  if (noMem.length) h += '<p class="t"><b>Paid, team names not added</b></p><table>' + head + noMem.map(row).join('') + '</table>';
  var notPaid = t.filter(function (x) { return !x.paid; });
  if (notPaid.length) h += '<p class="t"><b>Registered, not paid</b></p><table>' + head + notPaid.map(row).join('') + '</table>';
  return h;
}

if (typeof module !== 'undefined') module.exports = { autoCols_: autoCols_, levelOf_: levelOf_, applyPipeline_: applyPipeline_, matchFiltration_: matchFiltration_, summarize_: summarize_, isTest_: isTest_, governorate_: governorate_, kitOf_: kitOf_, applyShipping_: applyShipping_, forUser_: forUser_, reportHtml_: reportHtml_, PRESETS: PRESETS };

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
function applyMessages_(id, out) {
  var qs = out.lists && out.lists.questions; if (!qs || !qs.length) return;
  var L; try { L = msgLog_(id); } catch (e) { return; }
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
  CacheService.getScriptCache().removeAll(['proj:' + id, 'summary']);
}

// Gemini (text) — same free-tier key as the voice assistant.
function gemini_(prompt, json) {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_KEY');
  if (!key) throw new Error('GEMINI_KEY is not set.');
  var model = PropertiesService.getScriptProperties().getProperty('GEMINI_TEXT_MODEL') || 'gemini-flash-latest';
  var res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
    payload: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: json ? { responseMimeType: 'application/json', temperature: 0.2 } : { temperature: 0.4 } })
  });
  if (res.getResponseCode() !== 200) throw new Error('AI is busy (' + res.getResponseCode() + ').');
  var t = JSON.parse(res.getContentText()), txt = (((t.candidates || [])[0] || {}).content || { parts: [] }).parts.map(function (x) { return x.text || ''; }).join('');
  return json ? JSON.parse(txt.replace(/^```json|```$/g, '').trim()) : txt;
}

// Reply settings per project: replyFrom (the competition's address, must be a "Send mail as" address in Gmail),
// replyCc (always in CC), knowledge (handbook, links, dates…), autoReply (on/off).
function replyCfg_(id) {
  var s = getSettings_(id);
  return { from: String(s.replyFrom || '').trim(), cc: String(s.replyCc || '').split(/[\s,;]+/).filter(function (x) { return /@/.test(x); }).join(','),
    knowledge: String(s.knowledge || '').trim(), auto: !!s.autoReply, name: NAMES[id] || id };
}
// Read the message, decide if the facts given are enough, and write the reply.
// sure=false → MARSAD does not send it by itself (a person answers).
function draftReply_(id, q) {
  var c = replyCfg_(id);
  var prompt = 'You answer emails for the competition "' + c.name + '" (organised by GIE). Read the message from the website contact form carefully.\n'
    + 'FACTS YOU MAY USE (the only source of truth):\n' + (c.knowledge || '(none)') + '\n\n'
    + 'MESSAGE\nFrom: ' + (q.name || '') + ' <' + (q.email || '') + '>\nSubject: ' + (q.subject || '') + '\n' + (q.message || '') + '\n\n'
    + 'Rules: answer ONLY with the facts above; never invent dates, prices, links or promises. Reply in the language of the message (Arabic or English). '
    + 'Warm, short, professional; greet the person by first name; end with "Best regards,\\n' + c.name + ' Team". '
    + 'sure = true only if every question in the message is fully answered by the facts AND the message is a normal question (not a complaint, refund, payment problem, partnership, media, legal, or anything sensitive or unclear). '
    + 'Return JSON: {"sure": boolean, "why": "one short line", "subject": "Re: <short subject fitting the message>", "body": "plain text reply"}';
  var d = gemini_(prompt, true);
  return { sure: !!d.sure, why: String(d.why || ''), subject: String(d.subject || ('Re: ' + (q.subject || 'Your message to ' + c.name))), body: String(d.body || '') };
}
function sendReply_(user, id, q, subject, body, auto) {
  if (!q.email || !/@/.test(q.email)) throw new Error('This message has no email address.');
  var c = replyCfg_(id), opt = { name: c.name, htmlBody: String(body || '').split(/\n/).map(function (l) { return esc_(l); }).join('<br>') };
  if (c.cc) opt.cc = c.cc;
  if (c.from) {
    if (GmailApp.getAliases().map(function (a) { return a.toLowerCase(); }).indexOf(c.from.toLowerCase()) < 0) throw new Error(c.from + ' is not a "Send mail as" address in Gmail yet. Add it in Gmail → Settings → Accounts, or clear it in Settings.');
    opt.from = c.from; opt.replyTo = c.from;
  }
  GmailApp.sendEmail(q.email, subject || 'Re: your message', String(body || ''), opt);
  markMsg_(id, q.id || msgId_(q), auto ? 'MARSAD (auto)' : user.email, auto ? 'auto' : 'by hand', subject);
  return { ok: true };
}
// Time trigger (every 15 minutes): answer the messages the facts fully cover; leave the rest for a person.
// Run installAutoReply() once from the editor.
function autoReply() {
  allIds_().forEach(function (id) {
    var c = replyCfg_(id); if (!c.auto || !c.knowledge) return;
    var p; try { CacheService.getScriptCache().remove('proj:' + id); p = project_(id); } catch (e) { return; }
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

// ---------- AI Agent analysis (per project, cached 12 hours) ----------
function analysis_(id, fresh) {
  var cache = CacheService.getScriptCache(), key = 'ai:' + id;
  if (!fresh) { var hit = cache.get(key); if (hit) return JSON.parse(hit); }
  var p = project_(id) || {}, c = config_(id);
  var facts = { project: NAMES[id] || id, kind: c.kind || 'robotics', teams: p.teams, notPaidYet: p.pending, target: c.target || null, targetRange: c.targetRange || null, lastYear: c.lastYear || null,
    newThisWeek: p.weekNew, weekBefore: p.prevWeekNew, perDayLast21: p.byDay, byTrack: p.byTrack, byLevel: p.byLevel, byGovernorate: p.byGovernorate, byCountry: p.byCountry,
    girlsPct: p.girlsPct, members: p.people, kits: p.kits, funnel: p.funnel, websiteMessages: p.questions };
  var prompt = 'You are an analyst for GIE (Egypt), which runs student competitions. Using ONLY these numbers, write a short, sharp analysis for management.\n' + JSON.stringify(facts) + '\n'
    + 'No outside sources, no other countries\' projects, no invented numbers. Plain English, short lines. '
    + 'Return JSON: {"headline": "one line", "strengths": [3-4 lines], "legacy": [2-3 lines: what this project builds over the years for GIE and the students], '
    + '"weaknesses": [3-4 lines], "fix": [3-4 concrete actions to fix the weaknesses], "grow": [3-4 concrete ways to reach more schools, students and sponsors]}';
  var a = gemini_(prompt, true);
  a.at = new Date().toISOString();
  cache.put(key, JSON.stringify(a), 43200);
  return a;
}
