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
// Last season's registrations sit in a "2025-2026" tab of the same sheets (before filtering, no accepted column).
var LAST_TAB_ = /2025\s*[-–\/]\s*2026|٢٠٢٥\s*[-–\/]\s*٢٠٢٦/;
// Egypt Deep Tech + Egypt AI & IoT: idea competitions in two levels — STEM (school) and GP (university, graduation projects).
// A column in the sheet says school or university (Settings → "School / university column"; found by name otherwise).
// Targets this year: GP 250–300 · STEM 200–250 (a range). No payment, no Order ID. Kits are free (Kits plan in More details).
PRESETS['deeptech'] = { kind: 'ideas', stages: ['Registered', 'Approved'], approvedStage: 'Approved', dedupe: true, dedupeKeep: 'last', filterMode: 'egypt', levels: true,
  teamsTab: /2026\s*[-–\/]\s*2027|٢٠٢٦\s*[-–\/]\s*٢٠٢٧/,
  gpTab: /2026\s*[-–\/]\s*2027|٢٠٢٦\s*[-–\/]\s*٢٠٢٧/,
  lastTab: LAST_TAB_,
  targetRange: { GP: [250, 300], STEM: [200, 250] }, lastYear: 473, ideaLabel: 'AI / Deep Tech' };
PRESETS['iot-eg'] = { kind: 'ideas', stages: ['Registered', 'Approved'], approvedStage: 'Approved', dedupe: true, dedupeKeep: 'last', filterMode: 'egypt', levels: true,
  sheet: 'https://docs.google.com/spreadsheets/d/1nrKhhC-NO95w2NK32NK0nozjLRQJP3EXLXPiZTv-9iY',
  teamsTab: /2026\s*[-–\/]\s*2027|٢٠٢٦\s*[-–\/]\s*٢٠٢٧/,
  gpSheet: 'https://docs.google.com/spreadsheets/d/1GPMIcgiKsWZ_Z2qU8fO6AdbAwWtFAJ-2PjMoiueMt9Q',
  gpTab: /2026\s*[-–\/]\s*2027|٢٠٢٦\s*[-–\/]\s*٢٠٢٧/,
  lastTab: LAST_TAB_,
  targetRange: { GP: [250, 300], STEM: [200, 250] }, lastYear: 757, ideaLabel: 'AI / IoT' };
PRESETS['iot-ae'] = { kind: 'ideas', dedupe: true, dedupeKeep: 'last', filterMode: 'uae', lastYear: 524, target: 576, ideaLabel: 'AI / smart tech' };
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
      case 'me': out = { ok: true, email: user.email, admin: user.admin, viewer: user.viewer, view: user.view, superAdmin: user.superAdmin, owner: !!user.owner, open: openIds_(), lastRefresh: lastRefresh_(), lastRefreshBy: lastRefreshBy_() }; break;
      case 'summary': if (req.fresh) cacheDel_('summary'); out = { ok: true, projects: onlyOpen_(summary_(), user), updated: new Date().toISOString(), lastRefresh: lastRefresh_(), lastRefreshBy: lastRefreshBy_() }; break;
      case 'project': canSee_(user, req.id); if (req.fresh) { cacheDel_('proj:' + req.id); cacheDel_('summary'); } out = { ok: true, project: forUser_(project_(req.id), user), lastRefresh: lastRefresh_(), lastRefreshBy: lastRefreshBy_() }; break;
      case 'refresh': out = refreshAll_(user); break;
      case 'draftReply': canSee_(user, req.id); if (user.viewer) throw new Error('Team only.'); out = { ok: true, draft: draftReply_(req.id, req.msg || {}) }; break;
      case 'sendReply': canSee_(user, req.id); if (user.viewer) throw new Error('Team only.'); out = sendReply_(user, req.id, req.msg || {}, req.subject, req.body, false); break;
      case 'markReplied': canSee_(user, req.id); if (user.viewer) throw new Error('Team only.'); markMsg_(req.id, req.mid, user.email, 'by hand'); out = { ok: true }; break;
      case 'analysis': canSee_(user, req.id); out = { ok: true, analysis: analysis_(req.id, !!req.fresh, !!user.viewer) }; break; // management gets its own copy, made without money
      case 'markKit': canSee_(user, req.id); out = markKit_(user, req.id, req.key, req.shipped, req.note); break;
      case 'confirmMatch': canSee_(user, req.id); out = confirmMatch_(user, req.id, req.filId, req.regKey); break;
      case 'report': out = report_(user, req.ids || [], req.part || 'overview'); break;
      case 'pdf': out = pdf_(req.name, req.html); break;
      case 'voiceSession': out = voiceSession_(user); break;
      case 'saveSettings': out = saveSettings_(user, req.id, req.settings); break;
      case 'logos': out = { ok: true, logos: logos_() }; break;
      case 'setLogo': out = setLogo_(user, req.id, req.png); break;
      case 'kitPlan': canSee_(user, req.id); out = kitPlanSave_(user, req.id, req.row || {}); break;
      case 'pipeline': canSee_(user, req.id); out = pipelineSave_(user, req.id, req.row || {}, !!req.remove); break;
      case 'interested': canSee_(user, req.id); out = interestedSave_(user, req.id, req.row || {}, !!req.remove); break;
      case 'createFiltrationSheet': canSee_(user, req.id); if (user.viewer) throw new Error('Team only.'); out = withLock_(function () { return createFiltrationSheet_(user, req.id, Object.assign({}, req, { auto: false })); }); break;
      case 'exportSheet': canSee_(user, req.id); if (user.viewer) throw new Error('Team only.'); out = exportSheet_(user, req.id, req.title, req.headers, req.rows); break;
      case 'setGov': canSee_(user, req.id); if (user.viewer) throw new Error('Team only.'); out = setGov_(user, req.id, req.key, req.governorate); break;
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
  var p = PropertiesService.getScriptProperties();
  var primary = String(p.getProperty('PRIMARY_ADMIN') || '').trim().toLowerCase();
  var eff = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
  var firstAdmin = String((p.getProperty('ADMINS') || '').split(',')[0] || '').trim().toLowerCase();
  var em = String(user.email || '').trim().toLowerCase();
  user.admin = user.superAdmin;
  user.viewer = !user.superAdmin && isViewer_(user.email);
  if (user.superAdmin && (viewAs === 'management' || viewAs === 'team')) { user.admin = false; user.viewer = viewAs === 'management'; }
  user.owner = user.admin && (primary ? em === primary : (em === eff || em === firstAdmin || /^ahmed\.?emad@/i.test(em)));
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
// ---------- project logos (uploaded in Settings) ----------
// The app already shapes every logo the same way (trimmed, white background removed, fitted into a
// 400×400 transparent PNG) before it is sent. Here we only check it is that PNG and keep it in the
// "Logos" tab of MARSAD — Data (one row per project, the picture split over cells of 45,000
// characters, because a cell holds 50,000). No extra Google permission is needed.
var LOGO_CELL = 45000;
function logoTab_() {
  var ss = dataBook_(), sh = ss.getSheetByName('Logos');
  if (!sh) { sh = ss.insertSheet('Logos'); sh.appendRow(['Project', 'Saved', 'By', 'Parts', 'PNG (split)']); sh.setFrozenRows(1); }
  return sh;
}
function setLogo_(user, id, png) {
  if (!user.owner && !user.admin) throw new Error('Only admins can change Settings.');
  if (user.superAdmin && !user.owner) throw new Error('Only the primary owner can change Settings.');
  if (!/^[a-z0-9_-]+$/.test(id || '')) throw new Error('Bad project id.');
  var b64 = '';
  if (png) {
    var m = /^data:image\/png;base64,([A-Za-z0-9+\/=]+)$/.exec(String(png));
    if (!m) throw new Error('The logo must come from the upload in Settings (PNG).');
    if (m[1].length > 600000) throw new Error('The logo file is too big.');
    b64 = m[1];
  }
  var sh = logoTab_(), v = sh.getDataRange().getValues();
  for (var r = v.length - 1; r >= 1; r--) if (v[r][0] === id) sh.deleteRow(r + 1);
  if (b64) {
    var parts = [];
    for (var k = 0; k < b64.length; k += LOGO_CELL) parts.push(b64.slice(k, k + LOGO_CELL));
    sh.appendRow([id, new Date(), user.email, parts.length].concat(parts));
  }
  cacheDel_('logos');
  return { ok: true, logos: logos_() };
}
function logos_() {
  var hit = cacheGet_('logos');
  if (hit) return hit;
  var out = {}, sh = dataBook_().getSheetByName('Logos');
  if (sh) sh.getDataRange().getValues().slice(1).forEach(function (r) {
    var n = parseInt(r[3], 10) || 0;
    if (r[0] && n) out[r[0]] = 'data:image/png;base64,' + r.slice(4, 4 + n).join('');
  });
  cachePut_('logos', out, 21600);
  return out;
}

function saveSettings_(user, id, settings) {
  if (!user.owner && !user.admin) throw new Error('Only admins can change Settings.');
  if (user.superAdmin && !user.owner) throw new Error('Only the primary owner can change Settings.');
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
  if (!+c.target && PRESETS[id] && PRESETS[id].target) c.target = PRESETS[id].target; c.hideTests = app.hideTests !== false;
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
    var sheets = ss.getSheets();
    sh = sheets.filter(function (s) { return tab.test(s.getName()); })[0] || (sheets.length === 1 ? sheets[0] : null);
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

function project_(id, rebuild) {
  var out = rebuild ? null : cacheGet_('proj:' + id); // rebuild: read the sheets again and overwrite the copy (no gap with an empty cache)
  if (!out) {
    var c = config_(id);
    if (!c.sheet && !c.gpSheet) return null;
    var teams = c.sheet ? readTab_(c.sheet, c.teamsTab) : [];
    if (c.flex) teams = seasonRows_(teams, c); // Rules.gs
    if (c.gpSheet) {
      teams.forEach(function (r) { r._srcLevel = 'STEM'; });
      var gpRows = readTab_(c.gpSheet, c.gpTab);
      gpRows.forEach(function (r) { r._srcLevel = 'GP'; });
      teams = teams.concat(c.stTab ? startupTab_(c) : [], gpRows); // Rules.gs: Deep Tech's startups
    }
    if (c.stTab && !teams.length) return null; // the new season's sheet is still empty: nothing to show yet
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
    if (c.stTab && filtered) { try { filtered = filtered.concat(readTab_(c.filSheetGp || c.filSheet, 'After filtration - Startups')); } catch (e) { /* no startups */ } }
    out = summarize_(teams, members, c, new Date(), contacts, filtered);
    try { out.lastYearLive = lastYearLive_(id, c); } catch (e) { out.lastYearLive = null; }
    if (out.lastYearLive) out.lastYear = out.lastYearLive.total; // read from last year's tab, not typed
    if (filtered) out.ideaToCheck = filtered.filter(function (f) { var v = String(f['MARSAD check'] || f['Review Flag'] || '').trim(); return /is (the idea|it) about/i.test(v); }).length; // ideas only; the other marks are not about the idea
    var tabsNow = dataTabs_(id);
    if (c.levels && out.lists && out.lists.teams) resolveOrgs_(out.lists.teams, tabsNow.orgMap);
    cachePut_('proj:' + id, out, 2100); // the automatic update (every 15 min, 30 when slowed) rewrites it before it runs out: opening is always instant
  }
  var tabs = tabsNow || dataTabs_(id);
  applyShipping_(out, tabs.ship); // always fresh, single Data sheet open
  applyMessages_(id, out, tabs.msg);
  applyGovOverrides_(out, tabs.govs);
  if (KIT_PLAN.indexOf(id) >= 0) out.kitPlan = tabs.kitPlan;
  if (ROBOTICS.indexOf(id) >= 0) {
    applyPipeline_(out, tabs.pipeline);
    applyInterested_(out, tabs.interested);
  }
  return out;
}

// ---------- last season, read from its own tab (before filtering) ----------
// Same cleaning as this season: test rows out, same team sent twice counted once (latest kept).
// Only rows dated within a year of last season's first registration count: a few teams used last year's form by
// mistake this season, and they belong to no season until Ahmed decides (they are reported as laterRows).
// cum.all[i] = teams registered from the first day up to day i+1 (day 1 = the first registration day).
function lastYearLive_(id, c) {
  if (!c.lastTab) return null;
  var key = 'ly1:' + id, hit = cacheGet_(key);
  if (hit) return hit;
  var rows = [];
  var hasTab = function (url) { try { return openSheet_(url).getSheets().some(function (x) { return c.lastTab.test(x.getName()); }); } catch (e) { return false; } };
  if (c.sheet && !hasTab(c.sheet)) c = Object.assign({}, c, { sheet: null });
  if (c.gpSheet && !hasTab(c.gpSheet)) c = Object.assign({}, c, { gpSheet: null });
  if (c.sheet) { try { rows = rows.concat(readTab_(c.sheet, c.lastTab).map(function (r) { r._srcLevel = 'STEM'; return r; })); } catch (e) { /* no tab */ } }
  if (c.gpSheet) { try { rows = rows.concat(readTab_(c.gpSheet, c.lastTab).map(function (r) { r._srcLevel = 'GP'; return r; })); } catch (e) { /* no tab */ } }
  return lastYearCount_(rows, c, key);
}
// Last season's rows (each with _srcLevel) -> days since its first registration, kept 6 hours under key.
function lastYearCount_(rows, c, key) {
  if (!rows.length) return null;
  var tests = 0;
  rows = rows.filter(function (r) { if (isTest_(r, c)) { tests++; return false; } return true; });
  var dups = 0;
  if (c.dedupe) { var dd = dedupeRows_(rows, c); rows = dd.rows; dups = dd.duplicates; }
  var dates = rows.map(function (r) { return parseDate_(r[c.date]); });
  var first = null;
  dates.forEach(function (d) { if (d && (!first || d < first)) first = d; });
  if (!first) return null;
  var limit = first.getTime() + 365 * 864e5, later = 0, noDate = 0, last = first;
  var per = { GP: [], STEM: [] }, kept = { GP: 0, STEM: 0 };
  rows.forEach(function (r, i) {
    var d = dates[i], lv = levelOf_(r, c) === 'GP' ? 'GP' : 'STEM';
    if (!d) { noDate++; kept[lv]++; return; }
    if (d.getTime() >= limit) { later++; return; }
    if (d > last) last = d;
    var k = Math.round((d.getTime() - first.getTime()) / 864e5);
    per[lv][k] = (per[lv][k] || 0) + 1; kept[lv]++;
  });
  var len = Math.round((last.getTime() - first.getTime()) / 864e5) + 1;
  var cum = { all: [], GP: [], STEM: [] }, g = 0, s = 0;
  for (var k = 0; k < len; k++) { g += per.GP[k] || 0; s += per.STEM[k] || 0; cum.GP.push(g); cum.STEM.push(s); cum.all.push(g + s); }
  var out = { opened: iso_(first), closed: iso_(last), days: len, total: kept.GP + kept.STEM, byLevel: { GP: kept.GP, STEM: kept.STEM },
    tests: tests, duplicates: dups, laterRows: later, noDate: noDate, cum: cum, before: 'filtering' };
  cachePut_(key, out, 21600); // last season does not change: read it again every 6 hours at most
  return out;
}

// Who made the last refresh: 'auto' (the automatic refresh every few minutes) or 'button' (Refresh data).
function lastRefreshBy_() {
  try { var p = PropertiesService.getScriptProperties(), by = p.getProperty('LAST_REFRESH_BY') || '';
    return by === 'auto' ? 'auto:' + (p.getProperty('WARM_EVERY') || String(WARM_BASE_)) : by; } catch (e) { return ''; }
}
function lastRefresh_() { try { return PropertiesService.getScriptProperties().getProperty('LAST_REFRESH') || ''; } catch (e) { return ''; } }
function allIds_() {
  var ids = Object.keys(PRESETS).concat(Object.keys(PropertiesService.getScriptProperties().getProperties())
    .filter(function (k) { return k.indexOf('settings:') === 0 && k !== 'settings:_app'; }).map(function (k) { return k.slice(9); }));
  return ids.filter(function (v, i) { return ids.indexOf(v) === i; });
}
function summary_(rebuild) {
  var hit = rebuild ? null : cacheGet_('summary');
  if (hit) return hit;
  var out = {};
  allIds_().forEach(function (id) {
    var c = config_(id);
    if (!c.sheet) return;
    try { var p = project_(id); if (p) out[id] = { teams: p.teams, people: p.people, girlsPct: p.girlsPct, boysPct: p.boysPct, byTrack: p.byTrack, byLevel: p.byLevel, weekNew: p.weekNew, prevWeekNew: p.prevWeekNew, pending: p.pending, promised: p.promised, questions: p.questions || null, updated: p.updated, lastYearLive: p.lastYearLive || null, byDay: p.byDay,
      approved: p.matching ? p.matching.sure : null, toCheck: p.matching ? p.matching.review + p.matching.notFound : 0, ideaToCheck: p.ideaToCheck || 0, linked: true }; }
    catch (e) { out[id] = { error: 'Could not read the sheet.' }; }
  });
  cachePut_('summary', out, 2100);
  return out;
}
// Optional 5-min background warm trigger (run installWarmTrigger() once in Apps Script) so Home, projects & AI load instantly.
// The automatic refresh (every 15 minutes, see installWarmTrigger): the same as the Refresh data button, so the
// numbers before and after filtration stay current without anyone pressing it. 1) add new registrations to each
// open project's filtration sheet, 2) read every sheet again and overwrite the saved copies (never emptied first,
// so a page opened meanwhile is still instant), 3) note the time, which every page shows under Refresh data.
// Safety brake: Google allows 6 hours a day of automatic runs per account. warmAll keeps a running total for the
// day (Cairo time). Normally every 15 minutes; past 4 hours of runs in a day it slows to every 30, so it never hits the limit.
var WARM_BASE_ = 15, WARM_SLOW_ = [[14400, 30]];
function warmAll() {
  var P = PropertiesService.getScriptProperties(), t0 = Date.now();
  var day = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd'), st = P.getProperties();
  var used = st.WARM_DAY === day ? Number(st.WARM_SECS || 0) : 0, every = WARM_BASE_;
  WARM_SLOW_.forEach(function (r) { if (used > r[0] && every === WARM_BASE_) every = r[1]; });
  if (every > WARM_BASE_ && st.LAST_REFRESH && t0 - new Date(st.LAST_REFRESH).getTime() < (every - 1) * 60000) return 'slowed: every ' + every + ' min';
  try { warmRun_(); } finally {
    P.setProperties({ WARM_DAY: day, WARM_SECS: String(Math.round(used + (Date.now() - t0) / 1000)), WARM_EVERY: String(every) });
  }
  return 'ok';
}
// Every run rereads every open project (measured Dec 12: about 1 second a project now, 2.4 s for a
// 3000-row × 118-column sheet), so the numbers are never more than 15 minutes old.
// The slow part is the filtration update, so it runs only when a registration sheet got new rows
// (it only adds new teams) and at least once an hour anyway.
// Time guard: a run stops starting new projects after 4 minutes (Google stops a run at 6); the rest go next run,
// oldest first, and the app keeps showing the last saved numbers meanwhile.
function warmRun_() {
  var P = PropertiesService.getScriptProperties(), t0 = Date.now(), old = P.getProperties(), done = 0;
  var ids = openIds_().sort(function (a, b) { return Number(old['WARM_AT_' + a] || 0) - Number(old['WARM_AT_' + b] || 0); });
  // The lock is held only while one project's filtration sheet is written (not while numbers and the analysis are made),
  // so a National ID correction or a kit save waits seconds at most, not the whole round.
  var lock = LockService.getScriptLock();
  var owner = { email: Session.getEffectiveUser().getEmail(), owner: true, admin: true };
  ids.forEach(function (id) {
    if (Date.now() - t0 > 240000) return; // left for the next run
    try {
      var c = config_(id), rows = warmRows_(c), was = String(old['WARM_FIL_' + id] || '|0').split('|');
      if (c.filterMode && (c.filSheet || c.filSheetGp) && (rows !== was[0] || t0 - Number(was[1]) > 3600000) && lock.tryLock(5000)) { // the Refresh data button may be filtering right now: then this round only rereads the sheets
        try {
          createFiltrationSheet_(owner, id, { update: true, auto: true });
          P.setProperty('WARM_FIL_' + id, rows + '|' + Date.now());
        } finally { lock.releaseLock(); }
      }
    } catch (e) {}
    try { project_(id, true); analysis_(id, false); analysis_(id, false, true); } catch (e) {}
    P.setProperty('WARM_AT_' + id, String(Date.now())); done++;
  });
  summary_(true);
  try { P.setProperties({ LAST_REFRESH: new Date().toISOString(), LAST_REFRESH_BY: 'auto' }); } catch (e) {}
  return done;
}
// How many rows the project's registration sheets have (all tabs). Changes when a new team registers.
function warmRows_(c) {
  return [c.sheet, c.gpSheet].map(sheetId_).filter(String).map(function (f) {
    try { return openSheet_(f).getSheets().map(function (s) { return s.getLastRow(); }).join('+'); } catch (e) { return 'x'; } // same opened copy project_ reuses
  }).join(',');
}
// Every 10 minutes: add new registrations to each open project's filtration sheet (append-only, as Update does).
// Runs in the background, so the dashboard never waits for it. Install once: run installAutoUpdate() in the editor.
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000); // the automatic update may be writing the same sheet
  try { return fn(); } finally { lock.releaseLock(); }
}
// Refresh data button: run the filtering again for every open project (append-only, the same as the
// 10-minute update), then drop every saved copy so the page reads every sheet again and recounts.
function refreshAll_(user) {
  var filtered = 0, busy = false;
  if (!user.viewer) {
    var lock = LockService.getScriptLock();
    if (lock.tryLock(25000)) {
      try {
        var owner = { email: Session.getEffectiveUser().getEmail(), owner: true, admin: true };
        openIds_().forEach(function (id) {
          try { var c = config_(id); if (c.filterMode && (c.filSheet || c.filSheetGp)) { createFiltrationSheet_(owner, id, { update: true, auto: true }); filtered++; } } catch (e) {}
        });
      } finally { lock.releaseLock(); }
    } else busy = true;
  }
  allIds_().forEach(function (i) { cacheDel_('proj:' + i); });
  cacheDel_('summary');
  var at = new Date().toISOString();
  try { PropertiesService.getScriptProperties().setProperties({ LAST_REFRESH: at, LAST_REFRESH_BY: 'button' }); } catch (e) {}
  return { ok: true, filtered: filtered, busy: busy, at: at, by: 'button' };
}
// Older 10-minute trigger: the filtration update is now part of the automatic refresh (warmAll), so this does nothing.
function autoUpdateFiltration() { return 'part of warmAll'; }
function autoUpdateFiltrationOld_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 'busy';
  try {
    var owner = { email: Session.getEffectiveUser().getEmail(), owner: true, admin: true };
    openIds_().forEach(function (id) {
      try { var c = config_(id); if (c.filterMode && (c.filSheet || c.filSheetGp)) createFiltrationSheet_(owner, id, { update: true, auto: true }); } catch (e) {}
    });
  } finally { lock.releaseLock(); }
  return 'ok';
}
function installAutoUpdate() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'autoUpdateFiltration') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('autoUpdateFiltration').timeBased().everyMinutes(10).create();
  return 'ok';
}

function installWarmTrigger(minutes) {
  var m = [1, 5, 10, 15, 30].indexOf(Number(minutes)) >= 0 ? Number(minutes) : WARM_BASE_; // the steps Apps Script allows
  ScriptApp.getProjectTriggers().forEach(function (t) { var h = t.getHandlerFunction(); if (h === 'warmAll' || h === 'autoUpdateFiltration') ScriptApp.deleteTrigger(t); }); // the old 10-min filtration trigger is now part of warmAll
  ScriptApp.newTrigger('warmAll').timeBased().everyMinutes(m).create();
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
var KIT_HEAD = ['Project', 'Team key', 'Team', 'Kit type', 'Needed', 'Missing', 'Contact needed', 'Done', 'Note', 'By', 'On', 'Shipped', 'Shipped on'];
var PIPE_HEAD = ['Project', 'Id', 'Contact name', 'Phone', 'Email', 'Team name', 'Center name', 'Teams', 'Added by', 'Added on'];
var INT_HEAD = ['Project', 'Id', 'Contact name', 'Phone', 'Email', 'Team name', 'Center name', 'Teams', 'Added by', 'Added on'];
var GOV_HEAD = ['Project', 'Team key', 'Governorate', 'By', 'On'];
var ORG_HEAD = ['Raw Key', 'Level', 'Canonical Name', 'Governorate', 'Source', 'Updated'];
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
  var shGov = ss.getSheetByName('GovOverrides'), govs = {};
  if (shGov) shGov.getDataRange().getValues().slice(1).forEach(function (r) {
    if (r[0] === projectId && r[1] && r[2]) govs[String(r[1])] = String(r[2]);
  });
  var shOrg = ss.getSheetByName('OrgMap'), orgMap = {};
  if (shOrg) shOrg.getDataRange().getValues().slice(1).forEach(function (r) {
    var rk = String(r[0] || '').trim(), lv = String(r[1] || '').trim();
    if (rk && r[2]) orgMap[lv + '|' + rk] = { name: String(r[2]).trim(), gov: String(r[3] || '').trim() };
  });
  return {
    ship: ship,
    msg: msg,
    govs: govs,
    orgMap: orgMap,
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
  var sh = dataTab_('KitPlan', KIT_HEAD);
  if (sh.getLastColumn() < KIT_HEAD.length) sh.getRange(1, 1, 1, KIT_HEAD.length).setValues([KIT_HEAD]); // older tab: add the Shipped columns
  var old = null; try { old = rowsFromSheet_(sh, KIT_HEAD, projectId).filter(function (x) { return String(x['Team key']) === String(r.key); })[0]; } catch (e) {}
  var shippedOn = r.shipped ? ((old && old['Shipped on']) || new Date()) : '';
  return upsert_('KitPlan', KIT_HEAD, projectId, r.key, [projectId, String(r.key), String(r.team || ''), String(r.kit || ''), +r.needed || 0, +r.missing || 0,
    !!r.contact, !!r.done, String(r.note || '').slice(0, 300), user.email, new Date(), !!r.shipped, shippedOn]);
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
  if (res.getResponseCode() !== 200) throw new Error('voice_token_failed ' + res.getResponseCode() + ' ' + String(res.getContentText()).slice(0, 180));
  var t = JSON.parse(res.getContentText()), model = '';
  try { model = liveModel_(key); } catch (e) { model = ''; } // the app falls back to its pinned models
  return { ok: true, token: t.name, model: model, voice: props.getProperty('GEMINI_VOICE') || 'Charon',
    url: 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained' };
}

// The newest Live model this key can use (same as GIE Pulse). Script property GEMINI_LIVE_MODEL pins one.
function liveModel_(key) {
  var fixed = PropertiesService.getScriptProperties().getProperty('GEMINI_LIVE_MODEL');
  if (fixed) return fixed.indexOf('models/') === 0 ? fixed : 'models/' + fixed;
  var cache = CacheService.getScriptCache(), hit = cache.get('live_model');
  if (hit) return hit;
  var list = liveModels_(key);
  if (!list.length) throw new Error('voice_no_live_model');
  cache.put('live_model', list[0], 21600);
  return list[0];
}
function liveModels_(key) {
  var res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { muteHttpExceptions: true, headers: { 'x-goog-api-key': key } });
  if (res.getResponseCode() !== 200) throw new Error('voice_models_failed ' + res.getResponseCode());
  var ver = function (n) { var m = String(n).match(/(\d+(?:\.\d+)?)/); return m ? Number(m[1]) : 0; };
  return (JSON.parse(res.getContentText()).models || [])
    .filter(function (m) { return (m.supportedGenerationMethods || []).indexOf('bidiGenerateContent') >= 0; })
    .map(function (m) { return m.name; })
    .filter(function (n) { return !/translate|transcribe|embedding|tts|image|music|lyria|robotics/i.test(n); })
    .sort(function (a, b) { return (ver(b) - ver(a)) || (/think/i.test(a) - /think/i.test(b)) || (/preview|exp/i.test(a) - /preview|exp/i.test(b)) || a.length - b.length; });
}
// Run once from the editor: lists the Live models this key can use and checks a token can be made (prints no key).
function voiceSelfTest() {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_KEY');
  if (!key) { console.log('GEMINI_KEY is missing in Script properties'); return; }
  CacheService.getScriptCache().remove('live_model');
  console.log('Live models: ' + liveModels_(key).join(', '));
  var r = voiceSession_({ email: 'selftest@marsad' });
  console.log('Token OK, model ' + r.model);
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
// The spellings here include the ones the registration forms' dropdowns use (Daqahliya, Qalioubiya, Bani Suef…),
// so teams no longer land in "Needs review" just because of how a governorate is spelled.
var GOVS = {
  'Cairo': ['cairo', 'helwan', 'القاهرة', 'القاهره', 'حلوان'], 'Giza': ['giza', '6th of october', '6 october', 'الجيزة', 'الجيزه', 'السادس من أكتوبر'], 'Alexandria': ['alexandria', 'alex', 'الإسكندرية', 'الاسكندرية', 'اسكندرية', 'الاسكندريه'],
  'Qalyubia': ['qalyubia', 'qaliubiya', 'qalioubiya', 'qaliubia', 'qalyoubia', 'qalubia', 'kalyubia', 'القليوبية', 'القليوبيه'], 'Sharqia': ['sharqia', 'sharqiya', 'sharkia', 'sharkiya', 'الشرقية', 'الشرقيه'], 'Dakahlia': ['dakahlia', 'dakahleya', 'dakahliya', 'daqahliya', 'daqahlia', 'daqahleya', 'الدقهلية', 'الدقهليه'],
  'Gharbia': ['gharbia', 'gharbiya', 'gharbeya', 'الغربية', 'الغربيه'], 'Monufia': ['monufia', 'monufiya', 'menofia', 'menoufia', 'menoufiya', 'monofiya', 'monofia', 'المنوفية', 'المنوفيه'], 'Beheira': ['beheira', 'behira', 'buhayrah', 'البحيرة', 'البحيره'], 'Kafr El Sheikh': ['kafr el sheikh', 'kafr elsheikh', 'kafr el-sheikh', 'kafr al sheikh', 'kafrelsheikh', 'كفر الشيخ'],
  'Damietta': ['damietta', 'دمياط'], 'Port Said': ['port said', 'portsaid', 'بورسعيد', 'بور سعيد'], 'Ismailia': ['ismailia', 'ismailiya', 'الإسماعيلية', 'الاسماعيلية'], 'Suez': ['suez', 'السويس'],
  'Fayoum': ['fayoum', 'fayyoum', 'faiyum', 'faiyoum', 'fayum', 'الفيوم'], 'Beni Suef': ['beni suef', 'bani suef', 'beni sweif', 'bani sweif', 'beni-suef', 'بني سويف'], 'Minya': ['minya', 'menya', 'minia', 'المنيا'], 'Assiut': ['assiut', 'asyut', 'assuit', 'أسيوط', 'اسيوط'],
  'Sohag': ['sohag', 'suhag', 'sohaj', 'سوهاج'], 'Qena': ['qena', 'kena', 'قنا'], 'Luxor': ['luxor', 'الأقصر', 'الاقصر'], 'Aswan': ['aswan', 'أسوان', 'اسوان'],
  'Red Sea': ['red sea', 'hurghada', 'البحر الأحمر', 'البحر الاحمر', 'الغردقة'], 'New Valley': ['new valley', 'الوادي الجديد'], 'Matrouh': ['matrouh', 'matruh', 'marsa matrouh', 'مطروح'],
  'North Sinai': ['north sinai', 'شمال سيناء'], 'South Sinai': ['south sinai', 'جنوب سيناء']
};
// Cities and universities/schools that sit in one governorate (used when member governorate is unclear, and for institution location).
var GOV_PLACES = [
  ['Ismailia', /suez\s*canal|قناة السويس|ismailia|الإسماعيلية|الاسماعيلية/i],
  ['Suez', /galala|الجلالة|suez\s*univ|جامعة السويس|\bsuez\b|السويس/i],
  ['Gharbia', /tanta|mahalla|samanoud|طنطا|المحلة|سمنود|الغربية|الغربيه/i],
  ['Dakahlia', /mansoura|new\s*mansoura|mans\.edu|delta\s*univ|gamasa|المنصورة|الدلتا|جمصة|الدقهلية|الدقهليه/i],
  ['Sharqia', /zagazig|zu\.edu|10th\s*of\s*ramadan|\bhti\b|الزقازيق|العاشر من رمضان|الشرقية|الشرقيه/i],
  ['Qalyubia', /benha|bu\.edu\.eg|shubra\s*el.?kheima|obour|بنها|شبرا الخيمة|العبور|القليوبية|القليوبيه/i],
  ['Monufia', /shebin|shibin|menoufia|monufia|menofia|sadat\s*city|sers|شبين الكوم|السادات|المنوفية|المنوفيه/i],
  ['Beheira', /damanhour|دمنهور|البحيرة|البحيره/i],
  ['Kafr El Sheikh', /kafr\s*el.?sheikh|kafrelsheikh|kfs\.edu|كفر الشيخ/i],
  ['Damietta', /damietta|horus|دمياط|حورس/i],
  ['Port Said', /port\s*said|portsaid|بورسعيد|بور سعيد/i],
  ['Giza', /6th\s*of\s*october|6\s*october|sixth\s*of\s*october|sheikh\s*zayed|zewail|nile\s*univ|\bnile\b.*\buniv|cairo\s*univ|cu\.edu|o6u|october\s*6|\bmsa\b|\bmust\b|new\s*giza|\bngu\b|akhbar\s*el\s*yom|\beelu\b|أكتوبر|الشيخ زايد|زويل|جامعة النيل|جامعة القاهرة|الجيزة|الجيزه/i],
  ['Cairo', /ain\s*shams|asu\.edu|helwan|maadi|nasr\s*city|new\s*cairo|al[\s-]*azhar|\bguc\b|\bgiu\b|\bauc\b|\bbue\b|\bfue\b|\bmiu\b|\bmti\b|\bcic\b|canadian\s*int|\bbuc\b|\beru\b|badr\s*univ.*cairo|shorouk|heliopolis|modern\s*acad|\beui\b|knowledge\s*hub|hertfordshire|عين شمس|حلوان|الأزهر|الازهر|المعادي|مدينة نصر|التجمع|القاهرة الجديدة|الشروق|الجامعة الألمانية|الجامعة الأمريكية|البريطانية|المستقبل|مصر الدولية|بدر|القاهرة|القاهره/i],
  ['Alexandria', /alexandria|alexu|e-?just|egypt[\s-]*japan|pharos|\bpua\b|borg\s*el\s*arab|\bbatu\b|\baast\b|arab\s*academy|الإسكندرية|الاسكندرية|اسكندرية|برج العرب|فاروس|الأكاديمية العربية/i],
  ['Fayoum', /fayoum|fayyoum|faiyum|fayum|الفيوم/i],
  ['Beni Suef', /beni[\s-]*suef|bani[\s-]*suef|nahda|\bnub\b|بني سويف|بنى سويف|النهضة/i],
  ['Minya', /minya|menya|deraya|المنيا|دراية/i],
  ['Assiut', /assiut|asyut|aun\.edu|badr\s*univ.*assiut|\bbua\b|أسيوط|اسيوط/i],
  ['Sohag', /sohag|suhag|سوهاج/i],
  ['Qena', /qena|kena|south\s*valley|\bsvu\b|قنا|جنوب الوادي/i],
  ['Luxor', /luxor|الأقصر|الاقصر/i],
  ['Aswan', /aswan|أسوان|اسوان/i],
  ['Red Sea', /red\s*sea|hurghada|البحر الأحمر|البحر الاحمر|الغردقة/i],
  ['New Valley', /new\s*valley|الوادي الجديد/i],
  ['Matrouh', /matrouh|matruh|marsa\s*matrouh|مطروح/i],
  ['North Sinai', /north\s*sinai|arish|sinai\s*univ|شمال سيناء|العريش|جامعة سيناء/i],
  ['South Sinai', /south\s*sinai|king\s*salman|\bksiu\b|جنوب سيناء|الملك سلمان/i]
];
function govMatch_(s) {
  var txt = String(s || '').toLowerCase().trim();
  if (!txt) return '';
  for (var g in GOVS) if (GOVS[g].some(function (w) { return txt.indexOf(w) >= 0; })) return g;
  for (var j = 0; j < GOV_PLACES.length; j++) if (GOV_PLACES[j][1].test(txt)) return GOV_PLACES[j][0]; // a city written instead (Tanta → Gharbia)
  return '';
}
// Order: the first member's governorate (and city), then the other members', then the university/school name.
function governorate_(state, city, others, org) {
  var g = govMatch_(String(state || '') + ' | ' + String(city || ''));
  for (var i = 0; !g && others && i < others.length; i++) g = govMatch_(others[i]);
  if (!g && org) for (var j = 0; j < GOV_PLACES.length; j++) if (GOV_PLACES[j][1].test(String(org))) { g = GOV_PLACES[j][0]; break; }
  return g || 'Needs review';
}

// ---------- Institution (university / school) name merging & location ----------
// Returns the governorate of the university or school itself (never the students' home governorate).
function orgGovOf_(org) {
  var s = String(org || '').trim();
  if (!s) return '';
  for (var j = 0; j < GOV_PLACES.length; j++) if (GOV_PLACES[j][1].test(s)) return GOV_PLACES[j][0];
  return '';
}
function cleanOrgKey_(raw) {
  return String(raw || '').toLowerCase()
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()'"]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
var STEM_SCHOOL_RULES = [
  ['STEM School 6th of October', 'Giza', /6\s*oct|6th\s*of\s*oct|sixth\s*of\s*oct|october|اكتوبر|أكتوبر|السادس من اكتوبر/i],
  ['STEM School New Cairo', 'Cairo', /new\s*cairo|القاهره الجديده|التجمع/i],
  ['STEM School Maadi', 'Cairo', /maadi|المعادي/i],
  ['STEM School Obour', 'Qalyubia', /obour|العبور/i],
  ['STEM School Dakahlia', 'Dakahlia', /dakahlia|daqahliya|dakahleya|gamasa|الدقهليه|جمصه/i],
  ['STEM School Kafr El Sheikh', 'Kafr El Sheikh', /kafr|kfs|كفر الشيخ/i],
  ['STEM School Alexandria', 'Alexandria', /alexandria|alex\b|borg\s*el\s*arab|الاسكندريه|اسكندريه|برج العرب/i],
  ['STEM School Gharbia', 'Gharbia', /gharbia|gharbeya|tanta|الغربيه|طنطا/i],
  ['STEM School Monufia', 'Monufia', /monufia|menofia|menoufia|sadat|sers|المنوفيه|السادات/i],
  ['STEM School Ismailia', 'Ismailia', /ismailia|ismailiya|الاسماعيليه/i],
  ['STEM School Assiut', 'Assiut', /assiut|asyut|اسيوط/i],
  ['STEM School Luxor', 'Luxor', /luxor|الاقصر/i],
  ['STEM School Red Sea', 'Red Sea', /red\s*sea|hurghada|البحر الاحمر|الغردقه/i],
  ['STEM School Qena', 'Qena', /qena|kena|قنا/i],
  ['STEM School Sharqia', 'Sharqia', /sharqia|sharqiya|sharkia|zagazig|الشرقيه|الزقازيق/i],
  ['STEM School Beni Suef', 'Beni Suef', /beni\s*suef|bani\s*suef|بني سويف/i],
  ['STEM School Minya', 'Minya', /minya|menya|المنيا/i],
  ['STEM School Sohag', 'Sohag', /sohag|suhag|سوهاج/i],
  ['STEM School Fayoum', 'Fayoum', /fayoum|faiyum|fayum|الفيوم/i],
  ['STEM School Qalyubia', 'Qalyubia', /qalyubia|qaliubiya|qalioubiya|qalubia|بنها|القليوبيه/i],
  ['STEM School Suez', 'Suez', /\bsuez\b|السويس/i]
];
var GP_UNIV_RULES = [
  ['New Mansoura University', 'Dakahlia', /new\s*mansoura|المنصوره الجديده/i],
  ['Delta University', 'Dakahlia', /delta\s*univ|جامعه الدلتا/i],
  ['Mansoura University', 'Dakahlia', /mansoura|mans\.edu|المنصوره/i],
  ['E-JUST', 'Alexandria', /e-?just|egypt[\s-]*japan|المصريه اليابانيه/i],
  ['AASTMT', 'Alexandria', /\baast|\baastmt\b|arab\s*academy|الاكاديميه العربيه/i],
  ['Pharos University', 'Alexandria', /pharos|\bpua\b|فاروس/i],
  ['Borg El Arab Technological University', 'Alexandria', /borg\s*el\s*arab.*tech|\bbatu\b|برج العرب التكنولوجيه/i],
  ['Alexandria University', 'Alexandria', /alexandria|alexu|الاسكندريه|اسكندريه/i],
  ['German University in Cairo', 'Cairo', /\bguc\b|german\s*univ.*cairo|الجامعه الالمانيه/i],
  ['German International University', 'Cairo', /\bgiu\b|german\s*international/i],
  ['American University in Cairo', 'Cairo', /\bauc\b|american\s*univ.*cairo|الجامعه الامريكيه/i],
  ['British University in Egypt', 'Cairo', /\bbue\b|british\s*univ|الجامعه البريطانيه/i],
  ['Future University in Egypt', 'Cairo', /\bfue\b|future\s*univ|جامعه المستقبل/i],
  ['Misr International University', 'Cairo', /\bmiu\b|misr\s*international|مصر الدوليه/i],
  ['Canadian International College', 'Cairo', /\bcic\b|canadian\s*int|الكنديه/i],
  ['Badr University in Assiut', 'Assiut', /\bbua\b|badr.*assiut|بدر.*اسيوط/i],
  ['Badr University in Cairo', 'Cairo', /\bbuc\b|badr\s*univ|جامعه بدر/i],
  ['Egyptian Russian University', 'Cairo', /\beru\b|egyptian\s*russian|المصريه الروسيه/i],
  ['MTI University', 'Cairo', /\bmti\b|modern\s*univ.*tech/i],
  ['Heliopolis University', 'Cairo', /heliopolis|هليوبوليس/i],
  ['Egypt University of Informatics', 'Cairo', /\beui\b|informatics|مصر للمعلوماتيه/i],
  ['New Cairo Technological University', 'Cairo', /new\s*cairo\s*tech|\bnctu\b|القاهره الجديده التكنولوجيه/i],
  ['Zewail City', 'Giza', /zewail|زويل/i],
  ['Nile University', 'Giza', /nile\s*univ|\bnu\b|جامعه النيل/i],
  ['October 6 University', 'Giza', /october\s*6|6\s*october|6th\s*of\s*october|\bo6u\b|6 اكتوبر|السادس من اكتوبر/i],
  ['MSA University', 'Giza', /\bmsa\b|modern\s*sciences\s*and\s*arts|اكتوبر للعلوم الحديثه/i],
  ['MUST University', 'Giza', /\bmust\b|misr\s*univ.*science|مصر للعلوم والتكنولوجيا/i],
  ['New Giza University', 'Giza', /new\s*giza|\bngu\b|الجيزه الجديده/i],
  ['EELU', 'Giza', /\beelu\b|e-?learning|التعلم الالكتروني/i],
  ['Cairo University', 'Giza', /\bcairo\s*univ|\bcu\b|cu\.edu|جامعه القاهره/i],
  ['Ain Shams University', 'Cairo', /ain\s*shams|\basu\b|asu\.edu|عين شمس/i],
  ['Helwan University', 'Cairo', /helwan|حلوان/i],
  ['Al-Azhar University', 'Cairo', /azhar|الازهر/i],
  ['HTI (10th of Ramadan)', 'Sharqia', /\bhti\b|higher\s*technological|المعهد التكنولوجي العالي|العاشر من رمضان/i],
  ['Zagazig University', 'Sharqia', /zagazig|zu\.edu|الزقازيق/i],
  ['Benha National University', 'Qalyubia', /benha\s*national|بنها الاهليه/i],
  ['Benha University', 'Qalyubia', /benha|bu\.edu|بنها/i],
  ['Tanta University', 'Gharbia', /tanta|طنطا/i],
  ['University of Sadat City', 'Monufia', /sadat\s*city|مدينه السادات/i],
  ['Menoufia University', 'Monufia', /menoufia|menofia|monufia|المنوفيه/i],
  ['Kafrelsheikh University', 'Kafr El Sheikh', /kafr\s*el\s*sheikh|kafrelsheikh|kfs\.edu|كفر الشيخ/i],
  ['Damanhour University', 'Beheira', /damanhour|دمنهور/i],
  ['Horus University', 'Damietta', /horus|حورس/i],
  ['Damietta University', 'Damietta', /damietta|دمياط/i],
  ['Port Said University', 'Port Said', /port\s*said|بورسعيد/i],
  ['Suez Canal University', 'Ismailia', /suez\s*canal|قناه السويس/i],
  ['Galala University', 'Suez', /galala|الجلاله/i],
  ['Suez University', 'Suez', /\bsuez\b|السويس/i],
  ['Fayoum University', 'Fayoum', /fayoum|faiyum|fayum|الفيوم/i],
  ['Nahda University', 'Beni Suef', /nahda|\bnub\b|النهضه/i],
  ['Beni-Suef University', 'Beni Suef', /beni\s*suef|bani\s*suef|بني سويف/i],
  ['Minia University', 'Minya', /minya|menya|المنيا/i],
  ['Assiut University', 'Assiut', /assiut|asyut|aun\.edu|اسيوط/i],
  ['Sohag University', 'Sohag', /sohag|suhag|سوهاج/i],
  ['South Valley University', 'Qena', /south\s*valley|\bsvu\b|جنوب الوادي/i],
  ['Luxor University', 'Luxor', /luxor|الاقصر/i],
  ['Aswan University', 'Aswan', /aswan|اسوان/i],
  ['New Valley University', 'New Valley', /new\s*valley|الوادي الجديد/i],
  ['Matrouh University', 'Matrouh', /matrouh|matruh|مطروح/i],
  ['Arish University', 'North Sinai', /arish|العريش/i],
  ['Sinai University', 'North Sinai', /sinai\s*univ|جامعه سيناء/i],
  ['King Salman International University', 'South Sinai', /king\s*salman|\bksiu\b|الملك سلمان/i]
];
function normOrgRule_(raw, level) {
  var s = String(raw || '').trim(), k = cleanOrgKey_(s);
  if (!k || k.length < 2 || /^(none|na|n a|null|test|testing|تجربه|لا يوجد|غير محدد|\d+)$/i.test(k)) {
    return { name: 'Needs review', gov: '' };
  }
  if (level === 'STEM') {
    var hasStem = /stem|متفوق|المتفوقين/i.test(k);
    for (var i = 0; i < STEM_SCHOOL_RULES.length; i++) {
      var sr = STEM_SCHOOL_RULES[i];
      if (sr[2].test(k) && (hasStem || /school|مدرسه|ثانوي/i.test(k))) return { name: sr[0], gov: sr[1] };
    }
    if (/^(stem|stem school|مدرسه المتفوقين|المتفوقين)$/i.test(k)) return { name: 'Needs review', gov: '' };
    return { name: s, gov: orgGovOf_(s), unknown: true };
  }
  for (var j = 0; j < GP_UNIV_RULES.length; j++) {
    var gr = GP_UNIV_RULES[j];
    if (gr[3]) continue; // skip negative/guard placeholder if any
    if (gr[2].test(k)) return { name: gr[0], gov: gr[1] };
  }
  if (/^(university|univ|college|جامعه|كليه)$/i.test(k)) return { name: 'Needs review', gov: '' };
  return { name: s, gov: orgGovOf_(s), unknown: true };
}
// One-time AI normalization for unrecognized university/school names, cached permanently in MARSAD — Data → OrgMap.
function resolveOrgs_(teams, orgMap) {
  if (!teams || !teams.length) return;
  orgMap = orgMap || {};
  var missing = {}, missList = [];
  teams.forEach(function (t) {
    if (t.level !== 'GP' && t.level !== 'STEM') return;
    var r = normOrgRule_(t.org, t.level);
    if (!r.unknown) { t.orgName = r.name; t.orgGov = r.gov; return; }
    var rk = cleanOrgKey_(t.org), mk = t.level + '|' + rk;
    if (orgMap[mk]) { t.orgName = orgMap[mk].name; t.orgGov = orgMap[mk].gov || orgGovOf_(t.org); return; }
    t.orgName = r.name; t.orgGov = r.gov;
    if (!missing[mk] && missList.length < 25) { missing[mk] = true; missList.push({ mk: mk, rk: rk, level: t.level, raw: t.org }); }
  });
  if (!missList.length) return;
  try {
    var key = PropertiesService.getScriptProperties().getProperty('GEMINI_KEY');
    if (!key) return;
    var prompt = 'Normalize these Egyptian university/school names for a competition dashboard.\n'
      + 'Return ONLY JSON mapping each "id" to {"name":"Canonical English Name","gov":"Egyptian Governorate"}.\n'
      + 'Use standard English names like "Mansoura University", "STEM School Dakahlia". Use the governorate where the INSTITUTION is located (e.g. Cairo University -> Giza, Suez Canal University -> Ismailia, STEM Obour -> Qalyubia, STEM Fayoum -> Fayoum).\n'
      + 'If a value is meaningless/unclear, set {"name":"Needs review","gov":""}.\nItems:\n'
      + JSON.stringify(missList.map(function (x) { return { id: x.mk, level: x.level, raw: x.raw }; }));
    var res = gemini_(prompt, true, true);
    if (!res || typeof res !== 'object') return;
    var sh = dataTab_('OrgMap', ORG_HEAD), now = new Date();
    missList.forEach(function (x) {
      var ans = res[x.mk];
      if (!ans || !ans.name) return;
      var nm = String(ans.name).trim(), gv = String(ans.gov || orgGovOf_(nm) || orgGovOf_(x.raw) || '').trim();
      orgMap[x.mk] = { name: nm, gov: gv };
      sh.appendRow([x.rk, x.level, nm, gv, 'AI', now]);
    });
    teams.forEach(function (t) {
      if (t.level !== 'GP' && t.level !== 'STEM') return;
      var mk = t.level + '|' + cleanOrgKey_(t.org);
      if (orgMap[mk]) { t.orgName = orgMap[mk].name; t.orgGov = orgMap[mk].gov || t.orgGov; }
    });
  } catch (e) { /* keep rule-based fallback cleanly */ }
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

// ---------- Missing / wrong data (idea competitions) ----------
// Egyptian national ID: 14 digits = century (2 = 1900s, 3 = 2000s) + YYMMDD + governorate code + 4 digits + check digit.
var NID_GOV = { '01': 1, '02': 1, '03': 1, '04': 1, '11': 1, '12': 1, '13': 1, '14': 1, '15': 1, '16': 1, '17': 1, '18': 1, '19': 1,
  '21': 1, '22': 1, '23': 1, '24': 1, '25': 1, '26': 1, '27': 1, '28': 1, '29': 1, '31': 1, '32': 1, '33': 1, '34': 1, '35': 1, '88': 1 };
function toLatinDigits_(v) { return String(v == null ? '' : v).replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x660); }).replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x6F0); }); }
function nidProblem_(v) {
  var raw = toLatinDigits_(v).trim();
  if (!raw) return 'National ID empty';
  var d = raw.replace(/[\s\-.]/g, '');
  if (/\D/.test(d)) return 'National ID has letters or symbols';
  if (d.length !== 14) return 'National ID has ' + d.length + ' digits (needs 14)';
  if (/^(\d)\1+$/.test(d) || /^(0123456789|1234567890)/.test(d)) return 'National ID is not real (repeated digits)';
  if (d[0] !== '2' && d[0] !== '3') return 'National ID: first digit must be 2 or 3';
  var y = (d[0] === '2' ? 1900 : 2000) + parseInt(d.substr(1, 2), 10), m = parseInt(d.substr(3, 2), 10), dd = parseInt(d.substr(5, 2), 10);
  var bd = new Date(y, m - 1, dd);
  if (m < 1 || m > 12 || bd.getMonth() !== m - 1 || bd.getDate() !== dd) return 'National ID: birth date inside it is not real';
  if (bd.getTime() > Date.now()) return 'National ID: birth date is in the future';
  if (!NID_GOV[d.substr(7, 2)]) return 'National ID: governorate code ' + d.substr(7, 2) + ' does not exist';
  return '';
}
function nameProblem_(en, ar) {
  var pick = String(en || '').trim() || String(ar || '').trim();
  if (!pick) return 'Name empty';
  var words = pick.split(/\s+/).filter(function (w) { return w.replace(/[^A-Za-z؀-ۿ]/g, '').length >= 2; });
  if (words.length < 3) return 'Name not complete (' + words.length + ' of 3 names)';
  return '';
}
function emailProblem_(v) {
  var e = String(v || '').trim();
  if (!e) return 'Email empty';
  if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(e)) return 'Email not valid';
  return '';
}
// One row per person with a problem: team, who, the problems, the person's own mobile and the supervisor's.
function dataIssues_(rows, c) {
  var out = [];
  rows.forEach(function (r) {
    var keys = Object.keys(r);
    var col = function (re, not) { for (var i = 0; i < keys.length; i++) if (re.test(keys[i]) && !(not && not.test(keys[i]))) return keys[i]; return ''; };
    var team = String(r[c.team] || '').trim(), level = c.levels ? levelOf_(r, c) : '';
    var sup = { name: col(/^supervisor\s*(full\s*)?name/i), email: col(/^supervisor.*e-?mail/i), phone: col(/^supervisor.*(phone|mobile)/i), nid: col(/^supervisor.*national/i) };
    var supName = sup.name ? String(r[sup.name] || '').trim() : String(r[c.supervisor] || '').trim();
    var supPhone = String((sup.phone ? r[sup.phone] : r[c.phone]) || '').trim();
    var org = String(r[c.org] || pick_(r, /universit|institution|school\s*name|جامعة|مدرسة/i) || '').trim();
    var add = function (who, name, phone, email, probs, nid) {
      probs = probs.filter(Boolean);
      if (!probs.length) return;
      out.push({ key: team + '|' + who, team: team, level: level, org: org, who: who, name: name, phone: phone, email: email,
        nid: String(nid == null ? '' : nid).trim(),                // the national ID exactly as typed in the form
        supervisor: supName, supervisorPhone: supPhone, supervisorEmail: String(r[sup.email] || '').trim(), problems: probs,
        kinds: probs.map(function (p) { return /^National ID/.test(p) ? 'id' : /^Name/.test(p) ? 'name' : 'email'; }) });
    };
    add('Supervisor', supName, supPhone, String(r[sup.email] || '').trim(), [
      sup.name ? nameProblem_(r[sup.name], '') : '',
      sup.email ? emailProblem_(r[sup.email]) : '',
      sup.nid ? nidProblem_(r[sup.nid]) : ''], sup.nid ? r[sup.nid] : '');
    var n = parseInt(toLatinDigits_(r[col(/number\s*of\s*(team\s*)?members|عدد/i)]), 10) || 0;
    for (var i = 1; i <= 12; i++) {
      var pre = new RegExp('^member\\s*' + i + '\\b', 'i');
      var en = col(new RegExp(pre.source + '.*(full\\s*)?name.*english|' + pre.source + '.*name(?!.*arabic)', 'i')), ar = col(new RegExp(pre.source + '.*arabic', 'i'));
      var em = col(new RegExp(pre.source + '.*e-?mail', 'i')), ph = col(new RegExp(pre.source + '.*(phone|mobile)', 'i')), id = col(new RegExp(pre.source + '.*national', 'i'));
      if (!en && !ar && !em && !id) continue;                     // the form has no such member
      var any = [en, ar, em, ph, id].some(function (k) { return k && String(r[k] || '').trim(); });
      if (!any && (!n || i > n)) continue;                         // member slot not used
      add('Member ' + i, String(r[en] || r[ar] || '').trim(), String(r[ph] || '').trim(), String(r[em] || '').trim(), [
        (en || ar) ? nameProblem_(r[en], r[ar]) : '',
        em ? emailProblem_(r[em]) : '',
        id ? nidProblem_(r[id]) : ''], id ? r[id] : '');
    }
  });
  return out;
}
function issueCounts_(list) {
  var people = function (k) { return list.filter(function (x) { return x.kinds.indexOf(k) >= 0; }).length; };
  var teams = {}; list.forEach(function (x) { teams[x.team] = 1; });
  return { id: people('id'), name: people('name'), email: people('email'), people: list.length, teams: Object.keys(teams).length };
}

// A list the person sees in the app → a new Google Sheet on THEIR Drive (owner = them, or editor if Drive refuses).
function exportSheet_(user, id, title, headers, rows) {
  headers = (headers || []).map(function (h) { return String(h).slice(0, 80); }).slice(0, 40);
  rows = (rows || []).slice(0, 10000).map(function (r) { return headers.map(function (_, i) { var v = (r || [])[i]; return v == null ? '' : String(v).slice(0, 5000); }); });
  if (!headers.length) throw new Error('Nothing to export.');
  var name = (NAMES[id] || id) + ' — ' + String(title || 'List').slice(0, 80) + ' ' + Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm');
  var ss = SpreadsheetApp.create(name), sh = ss.getSheets()[0];
  sh.setName(String(title || 'List').replace(/[\[\]*?:\/\\]/g, ' ').slice(0, 90));
  var all = [headers].concat(rows);
  sh.getRange(1, 1, all.length, headers.length).setValues(all).setVerticalAlignment('middle').setWrap(true);
  sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#1E1B4B').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  try { sh.getRange(1, 1, all.length, headers.length).createFilter(); } catch (e) {}
  for (var i = 1; i <= headers.length; i++) sh.setColumnWidth(i, /problem|what is wrong|notes/i.test(headers[i - 1]) ? 320 : /email/i.test(headers[i - 1]) ? 240 : 170);
  if (rows.length) sh.setRowHeights(2, rows.length, 28);
  try { DriveApp.getFileById(ss.getId()).setOwner(user.email); } catch (e) { try { ss.addEditor(user.email); } catch (e2) {} }
  return { ok: true, url: ss.getUrl(), title: name, rows: rows.length };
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
  var seen = {}, kept = [], dupRows = [], dups = 0;
  var keyLabel = function (k) { return k.indexOf('te:') === 0 ? 'Same team name + email' : k.indexOf('em:') === 0 ? 'Same supervisor + member1 email' : 'Same team name + phone'; };
  ordered.forEach(function (r) {
    var ks = keysOf(r);
    if (!ks.length) { kept.push(r); return; }
    var hit = ks.filter(function (k) { return seen[k]; })[0];
    if (hit) {
      dups++;
      dupRows.push({ row: r, reason: 'Duplicate (' + keyLabel(hit) + (keepLast ? ' — newer submission kept' : ' — earlier submission kept') + ')' });
      return;
    }
    ks.forEach(function (k) { seen[k] = true; });
    kept.push(r);
  });
  if (keepLast) kept.reverse();
  return { rows: kept, duplicates: dups, dupRows: dupRows };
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
  if (!mode) return { ok: true, yellow: false, ideaFlag: false, reasons: [], bucket: 'ready' };
  var ideaTxt = ideaTextOf_(r, c);
  var ideaOk = aiVerdict != null ? !!aiVerdict : (ideaTxt.length >= 6 && AI_IDEA_RE.test(ideaTxt));
  var reasons = [], notes = [], yellow = false, ideaFlag = false, bucket = 'ready';
  if (!ideaOk) {
    ideaFlag = true;
    yellow = true;
    notes.push('Check: is the idea about ' + (c.ideaLabel || (mode === 'uae' ? 'AI / smart tech' : 'AI / Deep Tech')) + '?');
  }
  if (mode === 'egypt') {
    var lv = levelOf_(r, c);
    if (lv === 'STEM') {
      var org = String(r[c.org] || '').trim();
      if (STEM_RE.test(org)) { /* confirmed STEM */ }
      else if (NON_STEM_RE.test(org) || !org) {
        reasons.push('Not a STEM school (' + (org || 'empty') + ')');
        yellow = true; bucket = 'non_stem';
      } else {
        reasons.push('Need review to confirm school (' + org + ')');
        yellow = true; bucket = 'school_review';
      }
    } else if (lv === 'GP') {
      var gy = gradYearOf_(r, c);
      if (gy) {
        var has2027 = /2027|٢٠٢٧|fourth|4th|final|senior|رابع|بكالوريوس/i.test(gy);
        var hasOther = /202[0-689]|203\d|٢٠٢[٠-٦٨٩]|1st|2nd|3rd|first|second|third|freshman|sophomore|junior|اولى|أولى|تانية|ثانية|تالتة|ثالثة/i.test(gy);
        if (hasOther && !has2027) {
          reasons.push('GP graduation year is not 2027 (' + gy + ')');
          yellow = true; bucket = 'not_2027';
        }
      }
    }
  }
  return { ok: reasons.length === 0, yellow: yellow, ideaFlag: ideaFlag, reasons: reasons, notes: notes, bucket: bucket };
}
function autoFilter_(rows, c) {
  if (!c.filterMode) return null;
  var counts = { total: rows.length, passed: 0, unrelated: 0, ideaCheck: 0, nonStem: 0, schoolReview: 0, notGrad2027: 0, flagged: 0 };
  var items = rows.map(function (r, idx) {
    var res = classifyRow_(r, c, null);
    if (res.ideaFlag) counts.ideaCheck++;
    if (res.ok) counts.passed++;
    else {
      counts.flagged++;
      if (res.bucket === 'non_stem') counts.nonStem++;
      else if (res.bucket === 'school_review') counts.schoolReview++;
      else if (res.bucket === 'not_2027') counts.notGrad2027++;
    }
    return { i: idx, ok: res.ok, yellow: res.yellow, ideaFlag: res.ideaFlag, bucket: res.bucket, reasons: res.reasons, notes: res.notes };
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
  var people = 0, girls = 0, boys = 0, gendered = 0, withMembers = {}, perTeam = {};
  var countRow = function (m, nm) {
    var keys = Object.keys(m).filter(function (k) { return c.memberGender && c.memberGender.test(k); });
    var t = perTeam[nm] || (perTeam[nm] = { people: 0, girls: 0, boys: 0 });
    var n = parseInt(m[c.membersCount], 10) || keys.filter(function (k) { return m[k]; }).length;
    people += n; t.people += n; var own = { people: n, girls: 0, boys: 0 };
    keys.forEach(function (k) { var g = String(m[k] || '').toLowerCase(); if (!g) return; gendered++; if (/female|girl|أنثى|انثى|بنت|^f$/.test(g)) { girls++; t.girls++; own.girls++; } else if (/male|boy|ذكر|ولد|^m$/.test(g)) { boys++; t.boys++; own.boys++; } });
    return own;
  };
  var lastMembers = {}; // a team that filled the members form twice is counted once, from its latest answer
  (memberRows || []).forEach(function (m, i) { lastMembers[String(m[c.membersTeam] || '').trim().toLowerCase()] = i; });
  (memberRows || []).forEach(function (m, i) {
    var nm = String(m[c.membersTeam] || '').trim().toLowerCase();
    if (!paidNames[nm] || lastMembers[nm] !== i) return;
    withMembers[nm] = true;
    countRow(m, nm);
  });
  // No members tab (idea / non-robotics forms): members are on the team's own row.
  // Keep robotics (seaperch-na, seaperch-asia, minesweepers, metal-monsters) strictly requiring the Members tab.
  if (!(memberRows || []).length) {
    paid.forEach(function (r) {
      var nm = String(r[c.team] || '').trim().toLowerCase();
      if (c.memberGender) Object.defineProperty(r, '_own', { value: countRow(r, nm), configurable: true }); // two teams can have the same name: each counts its own members
      if (c.kind !== 'robotics') {
        var hasMem = (c.membersCount && parseInt(r[c.membersCount], 10) > 0)
          || Object.keys(r).some(function (k) { return (/member\s*\d|العضو/i.test(k) || (c.memberGender && c.memberGender.test(k))) && String(r[k] || '').trim() !== ''; });
        if (hasMem) withMembers[nm] = true;
      }
    });
  }

  var weekAgo = now.getTime() - 7 * 864e5, twoWeeks = now.getTime() - 14 * 864e5;
  var day = function (r) { var d = parseDate_(r[c.date]); return d ? d.getTime() : 0; };
  var egypt = function (r) { return /egypt|مصر/i.test(String(r[c.country] || 'Egypt')); };
  // Other members' governorate columns, used when the first member's governorate is not clear.
  var govOf = function (r) {
    var others = Object.keys(r).filter(function (h) { return h !== c.place && /governorate|محافظ/i.test(h); }).map(function (h) { return r[h]; });
    return governorate_(r[c.place], r[c.city], others, r[c.org] || pick_(r, /universit|institution|school\s*name|جامعة|مدرسة/i));
  };
  var income = c.amount ? paid.reduce(function (s, r) { return s + (parseFloat(String(r[c.amount]).replace(/[^\d.]/g, '')) || 0); }, 0) : null;

  // stages (idea competitions). Approved = matched FOR SURE to a row of the after-filtration sheet
  // (see matchFiltration_: at least two details must agree; anything less goes to the team for review).
  var match = filteredRows ? matchFiltration_(rows, filteredRows, c, c.confirmed || {}) : null;
  var autoFil = !filteredRows && c.filterMode ? autoFilter_(rows, c) : null;
  var rowAt = new Map(); rows.forEach(function (r, i) { rowAt.set(r, i); }); // looked up once, not searched every time
  var filOf = function (r) { return match ? match.byReg[rowAt.has(r) ? rowAt.get(r) : -1] || null : null; };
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
    var mem = r._own || perTeam[String(r[c.team] || '').trim().toLowerCase()] || {};
    var orgRaw = r[c.org] || pick_(r, /universit|institution|school\s*name|جامعة|مدرسة/i) || '';
    var lv = c.levels ? levelOf_(r, c) : '';
    var orgN = c.levels && (lv === 'GP' || lv === 'STEM') ? normOrgRule_(orgRaw, lv) : null;
    return {
      key: teamKey_(r, c), paid: isP,
      team: r[c.team] || '', track: lv || cleanTrack_(r[c.track]), date: iso_(parseDate_(r[c.date])),
      country: String(r[c.country] || '').trim(), governorate: c.place && egypt(r) ? govOf(r) : '',
      rawGov: c.place ? String(r[c.place] || r[c.city] || '').trim() : '',
      stage: stageOf(r), kit: kitFor(r, isP), members: isP ? !!withMembers[String(r[c.team] || '').trim().toLowerCase()] : null,
      level: lv, people: mem.people || null,
      girls: mem.girls || 0,
      boys: mem.boys || 0,
      supervisor: r[c.supervisor] || '', phone: r[c.phone] || '', email: (c.email || []).map(function (k) { return r[k]; }).filter(String)[0] || '',
      org: orgRaw, orgName: orgN ? orgN.name : '', orgGov: orgN ? orgN.gov : '', amount: c.amount ? (parseFloat(String(r[c.amount]).replace(/[^\d.]/g, '')) || 0) : null
    };
  };
  var teams = paid.map(function (r) { return record(r, true); }).concat(pending.map(function (r) { return record(r, false); }));
  var issues = c.kind === 'ideas' ? dataIssues_(paid, c) : [];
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
    boys: gendered ? boys : null,
    girlsPct: gendered ? Math.round(girls / gendered * 100) : null,
    boysPct: gendered ? 100 - Math.round(girls / gendered * 100) : null, // whole numbers; boys = 100 − girls, so the two always add up to 100
    byTrack: c.levels ? count_(paidRecs, function (t) { return t.track; }) : count_(paid, function (r) { return cleanTrack_(r[c.track]); }),
    byCountry: c.country ? count_(paid, function (r) { return String(r[c.country] || 'Not set').trim(); }) : {},
    byGovernorate: c.place ? count_(paid.filter(egypt), govOf) : {},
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
    dataIssues: c.kind === 'ideas' ? issueCounts_(issues) : null,
    lists: { teams: teams, questions: questions || [], review: match ? match.review : [], notFound: match ? match.notFound : [], issues: issues },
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
// One key per team. A voucher payment has Order ID 0 on every team, so 0 is not a key: the submission ID (or the team name) is used instead.
function teamKey_(r, c) { var o = String(r[c.paidId] == null ? '' : r[c.paidId]).trim(); return String((o && !/^0+$/.test(o) ? o : '') || r['Submission ID'] || r[c.team] || ''); }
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
  var regKey = function (r) { return teamKey_(r, c); };
  var filId = function (f) { return keys.map(function (k) { return val(f, k, 'fil'); }).join('|'); };
  var brief = function (row, side) { var o = {}; keys.forEach(function (k) { o[k.label] = row[side === 'reg' ? k.reg : k.fil] || ''; }); return o; };
  var regByKey = {}; regRows.forEach(function (r, i) { regByKey[regKey(r)] = i; });
  var regVals = regRows.map(function (r) { return keys.map(function (k) { return val(r, k, 'reg'); }); }); // cleaned once, not once per filtration row
  var byReg = {}, review = [], notFound = [], sure = 0, taken = {};
  filRows.forEach(function (f) {
    var id = filId(f); if (!id.replace(/\|/g, '')) return;
    var dec = confirmed[id];
    if (dec && dec !== 'none' && regByKey[dec] != null) { byReg[regByKey[dec]] = f; taken[regByKey[dec]] = true; sure++; return; }
    var fv = keys.map(function (k) { return val(f, k, 'fil'); });
    var scored = regRows.map(function (r, i) {
      var rv = regVals[i];
      var same = keys.filter(function (k, j) { var a = rv[j], b = fv[j]; return a && b && a === b; }).map(function (k) { return k.label; });
      var differ = keys.filter(function (k, j) { var a = rv[j], b = fv[j]; return a && b && a !== b; }).map(function (k) { return k.label; });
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
  safe.lists = { teams: safe.lists.teams.map(function (t) { return { key: t.key, paid: t.paid, team: t.team, track: t.track, date: t.date, governorate: t.governorate, level: t.level, stage: t.stage, people: t.people, girls: t.girls, boys: t.boys, orgName: t.orgName || '', orgGov: t.orgGov || '' }; }), questions: [] };
  safe.limited = true;
  return safe;
}

function reportHtml_(id, p, part) {
  var name = NAMES[id] || id, h = '<h2>' + esc_(name) + '</h2>';
  var k = function (v, l) { return '<div class="k"><b>' + esc_(v) + '</b><span>' + esc_(l) + '</span></div>'; };
  var table = function (map) { return '<table>' + Object.keys(map || {}).sort(function (a, b) { return map[b] - map[a]; }).map(function (x) { return '<tr><td>' + esc_(x) + '</td><td style="text-align:right">' + map[x] + '</td></tr>'; }).join('') + '</table>'; };
  if (part !== 'details') {
    // Same words as the app: idea competitions count teams (no payment), robotics count paid teams. Girls AND boys always; no last-year final count (Ahmed).
    var robo = ((typeof PRESETS !== 'undefined' && PRESETS[id]) || {}).kind !== 'ideas', unit = robo ? 'paid teams' : 'teams';
    var tp = function (a, b) { var r = Math.round(a / b * 100); return r >= 100 && a < b ? 99 : r; };
    if (p.target) h += '<p class="t">' + p.teams + ' of ' + p.target + ' ' + unit + ' target (' + tp(p.teams, p.target) + '%)</p><div class="bar"><i style="width:' + Math.min(100, tp(p.teams, p.target)) + '%"></i></div><br>';
    var gb = p.girlsPct == null ? '—' : p.girlsPct + '% · ' + (p.boysPct != null ? p.boysPct : 100 - p.girlsPct) + '%';
    h += k(p.teams, unit) + k(p.weekNew, 'new in the last 7 days') + (robo ? k(p.pending, 'registered, not paid yet') : '') + k(gb, 'girls · boys');
    if (!robo && p.byLevel && Object.keys(p.byLevel).length) h += '<p class="t"><b>By track (GP / STEM)</b></p>' + table(p.byLevel);
    else if (p.byTrack && Object.keys(p.byTrack).length) h += '<p class="t"><b>By category</b></p>' + table(p.byTrack);
    return h;
  }
  var t = p.lists.teams, row = function (x) { return '<tr><td>' + esc_(x.team) + '</td><td>' + esc_(x.supervisor) + '</td><td>' + esc_(x.phone) + '</td><td>' + esc_(x.email) + '</td><td>' + esc_(x.track) + '</td></tr>'; };
  var head = '<tr><th>Team</th><th>Supervisor</th><th>Mobile</th><th>Email</th><th>Category</th></tr>';
  h += k(p.income == null ? '—' : Math.round(p.income).toLocaleString() + ' ' + (p.currency || ''), 'income') + k(p.kitShipping ? p.kitShipping.left : '—', 'kits left to ship') + k(p.questions ? p.questions.today : '—', 'questions today') + k(p.pending, 'not paid yet');
  h += '<p class="t"><b>Kits by type</b></p>' + table(p.kits);
  var left = t.filter(function (x) { return x.paid && x.kit && x.kit !== 'No kit' && x.kit !== 'Has a kit' && !x.shipped; });
  if (left.length) h += '<p class="t"><b>Kits not shipped yet</b></p><table>' + head + left.map(row).join('') + '</table>';
  var noMem = t.filter(function (x) { return x.paid && !x.members; });
  if (noMem.length) h += '<p class="t"><b>Paid, team members not added yet</b></p><table>' + head + noMem.map(row).join('') + '</table>';
  var notPaid = t.filter(function (x) { return !x.paid; });
  if (notPaid.length) h += '<p class="t"><b>Registered, not paid</b></p><table>' + head + notPaid.map(row).join('') + '</table>';
  return h;
}

if (typeof module !== 'undefined') module.exports = { autoCols_: autoCols_, levelOf_: levelOf_, applyPipeline_: applyPipeline_, applyInterested_: applyInterested_, matchFiltration_: matchFiltration_, dedupeRows_: dedupeRows_, classifyRow_: classifyRow_, autoFilter_: autoFilter_, summarize_: summarize_, isTest_: isTest_, governorate_: governorate_, orgGovOf_: orgGovOf_, normOrgRule_: normOrgRule_, kitOf_: kitOf_, applyShipping_: applyShipping_, forUser_: forUser_, reportHtml_: reportHtml_, PRESETS: PRESETS, nidProblem_: nidProblem_, nameProblem_: nameProblem_, emailProblem_: emailProblem_, dataIssues_: dataIssues_ };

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
  if (!key) throw new Error('GEMINI_KEY is not set in Script Properties.');
  var preferred = PropertiesService.getScriptProperties().getProperty('GEMINI_TEXT_MODEL');
  var models = (preferred ? [preferred] : []).concat(['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest'])
    .filter(function (v, i, a) { return v && a.indexOf(v) === i; });
  var lastCode = 0, lastErr = '', tries = fast ? 1 : 2, t0 = Date.now();
  for (var m = 0; m < models.length; m++) {
    // Fast mode (reply drafts): give up after ~12 s in total so the ready template shows quickly.
    if (fast && m > 0 && Date.now() - t0 > 12000) break;
    // A wrong key or a bad request will not get better with another model.
    if (lastCode === 400 || lastCode === 401 || lastCode === 403) break;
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
      try { lastErr = JSON.parse(res.getContentText()).error.message || ''; } catch (e) {}
      if (!fast && (lastCode === 503 || lastCode === 429)) Utilities.sleep(350 * (attempt + 1));
      if (lastCode >= 400 && lastCode < 500 && lastCode !== 429) break; // retrying the same model will not help
    }
  }
  throw new Error('AI unavailable (' + lastCode + (lastErr ? ': ' + lastErr.slice(0, 80) : '') + ').');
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
  var out, aiOk = false;
  try {
    var d = gemini_(prompt, true, true);
    out = { sure: !!d.sure, why: String(d.why || ''), subject: String(d.subject || subj), body: String(d.body || '') };
    aiOk = true;
  } catch (e) {
    out = {
      sure: false,
      why: (e && e.message ? e.message + ' — ' : '') + 'instant template ready to edit',
      subject: subj,
      body: 'Hi ' + first + ',\n\nThank you for reaching out to ' + c.name + '.\n\n'
        + (c.knowledge ? 'Here are the key competition details:\n' + c.knowledge.split('\n').slice(0, 4).join('\n') + '\n\n' : '')
        + 'Best regards,\n' + c.name + ' Team'
    };
  }
  if (aiOk) { try { CacheService.getScriptCache().put(ck, JSON.stringify(out), 3600); } catch (e) {} }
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
      throw new Error(c.from + ' is NOT added as "Send mail as" in ' + (primary || 'the backend Gmail') + '. Open Gmail (' + primary + ') → Settings → Accounts and Import → Send mail as → Add ' + c.from + ' and verify it.');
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

// ---------- Automated filtration Google Sheet export (single unified sheet, fast batch formatting, transferred to requester) ----------
function setGov_(user, projectId, key, gov) {
  if (user.viewer) throw new Error('Not allowed.');
  if (!key || !gov) throw new Error('Missing team key or governorate.');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    upsert_('GovOverrides', GOV_HEAD, projectId, key, [projectId, String(key), String(gov).trim(), user.email || '', new Date()]);
    return { ok: true, key: String(key), governorate: String(gov).trim() };
  } finally { lock.releaseLock(); }
}

function applyGovOverrides_(p, govs) {
  if (!p || !p.lists || !govs || !Object.keys(govs).length) return p;
  var changed = false;
  p.lists.teams.forEach(function (t) {
    if (govs[t.key]) { t.governorate = govs[t.key]; changed = true; }
  });
  if (changed) {
    var byGov = {};
    p.lists.teams.forEach(function (t) {
      if (t.paid && t.governorate) byGov[t.governorate] = (byGov[t.governorate] || 0) + 1;
    });
    p.byGovernorate = byGov;
  }
  return p;
}

function cleanFilHeaders_(headers) {
  var skip = /^(date|time|user\s*ip|ip\s*address|submission\s*id)$/i;
  var out = headers.filter(function (h) { return !skip.test(String(h || '').trim()); });
  // Ensure School / University column appears first if present
  var schIdx = -1;
  for (var i = 0; i < out.length; i++) {
    if (/school|university|المدرسة|الجامعة/i.test(out[i]) && !/or\s*university/i.test(out[i])) { schIdx = i; break; }
  }
  if (schIdx > 0) {
    var col = out.splice(schIdx, 1)[0];
    out.unshift(col);
  }
  return out;
}

// Most useful columns first: team, school/university, faculty, governorate, supervisor, members count, idea;
// then the members; "how did you know about us" style questions last. Same rank keeps the form's order.
function orderFilHeaders_(heads, c) {
  var rank = function (h) {
    var t = String(h || '').replace(/\u00a0/g, ' ').toLowerCase(), member = /member\s*\d|العضو/.test(t);
    if (h === c.team || (!member && /team\s*name|اسم الفريق/.test(t))) return 0;
    if (member) return 50;
    if (/know about us|if other|if partner|benefit|expect|عرفت|كيف عرفت/.test(t)) return 90;
    if (/school|university|institution|المدرسة|الجامعة/.test(t)) return 1;
    if (/faculty|college|department|الكلية|القسم/.test(t)) return 2;
    if (/governorate|محافظ/.test(t)) return 3;
    if (/supervisor/.test(t)) return /name/.test(t) ? 4 : /mail/.test(t) ? 5 : /phone|mobile/.test(t) ? 6 : 7;
    if (/number of (team )?members|عدد/.test(t)) return 8;
    if (/description|idea|project|abstract|title/.test(t) && !/[\u0600-\u06FF]/.test(t)) return 9;
    if (/فكرة|المشروع/.test(t)) return 10;
    return 40;
  };
  return heads.map(function (h, i) { return { h: h, r: rank(h), i: i }; })
    .sort(function (a, b) { return a.r - b.r || a.i - b.i; }).map(function (x) { return x.h; });
}

function readExistingNotes_(ss, tabNames, c) {
  var map = {};
  tabNames.forEach(function (nm) {
    var sh = ss.getSheetByName(nm);
    if (!sh) return;
    var vals = sh.getDataRange().getValues();
    if (vals.length < 2) return;
    var h = vals[0].map(function (x) { return String(x || '').trim(); });
    var appI = h.indexOf('Approved?'), noteI = h.indexOf('Notes');
    var teamI = c.team ? h.indexOf(c.team) : -1;
    var emailI = (c.email && c.email[0]) ? h.indexOf(c.email[0]) : -1;
    if (appI < 0 && noteI < 0) return;
    for (var r = 1; r < vals.length; r++) {
      var tk = teamI >= 0 ? normName_(vals[r][teamI]) : '';
      var ek = emailI >= 0 ? normEmail_(vals[r][emailI]) : '';
      var k = tk || ek;
      if (!k) continue;
      map[k] = {
        approved: appI >= 0 ? vals[r][appI] === true || vals[r][appI] === 'TRUE' : true,
        notes: noteI >= 0 ? String(vals[r][noteI] || '') : ''
      };
    }
  });
  return map;
}

function styleTableBatch_(sh, numRows, numCols, rowBgs, headers, opts) {
  opts = opts || {};
  sh.setFrozenRows(1);
  // Header styling
  var hdrRange = sh.getRange(1, 1, 1, numCols);
  hdrRange.setFontWeight('bold').setBackground('#1E1B4B').setFontColor('#FFFFFF').setFontSize(10).setVerticalAlignment('middle');
  sh.setRowHeight(1, 38);

  // Column widths by header semantics (clean on both laptop and mobile)
  for (var col = 1; col <= numCols; col++) {
    var h = String(headers[col - 1] || '');
    var w = 165;
    if (/^approved\??$/i.test(h)) w = 90;
    else if (/review flag|marsad check|status/i.test(h)) w = 230;
    else if (/reason/i.test(h)) w = 250;
    else if (/notes/i.test(h)) w = 190;
    else if (/school|university|المدرسة|الجامعة/i.test(h)) w = 220;
    else if (/team\s*name|اسم الفريق/i.test(h)) w = 185;
    else if (/idea|project|desc|abstract|فكرة|مشروع/i.test(h)) w = 300;
    else if (/email|البريد/i.test(h)) w = 210;
    else if (/phone|mobile|whatsapp|هاتف|موبايل/i.test(h)) w = 140;
    else if (/gender|year|grad|gov|class|track|level/i.test(h)) w = 125;
    sh.setColumnWidth(col, w);
  }

  if (numRows > 0) {
    var dataRange = sh.getRange(2, 1, numRows, numCols);
    dataRange.setBackgrounds(rowBgs)
      .setFontColor('#0F172A')
      .setFontSize(10)
      .setVerticalAlignment('middle')
      .setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP)
      .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
    SpreadsheetApp.flush();
    sh.setRowHeights(2, numRows, 36);
    try { sh.getRange(1, 1, numRows + 1, numCols).createFilter(); } catch (e) {}
  }
}

function flatCell_(v) {
  if (v == null) return '';
  if (typeof v !== 'string') return v;
  return v.replace(/\r?\n+/g, ' · ').trim();
}

function writeCleanTab_(ss, name, headers, items, opts, c, savedNotes) {
  opts = opts || {};
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clear();
  try { var fl = sh.getFilter(); if (fl) fl.remove(); } catch (e) {}

  // Team name first (frozen), then MARSAD's own columns, then the form's columns.
  var first = headers.length && headers[0] === c.team ? 1 : 0;
  var prefix = opts.isReady ? ['MARSAD check', 'Notes'] : opts.withReason ? ['Removal Reason'] : [];
  var outHeaders = headers.slice(0, first).concat(prefix, headers.slice(first));
  var numCols = outHeaders.length;

  var allRows = [outHeaders];
  var rowBgs = [];

  items.forEach(function (item, idx) {
    var r = item.row || item;
    var base = headers.map(function (h) { return flatCell_(r[h]); });
    var mid = [];
    var bg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    if (opts.isReady) {
      if (item.ideaFlag) bg = '#FEF3C7'; // soft amber: idea to check
      mid = [item.notes && item.notes.length ? item.notes.join(' · ') : '', ''];
    } else if (opts.withReason) {
      if (opts.issueTint) bg = opts.issueTint;
      mid = [item.reason || (item.reasons || []).join(' · ') || 'Flagged'];
    }
    allRows.push(base.slice(0, first).concat(mid, base.slice(first)));
    var bgRow = [];
    for (var col = 0; col < numCols; col++) bgRow.push(bg);
    rowBgs.push(bgRow);
  });

  sh.getRange(1, 1, allRows.length, numCols).setValues(allRows);
  styleTableBatch_(sh, items.length, numCols, rowBgs, outHeaders, opts);
  if (first) { try { sh.setFrozenColumns(1); sh.getRange(1, 1, allRows.length, 1).setFontWeight('bold'); } catch (e) {} }
  if (opts.tabColor) { try { sh.setTabColor(opts.tabColor); } catch (e) {} }
  return sh;
}

// The rules used for this project, in plain words (English + Arabic), for the sheet's first page and the app.
function filterRulesOf_(c, isDual) {
  var r = [
    ['Test registrations are removed (team names with "test" or "GIE", or GIE email addresses).', 'يتم حذف تسجيلات التجربة (أسماء فرق فيها "test" أو "GIE"، أو إيميلات GIE).'],
    ['Duplicates are removed and the latest submission is kept (same team name + email, or same supervisor + first member email, or same team name + phone).', 'يتم حذف التسجيلات المكررة والإبقاء على آخر تسجيل (نفس اسم الفريق + الإيميل، أو نفس المشرف + إيميل أول عضو، أو نفس اسم الفريق + الموبايل).']
  ];
  if (c.filterMode === 'egypt') {
    r.push(['STEM: STEM schools only. Other schools go to "Non-STEM"; school names that are not clear go to "School Review".', 'STEM: مدارس STEM فقط. المدارس الأخرى تذهب إلى "Non-STEM"، وأسماء المدارس غير الواضحة تذهب إلى "School Review".']);
    r.push(['GP: graduation projects of 2027 only. Other years go to "Not 2027 GP".', 'GP: مشروعات تخرج 2027 فقط. السنوات الأخرى تذهب إلى "Not 2027 GP".']);
    if (c.stTab) r.push(['Startups: any kind of project is accepted. The other rules apply to them too.', 'الشركات الناشئة: يُقبل أي نوع مشروع، وتُطبق عليها باقي القواعد.']);
  }
  r.push(['Ideas that may not be about ' + (c.ideaLabel || 'the competition topic') + ' stay in After filtration, marked in "MARSAD check" so you can review them.', 'الأفكار التي قد لا تكون عن ' + (c.ideaLabel || 'موضوع المسابقة') + ' تبقى في After filtration مع علامة في عمود "MARSAD check" للمراجعة.']);
  r.push(['Then your review: delete the row of every team that does not qualify.', 'بعدها مراجعتك: احذف صف أي فريق غير مؤهل.']);
  return r;
}

function writeSummaryTab_(ss, title, stats, isDual, userEmail, c) {
  c = c || {};
  var sh = ss.getSheetByName('Summary') || ss.insertSheet('Summary', 0);
  sh.clear();
  try { sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart(); } catch (e) {}
  try { var fl = sh.getFilter(); if (fl) fl.remove(); } catch (e) {}
  var nCols = isDual ? 4 : 2, W = isDual ? [360, 150, 130, 250] : [360, 250];
  var fil = isDual ? '"After filtration - GP" and "After filtration - STEM"' : '"After filtration"';
  var filAr = isDual ? 'After filtration - GP و After filtration - STEM' : 'After filtration';

  var row = 1;
  var band = function (text, o) {
    o = o || {};
    var rg = sh.getRange(row, 1, 1, nCols).merge().setValue(text).setWrapStrategy(SpreadsheetApp.WrapStrategy.WRAP).setVerticalAlignment('middle')
      .setFontSize(o.size || 10).setFontColor(o.color || '#0F172A').setBackground(o.bg || '#FFFFFF').setFontWeight(o.bold ? 'bold' : 'normal')
      .setHorizontalAlignment(o.rtl ? 'right' : 'left');
    sh.setRowHeight(row, o.h || 26);
    row++;
    return rg;
  };
  band(title, { size: 14, bold: true, bg: '#1E1B4B', color: '#FFFFFF', h: 44 });
  sh.getRange(row, 1, 1, nCols).setValues([isDual
    ? ['Generated  ' + Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm') + ' (Cairo)', '', 'Requested by', userEmail || '']
    : ['Generated  ' + Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm') + ' (Cairo)', 'Requested by ' + (userEmail || '')]])
    .setBackground('#EEF2FF').setFontColor('#334155').setFontSize(9).setVerticalAlignment('middle');
  sh.setRowHeight(row, 24); row++;
  row++;

  // Before you start — English + Arabic
  band('Before you start  ·  قبل أن تبدأ', { bold: true, bg: '#EDE9FE', color: '#4C1D95', h: 30, size: 11 });
  [
    ['Filter in THIS sheet only — never in a copy. MARSAD reads its numbers from this file.', 'تتم الفلترة في هذا الملف فقط — وليس في نسخة منه. مرصد يقرأ أرقامه من هذا الملف.'],
    ['To remove a team, delete its whole row in ' + fil + '.', 'لحذف فريق، احذف صفه بالكامل من تابة ' + filAr + '.'],
    ['Your changes are always kept: deleted rows, deleted tabs, edited cells and notes stay exactly as you left them, even after new teams register. New teams are only added below the existing rows.', 'تعديلاتك محفوظة دائمًا: الصفوف والتابات المحذوفة والخلايا المعدلة والملاحظات تبقى كما تركتها، حتى بعد تسجيل فرق جديدة. الفرق الجديدة تُضاف أسفل الصفوف الموجودة فقط.'],
    ['Never delete or rename ' + fil + '.', 'لا تحذف ولا تغيّر اسم ' + filAr + ' نهائيًا.'],
    ["Don't change a team's name, supervisor email or first member email in After filtration — MARSAD uses them to link each row to its registration.", 'لا تغيّر اسم الفريق أو إيميل المشرف أو إيميل أول عضو في After filtration — مرصد يربط بها كل صف بتسجيله.']
  ].forEach(function (l, i) {
    band((i + 1) + '.  ' + l[0], { bg: '#FAF5FF', h: 34 });
    band(l[1], { bg: '#FAF5FF', rtl: true, color: '#3B0764', h: 30 });
  });
  row++;

  // The numbers
  var head = row, rows = [];
  if (isDual) {
    rows.push(['Numbers', 'GP', 'STEM', 'Total']);
    var add = function (label, g, s2) { rows.push([label, g || 0, s2 || 0, (g || 0) + (s2 || 0)]); };
    add('Registered', stats.GP.raw, stats.STEM.raw);
    add('Test rows removed', stats.GP.tests, stats.STEM.tests);
    add('Duplicates removed (latest kept)', stats.GP.dups, stats.STEM.dups);
    add('Unique teams before filtration', stats.GP.unique, stats.STEM.unique);
    add('School Review (STEM)', 0, stats.STEM.schoolReview);
    add('Non-STEM school (STEM)', 0, stats.STEM.nonStem);
    add('Not 2027 GP', stats.GP.not2027, 0);
    add('Supervisor is a member', stats.GP.selfSup, stats.STEM.selfSup);
    add('Same people in a newer team', stats.GP.same, stats.STEM.same);
    add('After filtration', stats.GP.ready, stats.STEM.ready);
    add('…of them, marked in MARSAD check', stats.GP.ideaCheck, stats.STEM.ideaCheck);
    if (stats.Startups) { // Deep Tech, only when startups registered: their own lines
      var sp = stats.Startups, one = function (label, n) { rows.push([label, '', '', n || 0]); };
      one('Startups: registered', sp.raw); one('Startups: duplicates removed', sp.dups); one('Startups: supervisor is a member', sp.selfSup); one('Startups: after filtration', sp.ready);
    }
  } else {
    var st = stats.SINGLE;
    rows.push(['Numbers', 'Count']);
    rows.push(['Registered', st.raw]); rows.push(['Test rows removed', st.tests]); rows.push(['Duplicates removed (latest kept)', st.dups]);
    rows.push(['Unique teams before filtration', st.unique]);
    var TN = c.tabNames || {};
    if (st.schoolReview) rows.push([TN.schoolReview || 'School Review', st.schoolReview]);
    if (st.nonStem) rows.push([TN.nonStem || 'Non-STEM school', st.nonStem]);
    if (st.not2027) rows.push(['Not 2027 GP', st.not2027]);
    if (st.selfSup) rows.push(['Supervisor is a member', st.selfSup]);
    if (st.same) rows.push(['Same people in a newer team', st.same]);
    rows.push(['After filtration', st.ready]); rows.push(['…of them, marked in MARSAD check', st.ideaCheck]);
  }
  sh.getRange(head, 1, rows.length, nCols).setValues(rows).setFontSize(10).setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#E2E8F0', SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(head, 1, 1, nCols).setFontWeight('bold').setBackground('#312E81').setFontColor('#FFFFFF');
  sh.getRange(head, 2, rows.length, nCols - 1).setHorizontalAlignment('center');
  sh.setRowHeight(head, 32);
  for (var k = 1; k < rows.length; k++) {
    var lab = String(rows[k][0]), isReady = lab === 'After filtration';
    sh.getRange(head + k, 1, 1, nCols).setBackground(isReady ? '#DCFCE7' : (k % 2 ? '#FFFFFF' : '#F8FAFC')).setFontWeight(isReady ? 'bold' : 'normal').setFontColor('#0F172A');
    sh.setRowHeight(head + k, 28);
  }
  row = head + rows.length + 1;

  // How the numbers are read
  band('How MARSAD reads the numbers  ·  كيف يقرأ مرصد الأرقام', { bold: true, bg: '#E0F2FE', color: '#075985', h: 30, size: 11 });
  band('MARSAD counts every row in ' + fil + ' and links it to the team\'s registration (team name, supervisor email, first member email — at least two must match). A row it cannot link appears in MARSAD under More details → Data checks. "After filtration" above = the rows in those tabs right now.', { bg: '#F0F9FF', h: 48 });
  band('يعدّ مرصد كل صف في ' + filAr + ' ويربطه بتسجيل الفريق (اسم الفريق، إيميل المشرف، إيميل أول عضو — يجب أن يتطابق اثنان على الأقل). الصف الذي لا يمكن ربطه يظهر في مرصد في More details ← Data checks. رقم "After filtration" أعلاه = عدد الصفوف في هذه التابات الآن.', { bg: '#F0F9FF', rtl: true, h: 48 });
  row++;

  // How we filter
  band('How we filter  ·  أسس الفلترة', { bold: true, bg: '#DCFCE7', color: '#14532D', h: 30, size: 11 });
  filterRulesOf_(c, isDual).forEach(function (l, i) {
    band((i + 1) + '.  ' + l[0], { bg: '#F7FEF9', h: 32 });
    band(l[1], { bg: '#F7FEF9', rtl: true, color: '#14532D', h: 30 });
  });

  for (var w = 0; w < nCols; w++) sh.setColumnWidth(w + 1, W[w]);
  try { sh.setHiddenGridlines(true); } catch (e) {}
  try { sh.setTabColor('#64748B'); } catch (e) {}
  sh.setFrozenRows(0);
  return sh;
}

function processTrackForExport_(sheetUrl, tabName, srcLevel, baseCfg) {
  var raw = readTab_(sheetUrl, tabName);
  if (baseCfg.flex) raw = seasonRows_(raw, baseCfg); // Rules.gs
  if (!raw.length) return null;
  var c = Object.assign({}, baseCfg);
  if (srcLevel) raw.forEach(function (r) { r._srcLevel = srcLevel; });
  var rawHeads = Object.keys(raw[0]).filter(function (k) { return k !== '_srcLevel'; });
  autoCols_(rawHeads, c);
  var heads = orderFilHeaders_(cleanFilHeaders_(rawHeads), c);
  var nonTests = raw.filter(function (r) { return !(c.hideTests && isTest_(r, c)); });
  var testsCount = raw.length - nonTests.length;
  var dd = dedupeRows_(nonTests, c);
  var classified = dd.rows.map(function (r) {
    var cl = classifyRow_(r, c, null);
    return { row: r, ok: cl.ok, yellow: cl.yellow, ideaFlag: cl.ideaFlag, bucket: cl.bucket, reasons: cl.reasons, notes: cl.notes };
  });
  return {
    c: c, heads: heads,
    stat: {
      raw: raw.length, tests: testsCount, dups: dd.duplicates, unique: dd.rows.length,
      schoolReview: classified.filter(function (x) { return x.bucket === 'school_review'; }).length,
      nonStem: classified.filter(function (x) { return x.bucket === 'non_stem'; }).length,
      not2027: classified.filter(function (x) { return x.bucket === 'not_2027'; }).length,
      selfSup: classified.filter(function (x) { return x.bucket === 'self_sup'; }).length, // Filter.gs
      ready: classified.filter(function (x) { return x.ok; }).length,
      ideaCheck: classified.filter(function (x) { return x.ok && x.ideaFlag; }).length
    },
    ready: classified.filter(function (x) { return x.ok; }),
    dups: dd.dupRows,
    schoolReview: classified.filter(function (x) { return x.bucket === 'school_review'; }),
    nonStem: classified.filter(function (x) { return x.bucket === 'non_stem'; }),
    not2027: classified.filter(function (x) { return x.bucket === 'not_2027'; }),
    selfSup: classified.filter(function (x) { return x.bucket === 'self_sup'; })
  };
}

// ---------- filtration sheet memory ----------
// A hidden tab keeps every team the sheet has ever held, and every tab it has made, so that
// Update adds new registrations only and never brings back what the coordinator deleted.
var FIL_META = '_MARSAD memory';
var APPROVED_NOTE = 'Unticking this box does NOT change MARSAD numbers. To remove a team, delete its whole row.';

function filKey_(r, c, track) {
  var t = c.team ? normName_(r[c.team]) : '';
  var e = (c.email && c.email[0]) ? normEmail_(r[c.email[0]]) : '';
  if (!t && !e) t = Object.keys(r).filter(function (k) { return k.charAt(0) !== '_'; }).slice(0, 6).map(function (k) { return normName_(r[k]); }).join('~');
  return (track || '') + '|' + t + '|' + e;
}

function readFilMeta_(ss, plan) {
  var out = { keys: {}, tabs: {} };
  var sh = ss.getSheetByName(FIL_META);
  if (sh) {
    var v = sh.getDataRange().getValues();
    for (var i = 1; i < v.length; i++) {
      var k = String(v[i][0] || ''); if (!k) continue;
      if (k === '#tab') out.tabs[String(v[i][1] || '')] = true; else out.keys[k] = true;
    }
    return out;
  }
  // Sheets made before this memory existed: what is in the sheet now, and every team registered
  // before the day of the last Generate / Update, counts as already seen.
  var last = null, sum = ss.getSheetByName('Summary');
  if (sum) {
    out.tabs['Summary'] = true;
    var g = (String(sum.getRange(2, 1).getDisplayValue() || '') + ' ' + String(sum.getRange(2, 2).getDisplayValue() || '')).match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
    if (g) { try { last = Utilities.parseDate(g[0], 'Africa/Cairo', 'yyyy-MM-dd HH:mm'); } catch (e) {} }
  }
  if (!last) { try { last = DriveApp.getFileById(ss.getId()).getDateCreated(); } catch (e) {} }
  var dayStart = last ? new Date(last.getFullYear(), last.getMonth(), last.getDate()).getTime() : 0;
  plan.forEach(function (t) {
    var c = t.res.c, s2 = ss.getSheetByName(t.name);
    if (s2) {
      out.tabs[t.name] = true;
      var v2 = s2.getDataRange().getValues(), h = v2[0].map(function (x) { return String(x || '').trim(); });
      for (var r = 1; r < v2.length; r++) { var o = {}; h.forEach(function (k, j) { o[k] = v2[r][j]; }); out.keys[filKey_(o, c, t.track)] = true; }
    }
    if (dayStart && c.date) t.items.forEach(function (it) {
      var row = it.row || it, d = row[c.date] instanceof Date ? row[c.date] : parseDate_(row[c.date]);
      if (d && d.getTime() < dayStart) out.keys[filKey_(row, c, t.track)] = true;
    });
  });
  return out;
}

function writeFilMeta_(ss, plan, old) {
  var keys = {}, tabs = { 'Summary': true };
  if (old) { Object.keys(old.keys).forEach(function (k) { keys[k] = true; }); Object.keys(old.tabs).forEach(function (k) { tabs[k] = true; }); }
  plan.forEach(function (t) {
    t.items.forEach(function (it) { keys[filKey_(it.row || it, t.res.c, t.track)] = true; }); // seen now, even if its tab was deleted
    if (ss.getSheetByName(t.name)) tabs[t.name] = true;
  });
  var rows = [['Key', 'Tab']];
  Object.keys(tabs).forEach(function (n) { rows.push(['#tab', n]); });
  Object.keys(keys).forEach(function (k) { rows.push([k, '']); });
  var sh = ss.getSheetByName(FIL_META) || ss.insertSheet(FIL_META, ss.getSheets().length);
  sh.clear();
  sh.getRange(1, 1, rows.length, 2).setValues(rows);
  try { sh.hideSheet(); } catch (e) {}
  // Locked: only the owner of MARSAD can edit or delete it (it is what keeps deleted teams from coming back).
  try {
    if (!sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) {
      var pr = sh.protect().setDescription('MARSAD');
      var me = Session.getEffectiveUser().getEmail();
      if (me) pr.addEditor(me);
      pr.removeEditors(pr.getEditors().filter(function (u) { return u.getEmail() !== me; }));
      if (pr.canDomainEdit()) pr.setDomainEdit(false);
    }
  } catch (e) {}
}

// Adds rows under what the coordinator already has, matching the sheet's own columns by name.
function appendFilRows_(sh, items, opts) {
  var lastCol = sh.getLastColumn(); if (!lastCol) return;
  var h = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (x) { return String(x || '').trim(); });
  var rows = items.map(function (item) {
    var r = item.row || item;
    return h.map(function (k) {
      if (opts.isReady && k === 'Approved?') return true;
      if (opts.isReady && k === 'Review Flag') return item.notes && item.notes.length ? item.notes.join(' · ') : 'Ready';
      if (opts.isReady && k === 'MARSAD check') return item.notes && item.notes.length ? item.notes.join(' · ') : '';
      if (opts.isReady && k === 'Notes') return '';
      if (opts.withReason && k === 'Removal Reason') return item.reason || (item.reasons || []).join(' · ') || 'Flagged';
      return flatCell_(r[k]);
    });
  });
  var start = sh.getLastRow() + 1, n = rows.length;
  // Keep the coordinator's filter and its settings; widen it to cover the new rows.
  var f = sh.getFilter(), crit = [], fCols = 0;
  if (f) {
    fCols = f.getRange().getNumColumns();
    for (var i = 1; i <= fCols; i++) { try { crit.push(f.getColumnFilterCriteria(i)); } catch (e) { crit.push(null); } }
    f.remove();
  }
  var rng = sh.getRange(start, 1, n, lastCol);
  rng.setValues(rows);
  var bgs = items.map(function (it, i) {
    var bg = opts.isReady && it.ideaFlag ? '#FEF3C7' : (opts.issueTint || ((start + i) % 2 === 0 ? '#FFFFFF' : '#F8FAFC'));
    return h.map(function () { return bg; });
  });
  rng.setBackgrounds(bgs).setFontColor('#0F172A').setFontSize(10).setVerticalAlignment('middle')
    .setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP)
    .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
  var ai = h.indexOf('Approved?');
  if (opts.isReady && ai >= 0) { sh.getRange(start, ai + 1, n, 1).insertCheckboxes().check(); sh.getRange(1, ai + 1).setNote(APPROVED_NOTE); }
  SpreadsheetApp.flush();
  sh.setRowHeights(start, n, 36);
  if (f) {
    var nf = sh.getRange(1, 1, sh.getLastRow(), Math.max(fCols, 1)).createFilter();
    crit.forEach(function (cr, i) { if (cr) { try { nf.setColumnFilterCriteria(i + 1, cr); } catch (e) {} } });
  }
}

function createFiltrationSheet_(user, id, req) {
  var c = config_(id);
  if (!c.sheet && !c.gpSheet) throw new Error('Add the registration sheet link in Settings first.');
  if (!c.filterMode) throw new Error('Automated filtration sheet export is configured for Egypt AI & IoT, Deep Tech, and UAE AI & IoT.');
  req = req || {};

  var isDual = !!(c.levels || c.gpSheet);
  var gpRes = null, stemRes = null, singleRes = null, stRes = null;

  if (c.gpSheet) {
    if (c.sheet) stemRes = processTrackForExport_(c.sheet, c.teamsTab, 'STEM', c);
    gpRes = processTrackForExport_(c.gpSheet, c.gpTab, 'GP', c);
    if (c.stTab) stRes = processTrackForExport_(c.gpSheet, c.stTab, 'Startups', c);
  } else if (c.levels) {
    // Single sheet containing both GP and STEM
    var allRes = processTrackForExport_(c.sheet, c.teamsTab, '', c);
    if (allRes) {
      var split = function (lv) {
        var isLv = function (item) { return levelOf_(item.row || item, allRes.c) === lv; };
        var ready = allRes.ready.filter(isLv), dups = allRes.dups.filter(isLv);
        var sr = allRes.schoolReview.filter(isLv), ns = allRes.nonStem.filter(isLv), n27 = allRes.not2027.filter(isLv), ssp = allRes.selfSup.filter(isLv);
        var uniq = ready.length + sr.length + ns.length + n27.length + ssp.length;
        return {
          c: allRes.c, heads: allRes.heads,
          stat: { raw: uniq + dups.length, tests: 0, dups: dups.length, unique: uniq, schoolReview: sr.length, nonStem: ns.length, not2027: n27.length, selfSup: ssp.length, ready: ready.length, ideaCheck: ready.filter(function (x) { return x.ideaFlag; }).length },
          ready: ready, dups: dups, schoolReview: sr, nonStem: ns, not2027: n27, selfSup: ssp
        };
      };
      gpRes = split('GP');
      stemRes = split('STEM');
    }
  } else {
    singleRes = processTrackForExport_(c.sheet, c.teamsTab, '', c);
  }

  if (!gpRes && !stemRes && !singleRes && !stRes) throw new Error('No registrations found in the sheet(s).');

  var title = (NAMES[id] || id) + ' — Filtration';

  // Generate (not Update) while a sheet already exists: warn first, unless the user chose "Generate anyway".
  var existingUrl = c.filSheet || c.filSheetGp || '';
  if (!req.update && !req.force && existingUrl) {
    var exName = '';
    try { exName = openSheet_(existingUrl).getName(); } catch (e) {}
    return { ok: true, exists: true, url: existingUrl, updated: false, dual: false,
      title: 'A filtration sheet was already generated' + (exName ? ' (' + exName + ')' : '') + ' — press Update same sheet; nothing new was created',
      counts: { total: 0, duplicatesRemoved: 0, ready: 0, gpReady: 0, stemReady: 0, gpDups: 0, stemDups: 0, flagged: 0 } };
  }

  // Every tab the sheet can hold, in order.
  var plan = [];
  var tab = function (name, res, list, opts, track) { if (res) plan.push({ name: name, res: res, items: res[list] || [], opts: opts, track: track }); };
  var DUP = { withReason: true, issueTint: '#FEE2E2', tabColor: '#DC2626' }, REV = { withReason: true, issueTint: '#FEF9C3', tabColor: '#F59E0B' }, OUT = { withReason: true, issueTint: '#FFEDD5', tabColor: '#F59E0B' };
  var READY = { isReady: true, tabColor: '#16A34A' };
  if (isDual) {
    tab('After filtration - GP', gpRes, 'ready', READY, 'GP');
    tab('After filtration - STEM', stemRes, 'ready', READY, 'STEM');
    tab('After filtration - Startups', stRes, 'ready', READY, 'Startups');
    tab('Duplicates - GP', gpRes, 'dups', DUP, 'GP');
    tab('Duplicates - STEM', stemRes, 'dups', DUP, 'STEM');
    tab('Duplicates - Startups', stRes, 'dups', DUP, 'Startups');
    tab('Same people - GP', gpRes, 'same', DUP, 'GP'); // Rules.gs: one person, one team
    tab('Same people - STEM', stemRes, 'same', DUP, 'STEM');
    tab('Same people - Startups', stRes, 'same', DUP, 'Startups');
    tab('School Review - STEM', stemRes, 'schoolReview', REV, 'STEM');
    tab('Non-STEM - STEM', stemRes, 'nonStem', OUT, 'STEM');
    tab('Not 2027 GP', gpRes, 'not2027', OUT, 'GP');
    tab('Supervisor is a member - GP', gpRes, 'selfSup', DUP, 'GP');
    tab('Supervisor is a member - STEM', stemRes, 'selfSup', DUP, 'STEM');
    tab('Supervisor is a member - Startups', stRes, 'selfSup', DUP, 'Startups');
  } else {
    tab('After filtration', singleRes, 'ready', { isReady: true, always: true, tabColor: '#16A34A' }, '');
    tab('Duplicates', singleRes, 'dups', DUP, '');
    var TN = c.tabNames || {};
    tab('Same people', singleRes, 'same', DUP, ''); // Rules.gs: the flexible projects only
    tab(TN.schoolReview || 'School Review', singleRes, 'schoolReview', REV, '');
    tab(TN.nonStem || 'Non-STEM', singleRes, 'nonStem', OUT, '');
    tab('Not 2027 GP', singleRes, 'not2027', OUT, '');
    tab('Supervisor is a member', singleRes, 'selfSup', DUP, '');
  }

  var updateUrl = req.update && (req.url || existingUrl);
  var ss = null, isNew = true;
  if (updateUrl) {
    try { ss = openSheet_(updateUrl); isNew = false; } catch (e) { ss = null; }
  }
  // Automatic update (every 10 minutes): never creates a sheet, and only works on sheets that have MARSAD's memory.
  if (req.auto && (!ss || !ss.getSheetByName(FIL_META))) return { ok: true, skipped: true };
  var emptyStat = { raw: 0, tests: 0, dups: 0, unique: 0, schoolReview: 0, nonStem: 0, not2027: 0, ready: 0, ideaCheck: 0 };
  var gpS = gpRes ? gpRes.stat : emptyStat, stS = stemRes ? stemRes.stat : emptyStat;
  var sumTitle = isDual ? title + ' (GP + STEM)' : title;
  var upS = stRes ? stRes.stat : null;
  var sumStats = isDual ? { GP: gpS, STEM: stS, Startups: upS } : { SINGLE: singleRes.stat };
  var added = 0, meta = null;

  if (!ss) {
    ss = SpreadsheetApp.create(title + ' ' + Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'));
    var summarySh = writeSummaryTab_(ss, sumTitle, sumStats, isDual, user && user.email, c);
    var sh1 = ss.getSheetByName('Sheet1');
    if (sh1 && ss.getSheets().length > 1) ss.deleteSheet(sh1);
    plan.forEach(function (t) { if (t.items.length || t.opts.always) writeCleanTab_(ss, t.name, t.res.heads, t.items, t.opts, t.res.c, null); });
    ss.setActiveSheet(summarySh);
  } else {
    // Update = add NEW registrations only. The coordinator's work is kept as it is:
    // rows or tabs deleted from the sheet never come back, and edited cells are never rewritten.
    meta = readFilMeta_(ss, plan);
    plan.forEach(function (t) {
      var fresh = t.items.filter(function (it) { return !meta.keys[filKey_(it.row || it, t.res.c, t.track)]; });
      if (!fresh.length) return;
      var sh = ss.getSheetByName(t.name);
      if (sh) { appendFilRows_(sh, fresh, t.opts); if (t.opts.isReady) added += fresh.length; }
      else if (!meta.tabs[t.name]) { writeCleanTab_(ss, t.name, t.res.heads, fresh, t.opts, t.res.c, null); if (t.opts.isReady) added += fresh.length; }
      // else: the coordinator deleted this tab on purpose — leave it deleted.
    });
    // Summary: "After filtration (Ready)" is read from the tabs as the coordinator left them.
    var live = function (name) { var sh = ss.getSheetByName(name); return sh ? Math.max(0, sh.getLastRow() - 1) : 0; };
    if (isDual) { gpS = Object.assign({}, gpS, { ready: live('After filtration - GP') }); stS = Object.assign({}, stS, { ready: live('After filtration - STEM') }); if (upS) upS = Object.assign({}, upS, { ready: live('After filtration - Startups') }); sumStats = { GP: gpS, STEM: stS, Startups: upS }; }
    else { sumStats = { SINGLE: Object.assign({}, singleRes.stat, { ready: live('After filtration') }) }; }
    // Summary is MARSAD's own page (instructions + numbers): rewrite it, and bring it back first if it was deleted.
    if (added || req.moved || !ss.getSheetByName('Summary') || !req.auto) {
      var sumSh = writeSummaryTab_(ss, sumTitle, sumStats, isDual, user && user.email, c);
      try { ss.setActiveSheet(sumSh); ss.moveActiveSheet(1); } catch (e) {}
    }
  }
  writeFilMeta_(ss, plan, meta);

  // Transfer ownership to requester on GIE Workspace domain (fallback to Editor if cross-domain)
  if (req.auto) {
    if (added) { cacheDel_('proj:' + id); cacheDel_('summary'); }
    return { ok: true, auto: true, added: added };
  }
  if (isNew && user && user.email) {
    try { DriveApp.getFileById(ss.getId()).setOwner(user.email); }
    catch (e) { try { ss.addEditor(user.email); } catch (e2) {} }
  } else if (user && user.email) {
    try { ss.addEditor(user.email); } catch (e3) {}
  }

  var url = ss.getUrl();
  // Save as project's filSheet if none was linked yet (or if updated)
  var pStore = PropertiesService.getScriptProperties(), rawCfg = {};
  try { rawCfg = JSON.parse(pStore.getProperty('settings:' + id) || '{}'); } catch (e) {}
  if (!rawCfg.filSheet || !isNew || req.force) {
    rawCfg.filSheet = url;
    rawCfg.filTab = isDual ? 'After filtration - GP' : 'After filtration';
    if (isDual) { rawCfg.filSheetGp = url; rawCfg.filTabGp = 'After filtration - GP'; rawCfg.filTab = 'After filtration - STEM'; }
    pStore.setProperty('settings:' + id, JSON.stringify(rawCfg));
  }

  var up = upS || emptyStat, counts = isDual ? {
    total: gpS.unique + stS.unique + up.unique,
    duplicatesRemoved: gpS.dups + stS.dups + up.dups,
    ready: gpS.ready + stS.ready + up.ready,
    startupsReady: up.ready,
    gpReady: gpS.ready,
    stemReady: stS.ready,
    gpDups: gpS.dups,
    stemDups: stS.dups,
    flagged: gpS.ideaCheck + stS.ideaCheck
  } : {
    total: sumStats.SINGLE.unique,
    duplicatesRemoved: sumStats.SINGLE.dups,
    ready: sumStats.SINGLE.ready,
    flagged: sumStats.SINGLE.ideaCheck
  };

  cacheDel_('proj:' + id); cacheDel_('summary'); // the dashboard reads the sheet again at once
  return { ok: true, id: ss.getId(), url: url, title: ss.getName(), dual: isDual, updated: !isNew, added: isNew ? null : added, counts: counts };
}
