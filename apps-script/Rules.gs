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

// UAE AI & IoT: a team from outside the UAE is marked for a check, never removed.
var classifyMainRules_ = classifyRow_;
classifyRow_ = function (r, c, aiVerdict) {
  var x = classifyMainRules_(r, c, aiVerdict);
  if (c.flex && c.filterMode === 'uae' && r['Emirate'] === 'Outside the UAE') { x.ideaFlag = x.yellow = true; (x.notes = x.notes || []).push('Check: the city is outside the UAE'); }
  return x;
};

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
  if (!tab || !(tab.find || tab.tracks)) return readTabMainRules_(url, tab);
  var sheets = flexSheet_(url).getSheets();
  if (tab.tracks) {
    var out = [];
    tab.tracks.forEach(function (t) {
      sheets.filter(function (s) { return t[0].test(s.getName()); }).forEach(function (s) { out = out.concat(trackRows_(readTabMainRules_(url, s.getName()), t[1])); });
    });
    return out;
  }
  var sh = sheets.filter(function (s) { return tab.find.test(s.getName()); })[0] || sheets[0], rows = readTabMainRules_(url, sh.getName());
  return tab.people ? peopleRows_(rows, url) : rows;
};
// Any of the track tabs → the same columns for all of them.
function trackRows_(rows, track) {
  if (!rows.length) return [];
  var h = Object.keys(rows[0]), t = { flex: { one: 'team', place: /^emirate/i } }; flexCols_(h, t);
  var web = flexPick_(h, [/^website/i]), stage = flexPick_(h, [/stage of development/i]), nid = flexPick_(h, [/number of (team )?members/i]);
  return rows.map(function (r) {
    var o = { 'Team Name': r[t.team] || '', 'Track': track, 'Emirate': emirateOf_(r[t.country] || r[t.city]), 'Date': r[t.date] || '', 'University / School': r[t.org] || '', 'Leader name': r[t.supervisor] || '',
      'Email': r[t.email[0]] || '', 'Phone': r[t.phone] || '', 'Idea': r[t.idea] || '', 'Stage': startupStage_(r[stage]), 'Website': r[web] || '', 'Number of Team Members': r[nid] || '' };
    for (var i = 1; i <= 6; i++) {
      var col = function (re) { return r[flexPick_(h, [new RegExp('^member\\s*' + i + '\\b.*' + re, 'i')])] || ''; };
      o['Member ' + i + ' Name'] = col('name.*english') || col('name'); o['Member ' + i + ' Email'] = col('e-?mail'); o['Member ' + i + ' Phone'] = col('(phone|mobile)'); o['Member ' + i + ' Gender'] = col('gender');
    }
    return o;
  }).filter(function (o) { return o['Team Name'] || o['Email']; });
}
// One row per person → one row per team. Parents' names and emails are never kept.
function peopleRows_(rows, url) {
  if (!rows.length) return [];
  var h = Object.keys(rows[0]), team = flexPick_(h, FLEX_TEAM), city = flexPick_(h, [/^city/i, /^place|^venue|^location/i]), year = flexPick_(h, [/^year/i]), date = flexPick_(h, FLEX_COLS.date);
  if (h.some(function (k) { return /^member\s*1\b/i.test(k); })) return rows;       // a normal form: one row per team already
  var g = flexPick_(h, [/^gender/i]), last = 0;
  if (year) { rows.forEach(function (r) { last = Math.max(last, parseInt(r[year], 10) || 0); }); rows = rows.filter(function (r) { return parseInt(r[year], 10) === last; }); }
  var by = {}, list = [], note = { season: last || null, noTeam: 0, people: rows.length, byPlace: {} };
  rows.forEach(function (r) {
    var c = cityOf_(r[city]), n = String(r[team] || '').trim();
    note.byPlace[c] = (note.byPlace[c] || 0) + 1;
    if (!n || /^(n\s*\/?\s*a|none|no( team)?|not? yet|-+|\.+)$/i.test(n)) { note.noTeam++; return; }
    var k = c + '|' + n.replace(/\s+/g, ' ').toLowerCase(), t = by[k];
    if (!t) { t = by[k] = { 'Team Name': n, 'City': c, 'Date': date ? r[date] : '', 'Number of Team Members': 0 }; list.push(t); }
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

// ---------- one person, one team (Ahmed, Dec 17) ----------
// The same people under another team name: 80% or more of the smaller team → the latest registration stays, the older one goes to
// "Same people" and is not counted. Fewer → both stay, the older one is marked. Compared by email or mobile, never by name.
// Nobody is lost: a coordinator can move a row back to After filtration, and it stays there.
function peopleOf_(r) {
  var by = {};
  Object.keys(r).forEach(function (k) {
    var m = k.match(/^member\s*(\d+)\b/i); if (!m) return;
    var v = String(r[k] || ''), x = by[m[1]] = by[m[1]] || {};
    if (/e-?mail/i.test(k)) x.mail = normEmail_(v); else if (/phone|mobile/i.test(k)) { v = v.replace(/\D+/g, '').slice(-9); if (v.length === 9) x.tel = v; }
  });
  return Object.keys(by).map(function (i) { return by[i]; }).filter(function (x) { return x.mail || x.tel; });
}
function sameShare_(a, b) {
  if (!a.length || !b.length) return { n: 0, share: 0 };
  var s = a.length <= b.length ? a : b, l = s === a ? b : a;
  var n = s.filter(function (x) { return l.some(function (y) { return (x.mail && x.mail === y.mail) || (x.tel && x.tel === y.tel); }); }).length;
  return { n: n, share: n / s.length };
}
var processMainRules_ = processTrackForExport_;
processTrackForExport_ = function (sheetUrl, tabName, srcLevel, baseCfg) {
  var res = processMainRules_(sheetUrl, tabName, srcLevel, baseCfg);
  if (!res || !baseCfg.flex) return res;
  var c = res.c, all = res.ready.map(function (it, i) { var d = parseDate_(it.row[c.date]); return { it: it, p: peopleOf_(it.row), t: d ? d.getTime() : 0, i: i }; }).sort(function (x, y) { return x.t - y.t || x.i - y.i; });
  res.same = [];
  all.forEach(function (o, i) {
    if (o.it.row._partner) return;
    for (var j = all.length - 1; j > i; j--) {
      var s = sameShare_(o.p, all[j].p), name = all[j].it.row[c.team]; if (!s.n) continue;
      if (s.share >= 0.8) { o.out = true; res.same.push({ row: o.it.row, reason: 'The same people registered again later as "' + name + '": the latest is kept' }); return; }
      o.it.ideaFlag = o.it.yellow = true; (o.it.notes = o.it.notes || []).push('Check: ' + s.n + (s.n === 1 ? ' person is' : ' people are') + ' also in the newer team "' + name + '"');
    }
  });
  var gone = all.filter(function (o) { return o.out; }).map(function (o) { return o.it; });
  res.ready = res.ready.filter(function (it) { return gone.indexOf(it) < 0; });
  res.stat.ready = res.ready.length; res.stat.ideaCheck = res.ready.filter(function (x) { return x.ideaFlag; }).length;
  return res;
};
// Update: an older team already sitting in After filtration moves to "Same people" once. If a person brings it back, it stays.
var createFiltrationMainRules_ = createFiltrationSheet_;
createFiltrationSheet_ = function (user, id, req) {
  var c = config_(id), url = c.flex && req && req.update ? (req.url || c.filSheet) : '', before = {}, res = null;
  if (url) try {
    res = processTrackForExport_(c.sheet, c.teamsTab, '', c);
    var t0 = openSheet_(url).getSheetByName('Same people'); if (t0) t0.getDataRange().getValues().slice(1).forEach(function (r) { before[normName_(r[0])] = true; });
  } catch (e) { res = null; }
  if (res && res.same.length) try {
    var ss = openSheet_(url), af = ss.getSheetByName('After filtration'), v = af.getDataRange().getValues(), h = v[0].map(String), ti = h.indexOf(res.c.team), mi = h.indexOf(res.c.email[0]);
    for (var i = v.length - 1; i > 0; i--) {
      if (before[normName_(v[i][ti])]) continue;
      if (res.same.some(function (x) { return normName_(x.row[res.c.team]) === normName_(v[i][ti]) && (mi < 0 || normEmail_(x.row[res.c.email[0]]) === normEmail_(v[i][mi])); })) { af.deleteRow(i + 1); var sameRow = res.same.filter(function (x) { return normName_(x.row[res.c.team]) === normName_(v[i][ti]); });
        var sh = ss.getSheetByName('Same people'); if (sh) appendFilRows_(sh, sameRow, { withReason: true, issueTint: '#FEE2E2' }); else writeCleanTab_(ss, 'Same people', res.heads, sameRow, { withReason: true, issueTint: '#FEE2E2', tabColor: '#DC2626' }, res.c, null); }
    }
  } catch (e) {}
  return createFiltrationMainRules_(user, id, req);
};
var filterRulesMainRules_ = filterRulesOf_;
filterRulesOf_ = function (c, isDual) {
  var r = filterRulesMainRules_(c, isDual); if (!c.flex) return r;
  var add = [['The same people under another team name: the latest registration is kept, the older one goes to "Same people". To bring a team back, move its row to After filtration.', 'نفس الأشخاص باسم فريق آخر: نأخذ آخر تسجيل، والأقدم يذهب إلى "Same people". لإرجاع فريق، انقل صفه إلى After filtration.']];
  if (c.filterMode === 'uae') add.push(['All universities (any year) and all schools are accepted.', 'جميع الجامعات (أي سنة) وجميع المدارس مقبولة.'], ['A team from outside the UAE stays, marked in "MARSAD check".', 'الفريق من خارج الإمارات يبقى مع علامة في عمود "MARSAD check".']);
  return r.slice(0, 2).concat(add, r.slice(2));
};

// ---------- the project's numbers ----------
var summarizeMainRules_ = summarize_;
summarize_ = function (teamRows, memberRows, c, now, contactRows, filteredRows) {
  var out = summarizeMainRules_(teamRows, memberRows, c, now, contactRows, filteredRows);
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
  if (user && user.viewer && safe && safe.lists && p.place) {
    var by = {}; p.lists.teams.forEach(function (t) { by[t.key + '|' + t.team] = t.country; });
    safe.byCountry = p.byCountry; safe.lists.teams.forEach(function (t) { t.country = by[t.key + '|' + t.team] || ''; });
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
  if (p.people) S.push(p.people + ' people took part' + (p.noTeam ? ', ' + (p.people - p.noTeam) + ' of them in ' + W1(N) : ' in ' + W1(N)) + '.');
  if (cs.length > 1) S.push(f.who.charAt(0).toUpperCase() + f.who.slice(1) + ' came from ' + cs.length + ' ' + PL[1] + '.');
  if (c.filterMode === 'startup') { var r = (p.byTrack.MVP || 0) + (p.byTrack.Seed || 0) + (p.byTrack.Growth || 0); if (r) S.push(W1(r) + ' (' + pc(r, N) + '%) are at MVP stage or later.'); }
  if (ok) S.push(ok + ' of ' + W1(N) + ' passed filtration (' + pc(ok, N) + '%), from ' + Object.keys(passed).length + ' ' + (Object.keys(passed).length === 1 ? PL[0] : PL[1]) + '.');
  if (p.weekNew) S.push(W1(p.weekNew) + ' registered in the last 7 days.');
  if (cs[1]) L.push(cs[0][0] + ' (' + cs[0][1] + ') and ' + cs[1][0] + ' (' + cs[1][1] + ') brought ' + pc(cs[0][1] + cs[1][1], N) + '% of the ' + f.who + '.');
  if (st[1]) L.push('The biggest ' + f.groupWord + ' is ' + st[0][0] + ' with ' + W1(st[0][1]) + ' (' + pc(st[0][1], N) + '%).');
  if (p.target && p.teams < p.target) W.push(W1(p.target - N) + ' to go to the target of ' + p.target + '.');
  if (p.noTeam) W.push(p.noTeam + ' people (' + pc(p.noTeam, p.people) + '%) registered without a team.');
  var few = cs.length > 3 ? cs.filter(function (x) { return x[1] <= 2; }) : []; if (few.length) W.push((few.length === 1 ? '1 ' + PL[0] + ' has' : few.length + ' ' + PL[1] + ' have') + ' only 1 or 2 ' + f.who + ': ' + few.map(function (x) { return x[0]; }).join(', ') + '.');
  if (p.girlsPct != null && Math.abs(p.girlsPct - 50) > 5) W.push((p.girlsPct < 50 ? 'Girls are ' + p.girlsPct : 'Boys are ' + (100 - p.girlsPct)) + '% of the members.');
  if (p.noTeam) G.push('Help people who come alone find a team before the event: ' + p.noTeam + ' had none.');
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
    });
    return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  } catch (x) { return res; }
};
