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
var OPEN_NOW = ['seaperch-na', 'deeptech', 'iot-eg'];
var VIEWS = ['admin', 'management', 'team'];
var NAMES = { 'seaperch-na': 'SeaPerch North Africa', 'minesweepers': 'Minesweepers', 'metal-monsters': 'Metal Monsters', 'fanni': 'Fanni Mobtaker' };

function doPost(e) {
  var out;
  try {
    var req = JSON.parse(e.postData.contents || '{}');
    var user = verify_(req.idToken);
    roles_(user, req.viewAs);
    switch (req.action) {
      case 'me': out = { ok: true, email: user.email, admin: user.admin, viewer: user.viewer, view: user.view, superAdmin: user.superAdmin, open: openIds_() }; break;
      case 'summary': out = { ok: true, projects: onlyOpen_(summary_(), user) }; break;
      case 'project': canSee_(user, req.id); out = { ok: true, project: forUser_(project_(req.id), user) }; break;
      case 'markKit': canSee_(user, req.id); out = markKit_(user, req.id, req.key, req.shipped, req.note); break;
      case 'confirmMatch': canSee_(user, req.id); out = confirmMatch_(user, req.id, req.filId, req.regKey); break;
      case 'report': out = report_(user, req.ids || [], req.part || 'overview'); break;
      case 'pdf': out = pdf_(req.name, req.html); break;
      case 'voiceSession': out = voiceSession_(user); break;
      case 'saveSettings': out = saveSettings_(user, req.id, req.settings); break;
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
  if (clientId && t.aud !== clientId) throw new Error('Wrong app.');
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
  if (s.regSheet) c.sheet = s.regSheet;
  if (s.usdRate) c.usdRate = +s.usdRate;
  if (s.filSheet) c.filSheet = s.filSheet;
  ['filTeam', 'filEmail', 'member1Email', 'filMember1Email', 'filTab'].forEach(function (k) { if (s[k]) c[k] = s[k]; });
  c.confirmed = matches_(id);
  c.hideTests = !!app.hideTests;
  return c;
}

// ---------- reading sheets ----------
function readTab_(url, tab) {
  var ss = SpreadsheetApp.openByUrl(url);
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
    var members = c.membersTab ? readTab_(c.sheet, c.membersTab) : [];
    var contacts = null;
    if (c.contactTab) { try { contacts = readTab_(c.sheet, c.contactTab); } catch (e) { contacts = null; } } // tab may not exist
    var filtered = null;
    if (c.filSheet) { try { filtered = readTab_(c.filSheet, c.filTab); } catch (e) { filtered = null; } }
    out = summarize_(teams, members, c, new Date(), contacts, filtered);
    try { cache.put('proj:' + id, JSON.stringify(out), 120); } catch (e) { /* too large for cache: fine */ }
  }
  applyShipping_(out, shipping_(id)); // always fresh
  return out;
}

function summary_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('summary');
  if (hit) return JSON.parse(hit);
  var ids = Object.keys(PRESETS).concat(Object.keys(PropertiesService.getScriptProperties().getProperties())
    .filter(function (k) { return k.indexOf('settings:') === 0 && k !== 'settings:_app'; })
    .map(function (k) { return k.slice(9); }));
  var out = {};
  ids.filter(function (v, i) { return ids.indexOf(v) === i; }).forEach(function (id) {
    try { var p = project_(id); if (p) out[id] = { teams: p.teams, people: p.people, girlsPct: p.girlsPct, byTrack: p.byTrack, weekNew: p.weekNew, pending: p.pending }; }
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

function s_target_(c) { return c.target ? +c.target : (c.lastYear ? Math.round(c.lastYear * 1.1) : null); }

// Pick a column by name pattern (Contact Us forms differ per project).
function pick_(row, re) { for (var k in row) if (re.test(k)) return row[k]; return ''; }

function summarize_(teamRows, memberRows, c, now, contactRows, filteredRows) {
  var hidden = 0;
  var rows = teamRows.filter(function (r) { if (c.hideTests && isTest_(r, c)) { hidden++; return false; } return true; });
  var isPaid = c.paidId ? function (r) { return String(r[c.paidId] || '').trim() !== ''; }
    : function (r) { return !c.status || String(r[c.status] || '').trim().toLowerCase() === String(c.paidValue || '').toLowerCase(); };
  var paid = rows.filter(isPaid), pending = rows.filter(function (r) { return !isPaid(r); });

  // members joined by team name (paid teams only)
  var paidNames = {}; paid.forEach(function (r) { paidNames[String(r[c.team] || '').trim().toLowerCase()] = true; });
  var people = 0, girls = 0, gendered = 0, withMembers = {};
  (memberRows || []).forEach(function (m) {
    var nm = String(m[c.membersTeam] || '').trim().toLowerCase();
    if (!paidNames[nm]) return;
    withMembers[nm] = true;
    var keys = Object.keys(m).filter(function (k) { return c.memberGender && c.memberGender.test(k); });
    people += parseInt(m[c.membersCount], 10) || keys.filter(function (k) { return m[k]; }).length;
    keys.forEach(function (k) { var g = String(m[k] || '').toLowerCase(); if (!g) return; gendered++; if (/female|girl|أنثى|انثى/.test(g)) girls++; });
  });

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

// Overview-only people get numbers and charts only: no names, contacts, money or More details.
function forUser_(p, user) {
  if (!p || !user.viewer) return p;
  var safe = JSON.parse(JSON.stringify(p));
  ['income', 'currency', 'usdRate', 'kits', 'kitShipping', 'questions', 'hiddenTests', 'byCountry'].forEach(function (k) { delete safe[k]; });
  delete safe.matching;
  safe.lists = { teams: safe.lists.teams.map(function (t) { return { key: t.key, paid: t.paid, team: t.team, track: t.track, date: t.date, governorate: t.governorate }; }), questions: [] };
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

if (typeof module !== 'undefined') module.exports = { matchFiltration_: matchFiltration_, summarize_: summarize_, isTest_: isTest_, governorate_: governorate_, kitOf_: kitOf_, applyShipping_: applyShipping_, forUser_: forUser_, reportHtml_: reportHtml_, PRESETS: PRESETS };
