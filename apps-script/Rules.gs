// Projects whose sheet can change from one season to the next: Arab FinTech, NASA Space Apps, UAE AI & IoT.
// Loaded last (before Session.gs). Next season only the sheet link in Settings changes (and the opening date, when the same sheet is used again):
//   - tabs and columns are found by their names, in any order; nothing here depends on a year
//   - test rows out · a team that registered twice is counted once, the last registration is kept
//   - "Opens" in Settings: rows sent before that day belong to an older season and are not counted
//   - a sheet with a Year column (NASA): only the latest year is counted
//   - what the sheet does not have (dates, girls and boys, filtration) is simply not shown
// Teams are shown by place (country / city / emirate), never by Egyptian governorate, and national IDs are not checked.
// Never touches verify_() or CLIENT_ID.

// One row per PERSON, no form columns: the rows of one team become one team.
PRESETS['nasa'] = { kind: 'ideas', dedupe: true, dedupeKeep: 'last', sheet: '', teamsTab: { find: /data\s*base|registration|participants|submission|response/i, people: true },
  flex: { who: 'teams', one: 'team', place: /^city|^place|^location/i, places: ['city', 'cities'] } };
// One tab per track, each with its own columns.
PRESETS['iot-ae'] = Object.assign({}, PRESETS['iot-ae'], { stages: ['Registered', 'Approved'], approvedStage: 'Approved',
  sheet: 'https://docs.google.com/spreadsheets/d/1AIqzSaF4ww06UxuCXutpoGevp_cXEjYxBDBrNY0bgRM',
  teamsTab: { tracks: [[/graduat|\bGP\b|universit/i, 'Grad Projects'], [/school|\bHS\b/i, 'High Schools'], [/start\s*-?up|compan/i, 'Startups']] },
  flex: { who: 'teams', one: 'team', place: /^emirate/i, places: ['emirate', 'emirates'], group: /^track$/i, groupWord: 'track' } });
NAMES['nasa'] = 'NASA Space Apps UAE & Oman';
// Deep Tech Egypt 2027 (Ahmed, Dec 23): the same rules as Egypt AI & IoT, but one workbook with a tab per track. While the tabs are empty the
// project shows nothing; it starts by itself with the first team. Startups are not filtered by the kind of project, the other rules apply.
PRESETS['deeptech'] = (function () {
  var url = 'https://docs.google.com/spreadsheets/d/1Auv73FdDqKp13palnzXNktTHUbblzU_Iucp7nPTgmeY';
  return Object.assign({}, PRESETS['deeptech'], { sheet: url, gpSheet: url, teamsTab: { track: /school|\bHS\b|\bSTEM\b/i, what: 'High Schools' }, gpTab: { track: /graduat|universit|\bGP\b/i, what: 'Graduation Projects' }, stTab: { track: /start\s*-?up/i, startup: true } });
})();
// Last season in a workbook of its own (Settings → "Last-year sheet link", or a project's lastSheet): one tab per level,
// found by its name (graduation projects = GP, schools = STEM). Other tabs (Contact Us) are skipped. Counted like the "2025-2026" tabs.
var lastYearLiveMainRules_ = lastYearLive_;
lastYearLive_ = function (id, c) {
  var url = sheetId_(c.lastSheet) ? c.lastSheet : '';
  if (!url) return lastYearLiveMainRules_(id, c);
  var key = 'ly2:' + id + ':' + sheetId_(url), hit = cacheGet_(key);
  if (hit) return hit;
  var rows = [];
  flexSheet_(url).getSheets().forEach(function (s) {
    var n = s.getName(), lv = /graduat|universit|\bGP\b/i.test(n) ? 'GP' : (/school|\bHS\b|\bSTEM\b/i.test(n) ? 'STEM' : '');
    if (!lv) return;
    try { rows = rows.concat(readTabMainRules_(url, n).map(function (r) { r._srcLevel = lv; return r; })); } catch (e) { /* empty tab */ }
  });
  return lastYearCount_(rows, c, key);
};

// UAE AI & IoT: a team from outside the UAE is marked for a check, never removed.
var classifyMainRules_ = classifyRow_;
classifyRow_ = function (r, c, aiVerdict) {
  var x = classifyMainRules_(r, c, aiVerdict);
  if (c.flex && c.filterMode === 'uae' && r['Emirate'] === 'Outside the UAE') { x.ideaFlag = x.yellow = true; (x.notes = x.notes || []).push('Check: the city is outside the UAE'); }
  return x;
};

var configBeforeDeep_ = config_;
config_ = function (id) { // one new link in Settings is enough for all three tracks
  var c = configBeforeDeep_(id), s = c.stTab ? getSettings_(id) : {};
  if (c.stTab && sheetId_(s.regSheet) && !sheetId_(s.regSheetGp)) c.gpSheet = c.sheet; else if (c.stTab && sheetId_(s.regSheetGp) && !sheetId_(s.regSheet)) c.sheet = c.gpSheet;
  return c;
};
var classifyBeforeDeep_ = classifyRow_;
classifyRow_ = function (r, c, aiVerdict) { return classifyBeforeDeep_(r, c, r._srcLevel === 'Startups' ? true : aiVerdict); }; // startups: any kind of project

// ---------- finding tabs and columns ----------
function flexPick_(heads, res) {
  for (var i = 0; i < res.length; i++) for (var j = 0; j < heads.length; j++) if (res[i].test(heads[j])) return heads[j];
  return '';
}
var FLEX_TEAM = [/^(startup|company|team)\s*name/i, /project\s*(title|name)/i, /اسم\s*(الفريق|الشركة|المشروع)/];
var FLEX_COLS = {
  team: FLEX_TEAM,
  date: [/^submission\s*date/i, /^date$/i, /^timestamp/i, /registration\s*date|التاريخ/i],
  city: [/^city/i],
  phone: [/^(team\s*)?(leader|member\s*1).*(phone|mobile)/i, /^(?!.*member\s*[2-9]).*(phone|mobile)/i],
  supervisor: [/^supervisor.*name/i, /^(team\s*)?(leader|member\s*1).*name.*english/i, /^(team\s*)?(leader|member\s*1).*name/i],
  idea: [/what is your solution/i, /(project|idea).*description/i, /^idea$|solution|abstract/i]
};
// Names the columns of a sheet for the reader. Works on c and gives it back.
function flexCols_(heads, c) {
  Object.keys(FLEX_COLS).forEach(function (k) { c[k] = flexPick_(heads, FLEX_COLS[k]); });
  var mail = flexPick_(heads, [/^(team\s*)?(leader|member\s*1).*e-?mail/i, /^(?!.*(member\s*[2-9]|parent|guardian)).*e-?mail/i]);
  c.email = mail ? [mail] : [];
  c.country = flexPick_(heads, [c.flex.place]);                       // "country" is the place of the team, whatever it is called
  c.track = c.flex.group ? flexPick_(heads, [c.flex.group]) : '';
  c.org = flexPick_(heads, [/^(university|school|institution|faculty)/i]);
  c.membersCount = flexPick_(heads, [/number of (team )?members/i]);
  c.matchKeys = c.team ? [{ label: c.flex.one === 'startup' ? 'Startup name' : 'Team name', reg: c.team, fil: c.team, kind: 'name' }].concat(mail && c.flex.one !== 'startup' ? [{ label: 'Email', reg: mail, fil: mail, kind: 'email' }] : []) : [];
  return c;
}
var autoColsMainRules_ = autoCols_;
autoCols_ = function (heads, c) {
  if (!c.flex) return autoColsMainRules_(heads, c);
  flexCols_(heads, c);
  autoColsMainRules_(heads, c);
  c.place = ''; if (!c.flex.group) c.track = '';
  return c;
};

// ---------- places ----------
var EMIRATES_ = [[/abu\s*dhabi|abudhabi|\bauh\b|al[\s-]*ain|khalifa city|musaffah|أبو\s*ظبي|ابو\s*ظبي|العين/i, 'Abu Dhabi'], [/dubai|دبي/i, 'Dubai'], [/sharjah|sharja|الشارقة/i, 'Sharjah'], [/ajman|عجمان/i, 'Ajman'],
  [/ras\s*al\s*-?khaim|\brak\b|رأس الخيمة|راس الخيمة/i, 'Ras Al Khaimah'], [/fuja?irah|الفجيرة/i, 'Fujairah'], [/umm\s*al\s*-?q|\buaq\b|أم القيوين|ام القيوين/i, 'Umm Al Quwain']];
function emirateOf_(s) {
  s = String(s || '').trim(); if (!s) return 'Not given';
  for (var i = 0; i < EMIRATES_.length; i++) if (EMIRATES_[i][0].test(s)) return EMIRATES_[i][1];
  return 'Outside the UAE';
}
function cityOf_(s) {
  s = String(s || '').trim().replace(/[\s\-_]+/g, ' ').toLowerCase(); if (!s) return 'Not given';
  if (/^(al )?ain$|العين/.test(s)) return 'Al Ain';
  var e = emirateOf_(s); if (e !== 'Outside the UAE') return e;
  return s.replace(/(^|\s)\S/g, function (x) { return x.toUpperCase(); });
}
var SHORT_PLACE_ = { 'United Arab Emirates': 'UAE', 'Kingdom of Saudi Arabia': 'Saudi Arabia' };

// ---------- reading ----------
function flexSheet_(url) {
  try { return openSheet_(url); }
  catch (e) { throw new Error('This link cannot be read. If it is an Excel file, open it in Google Sheets, choose File → Save as Google Sheets, and paste the new link in Settings.'); }
}
var FLEX_NOTE_ = {};   // what the reader found that is not a team (people with no team)
var readTabMainRules_ = readTab_;
readTab_ = function (url, tab) {
  if (tab && tab.track) return deepTab_(url, tab);
  if (!tab || !(tab.find || tab.tracks)) return readTabMainRules_(url, tab);
  var sheets = flexSheet_(url).getSheets();
  if (tab.tracks) {
    var out = [];
    tab.tracks.forEach(function (t) {
      sheets.filter(function (s) { return t[0].test(s.getName()); }).forEach(function (s) { out = out.concat(trackRows_(trackTab_(s), t[1])); });
    });
    return out;
  }
  var sh = sheets.filter(function (s) { return tab.find.test(s.getName()); })[0] || sheets[0], rows = readTabMainRules_(url, sh.getName());
  return tab.people ? peopleRows_(rows, url) : rows;
};
// Deep Tech: one track's tab, found by its name. A tab the form has not filled yet is empty, not an error.
function deepTab_(url, tab) {
  var sh = flexSheet_(url).getSheets().filter(function (s) { return tab.track.test(s.getName()); })[0];
  if (!sh) { if (tab.startup) return []; throw new Error('Tab not found: ' + tab.what); }
  var rows = trackTab_(sh).map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { var n = k.replace(/\s+/g, ' ').trim(); if (n) o[n] = r[k]; }); return o; })
    .filter(function (r) { return Object.keys(r).some(function (k) { return r[k].trim() !== ''; }); });
  if (!tab.startup || !rows.length) return rows;
  // A startup form may ask for a startup name and a leader instead of a team and a supervisor: the same headings as the other two tabs.
  var h = Object.keys(rows[0]), t = { flex: { one: 'startup', place: /^governorate/i } }; flexCols_(h, t);
  var fill = [[/^team\s*name/i, 'Team Name', t.team], [/^supervisor.*name/i, 'Supervisor Name', t.supervisor], [/^supervisor.*e-?mail/i, 'Supervisor Email Address', t.email[0]], [/^supervisor.*(phone|mobile)/i, 'Supervisor Mobile Phone', t.phone]]
    .filter(function (f) { return f[2] && !flexPick_(h, [f[0]]); });
  return rows.map(function (r) {
    if (fill.length && typeof supCheck_ === 'function') Object.defineProperty(r, '_sup', { value: supCheck_(r), enumerable: false }); // the leader is a member: that is not the supervisor rule
    var o = {}; fill.forEach(function (f) { o[f[1]] = r[f[2]]; }); return Object.defineProperty(Object.assign(o, r), '_sup', { value: r._sup, enumerable: false });
  });
}
function startupTab_(c) { return readTab_(c.gpSheet, c.stTab).map(function (r) { r._srcLevel = 'Startups'; return r; }); }
// Reads a track tab. In the schools form the fifth member's email is headed "Member 4": a repeated heading takes the number of the column before it.
function trackTab_(sh) {
  var v = sh.getDataRange().getValues(); if (!v.length) return [];
  var h = v.shift().map(function (x) { return String(x).split('|')[0].trim(); }), seen = {}, num = function (x) { return (String(x || '').match(/^member\s*(\d+)/i) || [])[1]; };
  h = h.map(function (x, i) { var n = num(x), b = i ? num(h[i - 1]) : ''; if (seen[x] && n && b && b !== n) x = x.replace(/^(member\s*)\d+/i, '$1' + b); seen[x] = true; return x; });
  return v.map(function (r) { var o = {}; h.forEach(function (k, i) { o[k] = cellStr_(r[i]); }); return o; }).filter(function (o) { return h.some(function (k) { return o[k].trim() !== ''; }); });
}
// Any of the track tabs → the same columns for all of them.
function trackRows_(rows, track) {
  if (!rows.length) return [];
  var h = Object.keys(rows[0]), t = { flex: { one: 'team', place: /^emirate/i } }; flexCols_(h, t);
  var web = flexPick_(h, [/^website/i]), stage = flexPick_(h, [/stage of development/i]), nid = flexPick_(h, [/number of (team )?members/i]), supMail = flexPick_(h, [/^supervisor.*e-?mail/i]), supTel = flexPick_(h, [/^supervisor.*(phone|mobile)/i]);
  return rows.map(function (r) {
    var o = { 'Team Name': r[t.team] || '', 'Track': track, 'Emirate': emirateOf_(r[t.country] || r[t.city]), 'Date': r[t.date] || '', 'University / School': r[t.org] || '', 'Leader name': r[t.supervisor] || '',
      'Email': r[t.email[0]] || '', 'Phone': r[t.phone] || '', 'Supervisor Email': r[supMail] || '', 'Supervisor Phone': r[supTel] || '', 'Idea': r[t.idea] || '', 'Stage': startupStage_(r[stage]), 'Website': r[web] || '', 'Number of Team Members': r[nid] || '' };
    for (var i = 1; i <= 6; i++) {
      var col = function (re) { return r[flexPick_(h, [new RegExp('^member\\s*' + i + '\\b.*' + re, 'i')])] || ''; };
      o['Member ' + i + ' Name'] = col('name.*english') || col('name'); o['Member ' + i + ' Email'] = col('e-?mail'); o['Member ' + i + ' Phone'] = col('(phone|mobile)'); o['Member ' + i + ' Gender'] = col('gender');
    }
    if (typeof supCheck_ === 'function') Object.defineProperty(o, '_sup', { value: supCheck_(r), enumerable: false }); // Filter.gs: read from the whole form row (names in both languages)
    return o;
  }).filter(function (o) { return o['Team Name'] || o['Email']; });
}
// One row per person → one row per team. Parents' names and emails are never kept.
function peopleRows_(rows, url) {
  if (!rows.length) return [];
  var h = Object.keys(rows[0]), team = flexPick_(h, FLEX_TEAM), city = flexPick_(h, [/^city/i, /^place|^venue|^location/i]), year = flexPick_(h, [/^year/i]), date = flexPick_(h, FLEX_COLS.date);
  if (h.some(function (k) { return /^member\s*1\b/i.test(k); })) return rows;       // a normal form: one row per team already
  var g = flexPick_(h, [/^gender/i]), last = 0, age = flexPick_(h, [/^age$/i]), par = flexPick_(h, [/^(parent|guardian).*e-?mail/i]), done = flexPick_(h, [/^project\s*submitted/i]);
  var none = function (x) { return /^(n\s*\/?\s*a|none|-+)?$/i.test(String(x || '').trim()); };
  if (year) { rows.forEach(function (r) { last = Math.max(last, parseInt(r[year], 10) || 0); }); rows = rows.filter(function (r) { return parseInt(r[year], 10) === last; }); }
  var by = {}, list = [], note = { season: last || null, noTeam: 0, people: rows.length, byPlace: {}, adults: age || par ? 0 : null, submitted: done ? 0 : null };
  rows.forEach(function (r) {
    var c = cityOf_(r[city]), n = String(r[team] || '').trim();
    note.byPlace[c] = (note.byPlace[c] || 0) + 1;
    var big = age ? /^18/.test(String(r[age]).trim()) : par ? none(r[par]) : null; if (big) note.adults++; // no parent's email = 18 or older (Ahmed, Dec 23)
    if (!n || /^(n\s*\/?\s*a|none|no( team)?|not? yet|-+|\.+)$/i.test(n)) { note.noTeam++; return; }
    var k = c + '|' + n.replace(/\s+/g, ' ').toLowerCase(), t = by[k];
    if (!t) { t = by[k] = { 'Team Name': n, 'City': c, 'Date': date ? r[date] : '', 'Number of Team Members': 0 }; if (big != null) t['Team age'] = big ? 'over' : 'under'; if (done) t['Submitted'] = ''; list.push(t); }
    if (big != null && t['Team age'] !== (big ? 'over' : 'under')) t['Team age'] = 'mixed';
    if (done && /^(yes|true)$/i.test(String(r[done]).trim())) t['Submitted'] = 'Yes';
    if (date) { var d0 = parseDate_(t['Date']), d1 = parseDate_(r[date]); if (d1 && (!d0 || d1 < d0)) t['Date'] = r[date]; } // the day the team began
    t['Number of Team Members']++;
    if (g) t['Member ' + t['Number of Team Members'] + ' Gender'] = r[g] || '';
  });
  FLEX_NOTE_[sheetId_(url)] = note;
  return list;
}
// This season's rows only, then the teams a partner brings.
function seasonRows_(rows, c) {
  var from = c.dates && c.dates.opens ? new Date(c.dates.opens + 'T00:00:00') : null;
  if (from && !isNaN(from.getTime()) && rows.length) {
    var dc = flexPick_(Object.keys(rows[0]), FLEX_COLS.date);
    if (dc) rows = rows.filter(function (r) { var d = parseDate_(r[dc]); return !d || d.getTime() >= from.getTime(); });
  }
  return c.extraTab ? rows.concat(extraTeams_(c)) : rows;
}

// ---------- one person, one team (Ahmed, Dec 17 + 23) ----------
// Most of the team again under another name (80% or more) → the latest registration stays, the older one goes to "Same people" and is
// not counted. Only one or two people of an older team in a newer one → they are taken out of the OLD team and stay in the new one;
// the old team stays, marked, and what was taken out is kept in "Removed people". Compared by email or mobile, never by name.
// Egypt AI & IoT and Deep Tech too (each track in its own tabs): two valid national IDs decide alone; email or mobile only when one is missing
// or wrong, and never an address that is the supervisor's or shared inside the team. Robotics projects are not touched.
// Nobody is lost: what a coordinator puts back by hand stays back.
var REMOVED_TAB = 'Removed people';
function oneTeamRule_(c) { return !!(c.flex || c.filterMode === 'egypt'); }
function peopleOf_(r) {
  var by = {}, nid = false, sup = {};
  Object.keys(r).forEach(function (k) {
    var m = k.match(/^member\s*(\d+)\b/i), v = String(r[k] || '').trim();
    if (!m) { if (/^supervisor/i.test(k) && v) { if (/e-?mail/i.test(k)) sup[normEmail_(v)] = 2; else if (/phone|mobile/i.test(k)) sup[v.replace(/\D+/g, '').slice(-9)] = 2; } return; }
    var x = by[m[1]] = by[m[1]] || { keys: [], id: '', mail: '', tel: '', name: '' };
    x.keys.push(k);
    if (/national\s*id/i.test(k)) { nid = true; v = toLatinDigits_(v).replace(/[\s\-.]/g, ''); if (/^\d{14}$/.test(v) && !nidProblem_(v)) x.id = v; return; }
    if (/e-?mail/i.test(k)) x.mail = normEmail_(v); else if (/phone|mobile/i.test(k)) { v = v.replace(/\D+/g, '').slice(-9); if (v.length === 9) x.tel = v; } else if (/name/i.test(k) && !x.name) x.name = v;
  });
  var all = Object.keys(by).map(function (i) { return by[i]; });
  if (!nid) return all.filter(function (x) { return x.mail || x.tel; });
  all.forEach(function (x) { [x.mail, x.tel].forEach(function (v) { if (v) sup[v] = (sup[v] || 0) + 1; }); });
  all.forEach(function (x) { if (sup[x.mail] > 1) x.mail = ''; if (sup[x.tel] > 1) x.tel = ''; });
  return all.filter(function (x) { return x.id || x.mail || x.tel || x.name; });
}
function samePerson_(x, y) { return x.id && y.id ? x.id === y.id : !!((x.mail && x.mail === y.mail) || (x.tel && x.tel === y.tel)); }
function inTeam_(list, other) { return list.filter(function (x) { return other.some(function (y) { return samePerson_(x, y); }); }); }
function sameTeam_(older, newer) {
  if (!older.length || !newer.length) return false;
  var n = inTeam_(older, newer).length, small = older.length <= newer.length ? n / older.length : inTeam_(newer, older).length / newer.length;
  return small >= 0.8 && (n >= 3 || n / older.length >= 0.8); // one or two people leaving a bigger team do not take the whole team with them
}
function removedNote_(n, team) { return n + (n === 1 ? ' person' : ' people') + ' removed: now in team "' + team + '"'; }
function removedKey_(team, x, to) { return [normName_(team), x.mail || x.tel || normName_(x.name), normName_(to)].join('|'); }
var FLEX_RES_ = []; // the results of this run, one per track, for the Removed people tab
var GONE_ = {}; // teams a coordinator took out of After filtration, by track: nobody is moved because of them
var processMainRules_ = processTrackForExport_;
processTrackForExport_ = function (sheetUrl, tabName, srcLevel, baseCfg) {
  var res = processMainRules_(sheetUrl, tabName, srcLevel, baseCfg);
  if (!res || !oneTeamRule_(baseCfg) || (baseCfg.levels && !srcLevel)) return res;
  res.sfx = srcLevel ? ' - ' + srcLevel : '';
  var c = res.c, cnt = countCol_(c, res.heads), gone = GONE_[srcLevel || ''] || {}, all = res.ready.map(function (it, i) { var d = parseDate_(it.row[c.date]); return { it: it, p: peopleOf_(it.row), t: d ? d.getTime() : 0, i: i }; }).sort(function (x, y) { return x.t - y.t || x.i - y.i; });
  all.forEach(function (x) { x.gone = gone[filKey_(x.it.row, c, srcLevel)]; });
  res.same = []; res.removed = [];
  for (var i = all.length - 1; i >= 0; i--) { // the newest first: a team is only compared with teams that stay
    var o = all[i]; if (o.it.row._partner || o.gone) continue;
    var newer = all.slice(i + 1).reverse().filter(function (x) { return !x.out && !x.gone; }), twin = newer.filter(function (x) { return sameTeam_(o.p, x.p); })[0];
    if (twin) { o.out = true; res.same.unshift({ row: o.it.row, reason: 'The same people registered again later as "' + twin.it.row[c.team] + '": the latest is kept' }); continue; }
    var left = o.p, row = null, email = c.email && c.email[0];
    newer.forEach(function (x) {
      var gone = inTeam_(left, x.p), to = x.it.row[c.team]; if (!gone.length) return;
      if (!row) { row = Object.assign({}, o.it.row); row._fkey = normName_(row[c.team]) + '|' + (email ? normEmail_(row[email]) : ''); }
      left = left.filter(function (y) { return gone.indexOf(y) < 0; });
      gone.forEach(function (y) {
        res.removed.push({ team: row[c.team], to: to, who: y, key: row._fkey, details: y.keys.filter(function (k) { return String(o.it.row[k] || '').trim(); }).map(function (k) { return k + ': ' + flatCell_(o.it.row[k]); }).join(' · ').replace(/: '/g, ': ') });
        y.keys.forEach(function (k) { row[k] = ''; });
      });
      o.it.ideaFlag = o.it.yellow = true; (o.it.notes = o.it.notes || []).push(removedNote_(gone.length, to));
    });
    if (row) {
      if (cnt && parseInt(row[cnt], 10)) row[cnt] = Math.max(0, parseInt(row[cnt], 10) - (o.p.length - left.length));
      if (left.length < 2) o.it.notes.push(left.length ? 'Only 1 person left' : 'Nobody left in this team');
      o.it.row = row;
    }
  }
  res.ready = res.ready.filter(function (it) { return !all.some(function (o) { return o.out && o.it === it; }); });
  // UAE: someone who registered alone passes, marked, and the coordinator decides (Ahmed, Dec 23).
  if (c.filterMode === 'uae') all.forEach(function (o) {
    if (o.out || o.p.length !== 1 || o.it.row._fkey) return;
    o.it.ideaFlag = o.it.yellow = true; (o.it.notes = o.it.notes || []).push('1 person only');
  });
  res.stat.ready = res.ready.length; res.stat.ideaCheck = res.ready.filter(function (x) { return x.ideaFlag; }).length;
  res.stat.same = res.same.length;
  FLEX_RES_.push(res);
  return res;
};
function countCol_(c, heads) { return c.membersCount || heads.filter(function (h) { return /^number of (team )?members/i.test(String(h).trim()); })[0] || ''; }
// A team keeps its place in the sheet's memory even when its first member (the email it is known by) was taken out.
var filKeyMainRules_ = filKey_;
filKey_ = function (r, c, track) { return r && r._fkey ? (track || '') + '|' + r._fkey : filKeyMainRules_(r, c, track); };
// Update: teams already sitting in After filtration follow the same two rules, once each. What a person puts back stays.
function samePeopleUpdate_(url, res) {
  var ss = openSheet_(url), af = ss.getSheetByName('After filtration' + res.sfx), SAME = 'Same people' + res.sfx, SK = '#moved|same' + res.sfx + '|'; if (!af || !ss.getSheetByName(FIL_META)) return 0;
  var c = res.c, email = c.email && c.email[0], before = {}, done = {};
  var t0 = ss.getSheetByName(SAME); if (t0) t0.getDataRange().getValues().slice(1).forEach(function (r) { before[normName_(r[0])] = true; });
  removedRows_(ss, res.sfx).forEach(function (k) { done[k] = true; });
  var once = movedKeys_(ss), newly = [];
  var v = af.getDataRange().getValues(), h = v[0].map(function (x) { return String(x || '').trim(); }), ti = h.indexOf(c.team), mi = h.indexOf(email), ci = h.indexOf('MARSAD check'), ni = h.indexOf(countCol_(c, h)), moved = 0;
  if (ci < 0) ci = h.indexOf('Review Flag');
  if (ti < 0) return 0;
  for (var i = v.length - 1; i > 0; i--) {
    var team = normName_(v[i][ti]), mail = mi < 0 ? '' : normEmail_(v[i][mi]); if (!team) continue;
    var mine = function (key) { return key === team + '|' + mail || (!mail && key.indexOf(team + '|') === 0); };
    var old = before[team] || once[SK + team + '|' + mail] ? null : res.same.filter(function (x) { return mine(normName_(x.row[c.team]) + '|' + (email ? normEmail_(x.row[email]) : '')); })[0];
    if (old) {
      var sh = ss.getSheetByName(SAME);
      if (sh) appendFilRows_(sh, [old], { withReason: true, issueTint: '#FEE2E2' }); else writeCleanTab_(ss, SAME, res.heads, [old], { withReason: true, issueTint: '#FEE2E2', tabColor: '#DC2626' }, c, null);
      af.deleteRow(i + 1); newly.push(SK + team + '|' + mail); moved++; continue;
    }
    var o = {}; h.forEach(function (k, j) { o[k] = v[i][j]; });
    var byTeam = {}, n = 0;
    peopleOf_(o).forEach(function (x) {
      var hit = res.removed.filter(function (y) { return mine(y.key) && samePerson_(x, y.who) && !done[removedKey_(y.team, y.who, y.to)]; })[0]; if (!hit) return;
      x.keys.forEach(function (k) { af.getRange(i + 1, h.indexOf(k) + 1).setValue(''); }); byTeam[hit.to] = (byTeam[hit.to] || 0) + 1; n++;
    });
    if (!n) continue;
    if (ni >= 0 && parseInt(v[i][ni], 10)) af.getRange(i + 1, ni + 1).setValue(Math.max(0, parseInt(v[i][ni], 10) - n));
    if (ci >= 0) af.getRange(i + 1, ci + 1).setValue([String(v[i][ci] || '').trim().replace(/^Ready$/, '')].concat(Object.keys(byTeam).map(function (t) { return removedNote_(byTeam[t], t); })).filter(String).join(' · '));
    af.getRange(i + 1, 1, 1, h.length).setBackground('#FEF3C7'); moved++;
  }
  movedAdd_(ss, newly);
  return moved;
}
var REMOVED_HEADS = ['Team', 'Person', 'Email', 'Mobile', 'Now in team', 'Removed details'];
// Known to the sheet before, and not in After filtration any more: a person took them out.
function goneTeams_(url, c, track) {
  var ss = openSheet_(url), meta = ss.getSheetByName(FIL_META), af = ss.getSheetByName('After filtration' + (track ? ' - ' + track : '')), out = {}; if (!meta || !af) return out;
  var here = {}, bare = {}, d = sheetRows_(af), cc = Object.assign({}, c); autoCols_(d.h, cc);
  d.rows.forEach(function (x) { var k = filKey_(x.row, cc, track); here[k] = true; if (/\|$/.test(k)) bare[k] = true; });
  meta.getDataRange().getValues().forEach(function (r) { var k = String(r[0]); if (k.indexOf(track + '|') === 0 && !here[k] && !bare[k.replace(/[^|]*$/, '')]) out[k] = true; });
  return out;
}
// The email a team is known by can be empty: its first member moved to a newer team, or the form has no supervisor's email.
// Such a row is still sure when the team name agrees AND another email or mobile in the row agrees too, with one registration only.
// An email that differs, or two registrations that fit equally, stays for a person to check, as before.
var matchFiltrationMainRules_ = matchFiltration_;
matchFiltration_ = function (regRows, filRows, c, confirmed) {
  var out = matchFiltrationMainRules_(regRows, filRows, c, confirmed); if (!oneTeamRule_(c) || !out.review.length) return out;
  var keys = matchKeys_(c), val = function (r, k, col) { return k.kind === 'email' ? normEmail_(r[col]) : normName_(r[col]); };
  var contacts = function (r) {
    var o = {}; Object.keys(r).forEach(function (k) {
      var v = String(r[k] || '').trim(); if (!v) return;
      if (/e-?mail/i.test(k)) o[normEmail_(v)] = true; else if (/phone|mobile/i.test(k)) { var t = v.replace(/\D+/g, '').slice(-9); if (t.length > 6) o[t] = true; }
    }); return o;
  };
  var used = Object.keys(out.byReg).map(function (i) { return out.byReg[i]; });
  filRows.forEach(function (f) {
    if (used.indexOf(f) >= 0) return;
    var id = keys.map(function (k) { return val(f, k, k.fil); }).join('|'), at = out.review.map(function (x) { return x.id; }).indexOf(id), name = normName_(f[c.filTeam || c.team]);
    if (at < 0 || !name) return;
    var mine = contacts(f), best = -1, top = 0, tie = false;
    regRows.forEach(function (r, i) {
      if (out.byReg[i] || normName_(r[c.team]) !== name) return;
      if (keys.some(function (k) { var a = val(r, k, k.reg), b = val(f, k, k.fil); return a && b && a !== b; })) return;
      var n = Object.keys(contacts(r)).filter(function (x) { return mine[x]; }).length;
      if (n > top) { best = i; top = n; tie = false; } else if (n && n === top) tie = true;
    });
    if (best < 0 || tie) return;
    out.byReg[best] = f; out.sure++; out.review.splice(at, 1);
  });
  return out;
};
function removedRows_(ss, sfx) {
  var sh = ss.getSheetByName(REMOVED_TAB + sfx); if (!sh) return [];
  return sh.getDataRange().getValues().slice(1).map(function (r) { return removedKey_(r[0], { mail: normEmail_(r[2]), tel: String(r[3] || '').replace(/\D+/g, '').slice(-9), name: r[1] }, r[4]); });
}
// The record: everything taken out, so a coordinator can put it back.
function writeRemoved_(url, res) {
  if (!res.removed.length) return;
  var ss = openSheet_(url), done = {}, af = ss.getSheetByName('After filtration' + res.sfx); if (!af) return;
  removedRows_(ss, res.sfx).forEach(function (k) { done[k] = true; });
  var v = af.getDataRange().getValues(), ti = v[0].map(String).indexOf(res.c.team), here = {}; v.slice(1).forEach(function (r) { here[normName_(r[ti])] = true; });
  var rows = res.removed.filter(function (x) { return here[normName_(x.team)] && !done[removedKey_(x.team, x.who, x.to)]; })
    .map(function (x) { return { row: { 'Team': x.team, 'Person': x.who.name, 'Email': x.who.mail, 'Mobile': x.who.tel, 'Now in team': x.to, 'Removed details': x.details } }; });
  if (!rows.length) return;
  var sh = ss.getSheetByName(REMOVED_TAB + res.sfx), look = { issueTint: '#FEF9C3', tabColor: '#F59E0B' };
  if (sh) appendFilRows_(sh, rows, look); else writeCleanTab_(ss, REMOVED_TAB + res.sfx, REMOVED_HEADS, rows, look, { team: 'Team' }, null);
}
var createFiltrationMainRules_ = createFiltrationSheet_;
createFiltrationSheet_ = function (user, id, req) {
  var c = config_(id), rule = oneTeamRule_(c), url = rule && req && req.update ? (req.url || c.filSheet || c.filSheetGp) : '';
  GONE_ = {}; FLEX_RES_ = [];
  var parts = !rule ? [] : c.gpSheet ? [[c.sheet, c.teamsTab, 'STEM'], [c.gpSheet, c.gpTab, 'GP']].concat(c.stTab ? [[c.gpSheet, c.stTab, 'Startups']] : []) : c.levels ? [] : [[c.sheet, c.teamsTab, '']];
  if (url) parts.forEach(function (p) {
    if (!p[0]) return; GONE_[p[2]] = goneTeams_(url, c, p[2]);
    var res = processTrackForExport_(p[0], p[1], p[2], c), n = res && res.same ? samePeopleUpdate_(url, res) : 0; if (n) req.moved = (req.moved || 0) + n;
  });
  FLEX_RES_ = [];
  var out = createFiltrationMainRules_(user, id, req), to = out && !out.exists && !out.skipped ? out.url || url : '';
  if (to) FLEX_RES_.forEach(function (res) {
    writeRemoved_(to, res); var email = res.c.email && res.c.email[0]; // moved once: what a person brings back stays
    movedAdd_(openSheet_(to), res.same.map(function (x) { return '#moved|same' + res.sfx + '|' + normName_(x.row[res.c.team]) + '|' + (email ? normEmail_(x.row[email]) : ''); }));
  });
  GONE_ = {}; FLEX_RES_ = [];
  return out;
};
var filterRulesMainRules_ = filterRulesOf_;
filterRulesOf_ = function (c, isDual) {
  var r = filterRulesMainRules_(c, isDual); if (!oneTeamRule_(c)) return r;
  var add = [['The same people under another team name: the latest registration is kept, the older one goes to "Same people". To bring a team back, move its row to After filtration.', 'نفس الأشخاص باسم فريق آخر: نأخذ آخر تسجيل، والأقدم يذهب إلى "Same people". لإرجاع فريق، انقل صفه إلى After filtration.'],
    ['One or two people of an older team who joined a newer team: they are taken out of the older team only, and kept in "Removed people".', 'شخص أو اثنان من فريق أقدم انضموا إلى فريق أحدث: يتم إخراجهم من الفريق الأقدم فقط، وبياناتهم محفوظة في "Removed people".'],
    c.flex ? ['We know it is the same person by the email or mobile, never by the name.', 'نعرف أنه نفس الشخص من الإيميل أو الموبايل، وليس من الاسم أبدًا.'] : ['We know it is the same person by the national ID. If it is missing or wrong, by the email or mobile. Never by the name.', 'نعرف أنه نفس الشخص من الرقم القومي، وإذا كان ناقصًا أو خطأ فمن الإيميل أو الموبايل، وليس من الاسم أبدًا.'],
    ['What you put back in After filtration stays, and what you delete never comes back.', 'ما ترجعه إلى After filtration يبقى، وما تحذفه لا يعود.']];
  if (c.filterMode === 'uae') add.push(['All universities (any year) and all schools are accepted.', 'جميع الجامعات (أي سنة) وجميع المدارس مقبولة.'], ['Someone who registered alone stays, marked "1 person only" in "MARSAD check".', 'من سجل بمفرده يبقى مع علامة "1 person only" في عمود "MARSAD check".'], ['A team from outside the UAE stays, marked in "MARSAD check".', 'الفريق من خارج الإمارات يبقى مع علامة في عمود "MARSAD check".']);
  return r.slice(0, 2).concat(add, r.slice(2));
};

// ---------- the project's numbers ----------
var summarizeMainRules_ = summarize_;
summarize_ = function (teamRows, memberRows, c, now, contactRows, filteredRows) {
  var out = summarizeMainRules_(teamRows, memberRows, c, now, contactRows, filteredRows);
  if (c.stTab && !filteredRows) { out.funnel = null; out.autoFiltration = null; out.lists.teams.forEach(function (t) { if (t.stage) t.stage = 'Registered'; }); } // Deep Tech: no sheet yet, nobody was filtered
  if (!c.flex) return out;
  var f = c.flex, note = FLEX_NOTE_[sheetId_(c.sheet)], size = {};
  out.place = f.places; out.season = note ? note.season : null;
  teamRows.forEach(function (r) { size[String(r[c.team] || '').trim().toLowerCase() + '|' + String(r[c.country] || '').trim()] = parseInt(r[c.membersCount], 10) || 0; });
  out.lists.teams.forEach(function (t) {
    if (!t.people) t.people = size[String(t.team).trim().toLowerCase() + '|' + t.country] || null;
    t.country = SHORT_PLACE_[t.country] || t.country || 'Not given'; t.governorate = '';
    if (f.group && (!t.track || t.track === 'Not set')) t.track = 'Not given'; else if (!f.group) t.track = '';
  });
  var paid = out.lists.teams.filter(function (t) { return t.paid; });
  out.byCountry = count_(paid, function (t) { return t.country; }); out.byGovernorate = {};
  out.byTrack = f.group ? count_(paid, function (t) { return t.track; }) : {};
  delete out.byDay['']; if (!Object.keys(out.byDay).length) out.byDay = {};
  if (teamRows.length && teamRows[0]['Team age']) out.ages = Object.assign({ under: 0, over: 0, mixed: 0 }, count_(teamRows, function (r) { return r['Team age']; }));
  if (note && note.adults != null) out.adults = note.adults;
  if (note && note.submitted != null) out.submitted = teamRows.filter(function (r) { return r['Submitted'] === 'Yes'; }).length;
  if (note) { out.people = note.people; out.noTeam = note.noTeam; out.peopleByPlace = note.byPlace; }
  else if (!out.people) out.people = paid.reduce(function (n, t) { return n + (t.people || 0); }, 0) || null;
  // Before a filtration sheet exists nothing was filtered: no "passed" number is shown.
  if (!filteredRows) { out.funnel = null; out.autoFiltration = null; out.lists.teams.forEach(function (t) { if (t.stage) t.stage = 'Registered'; }); }
  return out;
};
// Names of any length are fine here, and nobody gives an Egyptian national ID. Emails are still checked.
var dataIssuesMainRules_ = dataIssues_;
dataIssues_ = function (rows, c) {
  var l = dataIssuesMainRules_(rows, c);
  if (!c.flex) return l;
  return l.filter(function (x) { return x.kinds.indexOf('email') >= 0; }).map(function (x) {
    x.problems = x.problems.filter(function (_, i) { return x.kinds[i] === 'email'; }); x.kinds = x.kinds.filter(function (k) { return k === 'email'; }); return x;
  });
};
// Management sees the places too: here they are the main chart.
var forUserMainRules_ = forUser_;
forUser_ = function (p, user) {
  var safe = forUserMainRules_(p, user);
  if (user && user.viewer && safe && safe.noTeam != null) { safe = Object.assign({}, safe); delete safe.noTeam; } // More details only (Ahmed, Dec 23)
  if (user && user.viewer && safe && safe.lists && p.place) {
    var by = {}; p.lists.teams.forEach(function (t) { by[t.key + '|' + t.team] = t.country; });
    ['ages', 'adults', 'submitted', 'peopleByPlace'].forEach(function (k) { if (p[k] != null) safe[k] = p[k]; }); safe.byCountry = p.byCountry; safe.lists.teams.forEach(function (t) { t.country = by[t.key + '|' + t.team] || ''; });
  }
  return safe;
};

// ---------- AI Analysis tab: written from the numbers only ----------
function flexAnalysis_(p, c) {
  var f = c.flex, W1 = function (n) { return n + ' ' + (n === 1 ? f.one : f.who); }, PL = f.places;
  var top = function (m) { return Object.keys(m || {}).filter(function (k) { return k && !/^(not given|outside the uae)$/i.test(k); }).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); };
  var pc = function (a, b) { var r = b ? Math.round(a / b * 100) : 0; return r >= 100 && a < b ? 99 : r; }, N = p.teams, cs = top(p.byCountry), st = top(p.byTrack), S = [], L = [], W = [], G = [];
  var ok = p.funnel && p.funnel[1] ? p.funnel[1].n : 0, passed = {};
  p.lists.teams.forEach(function (t) { if (t.paid && t.stage && t.stage !== 'Registered') passed[t.country] = 1; });
  if (p.people) S.push(p.people + (p.peopleByPlace ? ' people registered.' : ' people took part in ' + W1(N) + '.'));
  if (cs.length > 1) S.push(f.who.charAt(0).toUpperCase() + f.who.slice(1) + ' came from ' + cs.length + ' ' + PL[1] + '.');
  if (c.filterMode === 'startup') { var r = (p.byTrack.MVP || 0) + (p.byTrack.Seed || 0) + (p.byTrack.Growth || 0); if (r) S.push(W1(r) + ' (' + pc(r, N) + '%) are at MVP stage or later.'); }
  if (ok) S.push(ok + ' of ' + W1(N) + ' passed filtration (' + pc(ok, N) + '%), from ' + Object.keys(passed).length + ' ' + (Object.keys(passed).length === 1 ? PL[0] : PL[1]) + '.');
  if (p.submitted) S.push(W1(p.submitted) + ' submitted a project (' + pc(p.submitted, N) + '%).');
  if (p.ages) L.push(p.ages.under + ' ' + f.who + ' are all under 18, ' + p.ages.over + ' are all 18 or older and ' + p.ages.mixed + ' are mixed.');
  if (p.weekNew) S.push(W1(p.weekNew) + ' registered in the last 7 days.');
  if (cs[1]) L.push(cs[0][0] + ' (' + cs[0][1] + ') and ' + cs[1][0] + ' (' + cs[1][1] + ') brought ' + pc(cs[0][1] + cs[1][1], N) + '% of the ' + f.who + '.');
  if (st[1]) L.push('The biggest ' + f.groupWord + ' is ' + st[0][0] + ' with ' + W1(st[0][1]) + ' (' + pc(st[0][1], N) + '%).');
  if (p.target && p.teams < p.target) W.push(W1(p.target - N) + ' to go to the target of ' + p.target + '.');
  var few = cs.length > 3 ? cs.filter(function (x) { return x[1] <= 2; }) : []; if (few.length) W.push((few.length === 1 ? '1 ' + PL[0] + ' has' : few.length + ' ' + PL[1] + ' have') + ' only 1 or 2 ' + f.who + ': ' + few.map(function (x) { return x[0]; }).join(', ') + '.');
  if (p.girlsPct != null && Math.abs(p.girlsPct - 50) > 5) W.push((p.girlsPct < 50 ? 'Girls are ' + p.girlsPct : 'Boys are ' + (100 - p.girlsPct)) + '% of the members.');
  if (few.length) G.push('Look for partners in ' + few.slice(0, 4).map(function (x) { return x[0]; }).join(', ') + ' to bring more than 2 ' + f.who + ' from each.');
  if (!G.length && cs.length > 2) G.push(cs[cs.length - 1][0] + ' has room to grow: ' + W1(cs[cs.length - 1][1]) + ' so far.');
  return { headline: W1(N) + ' from ' + cs.length + ' ' + (cs.length === 1 ? PL[0] : PL[1]) + (ok ? ', ' + ok + ' passed filtration' : ''), strengths: S, legacy: L, weaknesses: W, fix: [], grow: G, fixed: true, at: new Date().toISOString(), teams: N };
}
var analysisMainRules_ = analysis_;
analysis_ = function (id, fresh) {
  var c = config_(id); if (!c.flex) return analysisMainRules_(id, fresh);
  var p = null; try { p = project_(id); } catch (e) {}
  return p && p.teams ? flexAnalysis_(p, c) : analysisMainRules_(id, fresh);
};

// ---------- the season (dates, target, filtration sheet) from Settings, for everybody ----------
// Settings used to stay on the device that saved them, so a new season would still look closed for everyone else.
var doPostMainRules_ = doPost;
doPost = function (e) {
  var res = doPostMainRules_(e), req = {};
  try { req = JSON.parse(e.postData.contents || '{}'); } catch (x) {}
  if (req.action !== 'me') return res;
  try {
    var o = JSON.parse(typeof res === 'string' ? res : res.getContent()); if (!o.ok) return res;
    o.season = {};
    Object.keys(PRESETS).forEach(function (id) {
      if (!PRESETS[id].flex) return;
      var s = getSettings_(id); o.season[id] = { dates: s.dates || null, target: s.target || null };
      if (!o.viewer) o.season[id].filSheet = s.filSheet || '';
      if (!o.viewer) ['teamsForm', 'teamsSheet', 'teamsTravel', 'teamsSurvey', 'teamsSurveySheet', 'teamsSurveyLast'].forEach(function (k) { if (s[k]) o.season[id][k] = s[k]; });   // Arab FinTech: the form and its sheets
    });
    return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  } catch (x) { return res; }
};
