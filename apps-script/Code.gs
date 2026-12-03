/**
 * MARSAD backend — Google Apps Script web app, running as Ahmed (View access on the sheets).
 * Every request must carry a Google ID token from a company account (gie.xyz / gie.ae).
 * Personal data (ID numbers / photos, IP, emails) never leaves this script. Counts and groupings go to the app;
 * the only names and phones sent are the supervisor follow-up lists shown to the team in More details.
 *
 * Script properties (Project settings → Script properties):
 *   CLIENT_ID   = the OAuth web client id used by the app
 *   ADMINS      = comma-separated emails allowed to change Settings (e.g. ahmed.emad@gie.xyz)
 */

var DOMAINS = ['gie.xyz', 'gie.ae'];

// ---------- per-project reading rules (Settings can override any of these) ----------
// teamsTab: one row = one team · status/paid: only paid rows count (paid projects) ·
// membersTab: one row = one team with Member 1…N columns, joined by team name.
var PRESETS = {
  'seaperch-na': {
    sheet: 'https://docs.google.com/spreadsheets/d/1MGiLkhQWDOL8SWrRkbGw6nowfLjL86yJukVXTLyA7xw',
    teamsTab: 'Supervisor Registration', team: 'Team Name', track: 'Competition class',
    paidId: 'Order ID',            // robotics: a team has paid when it has an order ID (even 0 with a voucher)
    status: 'Status', amount: 'Amount', currency: 'EGP',
    supervisor: 'Full name', phone: 'Phone', org: 'School or organisation', kitType: 'Which kit?',
    fee: { registration: 250, kits: { 'Drive pack': 140, 'Kit without battery': 170, 'Full kit': 200 }, currency: 'USD' },
    contactTab: 'Contact Us Responses', contactDate: 'Date',
    country: 'Country', place: 'State/Province', city: 'City', kit: 'Do you need a SeaPerch kit?',
    date: 'Date', email: ['Email'], testFields: ['Team Name', 'School or organisation', 'Organisation'],
    membersTab: 'Members Data Information', membersTeam: 'Team Name', membersCount: 'How many team members? (1–4)',
    memberGender: /^Member \d+ Gender$/, memberEmail: /^Member \d+ Email Address$/
  }
};

function doPost(e) {
  var out;
  try {
    var req = JSON.parse(e.postData.contents || '{}');
    var user = verify_(req.idToken);
    switch (req.action) {
      case 'summary': out = { ok: true, projects: summary_() }; break;
      case 'project': out = { ok: true, project: project_(req.id) }; break;
      case 'saveSettings': out = saveSettings_(user, req.id, req.settings); break;
      case 'me': out = { ok: true, email: user.email, admin: isAdmin_(user.email) }; break;
      default: out = { ok: false, error: 'Unknown action' };
    }
  } catch (err) {
    out = { ok: false, error: String(err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- auth ----------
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

function isAdmin_(email) {
  var list = (PropertiesService.getScriptProperties().getProperty('ADMINS') || '').toLowerCase().split(',');
  return list.map(function (s) { return s.trim(); }).indexOf(String(email).toLowerCase()) >= 0;
}

// ---------- settings ----------
function getSettings_(id) {
  var raw = PropertiesService.getScriptProperties().getProperty('settings:' + id);
  return raw ? JSON.parse(raw) : {};
}

function saveSettings_(user, id, settings) {
  if (!isAdmin_(user.email)) throw new Error('Only admins can change Settings.');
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
  c.hideTests = !!app.hideTests;
  return c;
}

// ---------- reading sheets ----------
// Forminator headers look like "Label|type-n" → keep the label.
function readTab_(url, tab) {
  var ss = SpreadsheetApp.openByUrl(url);
  var sh = tab ? ss.getSheetByName(tab) : ss.getSheets()[0];
  if (!sh) throw new Error('Tab not found: ' + tab);
  var values = sh.getDataRange().getDisplayValues();
  var heads = values.shift().map(function (h) { return String(h).split('|')[0].trim(); });
  return values.filter(function (r) { return r.join('').trim() !== ''; }).map(function (r) {
    var o = {}; heads.forEach(function (h, i) { o[h] = r[i]; }); return o;
  });
}

function project_(id) {
  var cache = CacheService.getScriptCache(), hit = cache.get('proj:' + id);
  if (hit) return JSON.parse(hit);
  var c = config_(id);
  if (!c.sheet) return null;
  var teams = readTab_(c.sheet, c.teamsTab);
  var members = c.membersTab ? readTab_(c.sheet, c.membersTab) : [];
  var contacts = [];
  if (c.contactTab) { try { contacts = readTab_(c.sheet, c.contactTab); } catch (e) { contacts = null; } } // tab may not exist
  c.usdRate = c.usdRate || usdRate_();
  var out = summarize_(teams, members, c, new Date(), contacts);
  cache.put('proj:' + id, JSON.stringify(out), 120);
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
    try { var p = project_(id); if (p) out[id] = { teams: p.teams, people: p.people, girlsPct: p.girlsPct, byTrack: p.byTrack, weekNew: p.weekNew, pending: p.pending, questionsToday: p.questions ? p.questions.today : null }; }
    catch (e) { out[id] = { error: 'Could not read the sheet.' }; }
  });
  cache.put('summary', JSON.stringify(out), 120);
  return out;
}

// USD → EGP, refreshed twice a day (Settings can fix a rate instead).
function usdRate_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('usd');
  if (hit) return +hit;
  try {
    var r = JSON.parse(UrlFetchApp.fetch('https://open.er-api.com/v6/latest/USD', { muteHttpExceptions: true }).getContentText()).rates.EGP;
    if (r) { cache.put('usd', String(r), 43200); return r; }
  } catch (e) { /* no rate */ }
  return null;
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

function parseDate_(s) {
  var m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // dd/mm/yyyy (Forminator)
  return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
}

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

function summarize_(teamRows, memberRows, c, now, contactRows) {
  var hidden = 0;
  var rows = teamRows.filter(function (r) { if (c.hideTests && isTest_(r, c)) { hidden++; return false; } return true; });
  var isPaid = c.paidId ? function (r) { return String(r[c.paidId] || '').trim() !== ''; }
    : function (r) { return !c.status || String(r[c.status] || '').trim().toLowerCase() === String(c.paidValue || '').toLowerCase(); };
  var paid = rows.filter(isPaid), pending = rows.filter(function (r) { return !isPaid(r); });

  // members joined by team name (paid teams only)
  var paidNames = {}; paid.forEach(function (r) { paidNames[String(r[c.team] || '').trim().toLowerCase()] = true; });
  var people = 0, girls = 0, boys = 0, gendered = 0, withMembers = {};
  memberRows.forEach(function (m) {
    var nm = String(m[c.membersTeam] || '').trim().toLowerCase();
    if (!paidNames[nm]) return;
    withMembers[nm] = true;
    var keys = Object.keys(m).filter(function (k) { return c.memberGender && c.memberGender.test(k); });
    var n = parseInt(m[c.membersCount], 10) || keys.filter(function (k) { return m[k]; }).length;
    people += n;
    keys.forEach(function (k) { var g = String(m[k] || '').toLowerCase(); if (!g) return; gendered++; if (/female|girl|أنثى|انثى/.test(g)) girls++; else if (/male|boy|ذكر/.test(g)) boys++; });
  });

  var weekAgo = now.getTime() - 7 * 864e5, twoWeeks = now.getTime() - 14 * 864e5;
  var day = function (r) { var d = parseDate_(r[c.date]); return d ? d.getTime() : 0; };
  var byDay = count_(paid, function (r) { var d = parseDate_(r[c.date]); return d ? d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) : null; });
  var income = c.amount ? paid.reduce(function (s, r) { return s + (parseFloat(String(r[c.amount]).replace(/[^\d.]/g, '')) || 0); }, 0) : null;

  return {
    teams: paid.length,
    pending: pending.length,                       // started registration, did not pay
    hiddenTests: hidden,
    people: people || null,
    girls: gendered ? girls : null,
    girlsPct: gendered ? Math.round(girls / gendered * 100) : null,
    byTrack: count_(paid, function (r) { return cleanTrack_(r[c.track]); }),
    byCountry: c.country ? count_(paid, function (r) { return String(r[c.country] || 'Not set').trim(); }) : {},
    byGovernorate: c.place ? count_(paid.filter(function (r) { return /egypt|مصر/i.test(String(r[c.country] || 'Egypt')); }), function (r) { return governorate_(r[c.place], r[c.city]); }) : {},
    kits: c.kit ? count_(paid, function (r) { return kitOf_(r, c); }) : {},
    byDay: byDay,
    weekNew: paid.filter(function (r) { return day(r) >= weekAgo; }).length,
    prevWeekNew: paid.filter(function (r) { return day(r) >= twoWeeks && day(r) < weekAgo; }).length,
    income: income, currency: c.currency || null,
    questions: contactRows ? questions_(contactRows, c, now) : null,
    // follow-up lists for the team (More details only) — the only place names and phones appear
    followUp: c.supervisor ? {
      noMembers: paid.filter(function (r) { return !withMembers[String(r[c.team] || '').trim().toLowerCase()]; }).map(function (r) { return contact_(r, c); }),
      notPaid: pending.map(function (r) { return contact_(r, c); })
    } : null,
    updated: now.toISOString()
  };
}

function contact_(r, c) {
  return { team: r[c.team] || '', supervisor: r[c.supervisor] || '', phone: r[c.phone] || '', org: r[c.org] || '', track: cleanTrack_(r[c.track]), date: r[c.date] || '' };
}

// Kit: "Do you need a kit?" = No → Has a kit. Yes → the type from "Which kit?" text, Settings kitMap
// (form option value → name), or worked out from the amount paid: amount ≈ (registration + kit) × USD rate.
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
    Object.keys(f.kits).forEach(function (k) { var d = Math.abs(usd - (f.registration + f.kits[k])) / (f.registration + f.kits[k]); if (d < .04 && (!best || d < best.d)) best = { k: k, d: d }; });
    if (best) return best.k;
  }
  return 'Kit type unknown';
}

// Questions from the Contact Us tab: today, yesterday, last 7 days, total.
function questions_(rows, c, now) {
  var start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  var t = rows.map(function (r) { var d = parseDate_(r[c.contactDate]); return d ? d.getTime() : 0; });
  return {
    total: rows.length,
    today: t.filter(function (x) { return x >= start; }).length,
    yesterday: t.filter(function (x) { return x >= start - 864e5 && x < start; }).length,
    week: t.filter(function (x) { return x >= start - 6 * 864e5; }).length
  };
}

if (typeof module !== 'undefined') module.exports = { summarize_: summarize_, isTest_: isTest_, governorate_: governorate_, kitOf_: kitOf_, PRESETS: PRESETS };
