// Filtration for every idea project (Ahmed, Dec 23). Loaded last on the server, after Nasa.gs. Robotics projects are not touched.
//   1. A participant cannot be the supervisor: the same name in both → the team goes to "Supervisor is a member" and is not counted.
//      The supervisor's name is another person but the email or mobile is a member's → the team stays, marked for the coordinator.
//   2. End filter: every team left gets its own code in the first column ("Team Code"), and nothing is added to the sheet any more.
//   3. NASA: one sheet with everybody from the four cities (names and emails are only in that sheet, never in MARSAD).
// Never touches verify_() or CLIENT_ID.

// ---------- 1. the supervisor rule ----------
var SUP_TAB = 'Supervisor is a member';
function supName_(s) {
  return String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[^a-z\u0621-\u064A\s]/g, ' ').replace(/(^|\s)(dr|prof|professor|doctor|eng|engineer|mr|mrs|ms|miss|teacher|ta|د|م|ا|دكتور|دكتوره|الدكتور|الدكتوره|مهندس|المهندس|استاذ|الاستاذ|استاذه|الاستاذه)(?=\s|$)/g, ' ').replace(/(^|\s)(dr|eng|mr|ms|د|م|ا)(?=\s|$)/g, ' ').trim().split(/\s+/).filter(String);
}
// Two full names of one person: the same words, or one is the start of the other (a shorter way to write it).
function supSame_(a, b, contact) {
  if (!a.length || !b.length) return false;
  if (a.join(' ') === b.join(' ')) return a.length > 1 || contact;
  var s = a.length <= b.length ? a : b, l = s === a ? b : a;
  return s[0] === l[0] && s.length >= (contact ? 2 : 3) && s.every(function (w) { return l.indexOf(w) >= 0; });
}
// { same: 'Member 2' } = rejected · { contact: 'Member 2', what: 'email' } = marked only · null = fine or no supervisor in the form.
function supCheck_(r) {
  if (r._sup !== undefined) return r._sup;
  var sup = { names: [], mail: '', tel: '' }, mem = {};
  Object.keys(r).forEach(function (k) {
    var v = String(r[k] == null ? '' : r[k]).trim(), m = k.match(/^member\s*(\d+)\b/i), s = /^supervisor/i.test(k); if (!v || (!m && !s)) return;
    var o = s ? sup : (mem[m[1]] = mem[m[1]] || { names: [], mail: '', tel: '' });
    if (/e-?mail/i.test(k)) o.mail = normEmail_(v); else if (/phone|mobile/i.test(k)) { v = v.replace(/\D+/g, '').slice(-9); if (v.length === 9) o.tel = v; } else if (/name/i.test(k)) o.names.push(supName_(v));
  });
  var mark = null;
  for (var i in mem) {
    var o = mem[i], what = sup.mail && sup.mail === o.mail ? 'email' : sup.tel && sup.tel === o.tel ? 'mobile' : '';
    if (sup.names.some(function (a) { return o.names.some(function (b) { return supSame_(a, b, !!what); }); })) return { same: 'Member ' + i };
    if (what && !mark) mark = { contact: 'Member ' + i, what: what };
  }
  return mark;
}
var SUP_REASON_ = 'The supervisor is a participant in the team';
var classifyBeforeSup_ = classifyRow_;
classifyRow_ = function (r, c, aiVerdict) {
  var x = classifyBeforeSup_(r, c, aiVerdict); if (!c.filterMode || !x.ok) return x;
  var s = supCheck_(r); if (!s) return x;
  if (s.same) { x.ok = false; x.bucket = 'self_sup'; x.reasons = [SUP_REASON_ + ' (' + s.same + ')']; return x; }
  x.ideaFlag = x.yellow = true; (x.notes = x.notes || []).push('Check: the supervisor\'s ' + s.what + ' is ' + s.contact + '\'s');
  return x;
};
var filterRulesBeforeSup_ = filterRulesOf_;
filterRulesOf_ = function (c, isDual) {
  var r = filterRulesBeforeSup_(c, isDual); if (c.filterMode === 'startup') return r;
  return r.slice(0, 2).concat([['A participant cannot be the supervisor: a team with the same name in both goes to "' + SUP_TAB + '" and is not counted. If only the supervisor\'s email or mobile is a member\'s, the team stays, marked in "MARSAD check".', 'لا يمكن أن يكون المشارك هو المشرف: الفريق الذي يتكرر فيه نفس الاسم يذهب إلى "' + SUP_TAB + '" ولا يُحسب. إذا كان إيميل أو موبايل المشرف فقط هو نفسه لأحد الأعضاء، يبقى الفريق مع علامة في عمود "MARSAD check".']], r.slice(2));
};

// What MARSAD moved out of After filtration once. A row a person puts back (cut and paste too) stays.
function movedKeys_(ss) {
  var o = {}, sh = ss.getSheetByName(FIL_META); if (sh) sh.getDataRange().getValues().forEach(function (r) { if (String(r[0]).indexOf('#moved|') === 0) o[r[0]] = true; }); return o;
}
function movedAdd_(ss, keys) {
  var sh = ss.getSheetByName(FIL_META), has = movedKeys_(ss); keys = keys.filter(function (k, i) { return !has[k] && keys.indexOf(k) === i; }); if (!sh || !keys.length) return;
  sh.getRange(sh.getLastRow() + 1, 1, keys.length, 2).setValues(keys.map(function (k) { return [k, '']; }));
}
function sheetRows_(sh) {
  var v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x || '').trim(); });
  return { h: h, rows: v.slice(1).map(function (r, i) { var o = {}; h.forEach(function (k, j) { o[k] = r[j] == null ? '' : r[j]; }); return { at: i + 2, row: o }; }) };
}
// Teams already sitting in After filtration follow the supervisor rule too, once each. (Deep Tech's startups are checked when they enter: their form may have a leader, not a supervisor.)
function supUpdate_(ss, c) {
  var done = movedKeys_(ss), n = 0;
  ss.getSheets().forEach(function (sh) {
    var m = sh.getName().match(/^After filtration( - (?:GP|STEM))?$/); if (!m || !sh.getLastRow()) return;
    var d = sheetRows_(sh), cc = Object.assign({}, c); autoCols_(d.h, cc); var out = [];
    d.rows.forEach(function (x) { var key = '#moved|sup' + filKey_(x.row, cc, (m[1] || '').replace(' - ', '')), s = supCheck_(x.row); if (s && s.same && !done[key]) out.push({ at: x.at, key: key, row: x.row, reason: SUP_REASON_ + ' (' + s.same + ')' }); });
    if (!out.length) return;
    var name = SUP_TAB + (m[1] || ''), look = { withReason: true, issueTint: '#FEE2E2', tabColor: '#DC2626' }, to = ss.getSheetByName(name);
    if (to) appendFilRows_(to, out, look); else writeCleanTab_(ss, name, d.h.filter(function (k) { return ['MARSAD check', 'Review Flag', 'Approved?', 'Notes', 'Removal Reason'].indexOf(k) < 0; }), out, look, cc, null);
    movedAdd_(ss, out.map(function (x) { return x.key; }));
    out.reverse().forEach(function (x) { sh.deleteRow(x.at); }); n += out.length;
  });
  return n;
}

// ---------- 2. End filter ----------
var CODE_COL = 'Team Code', CODES_TAB = '_MARSAD codes';
var CODE_PREFIX = { 'iot-eg': { GP: 'IGP', STEM: 'ISTEM' }, 'deeptech': { GP: 'DTGP', STEM: 'DTSTEM', Startups: 'DTST' }, 'iot-ae': { 'Grad Projects': 'UAEGP', 'High Schools': 'UAEHS', 'Startups': 'UAEST' }, 'fintech': { '': 'AFC' }, 'nasa': { '': 'NASA' } };
function filUrl_(id) { return id === 'nasa' ? getSettings_('nasa').filSheet || '' : (function (c) { return c.filSheet || c.filSheetGp || ''; })(config_(id)); }
// { by, at, teams } when the filter of this project is closed, otherwise null. A new sheet starts open. Settlement starts from here.
function filClosed_(id) {
  var x = null; try { x = JSON.parse(PropertiesService.getScriptProperties().getProperty('closed:' + id) || 'null'); } catch (e) {}
  return x && x.at && x.sheet === sheetId_(filUrl_(id)) ? x : null;
}
// The year in the code: the competition's year (NASA: its season · FinTech: the year they registered · the others: from August it is next year's).
function codeYear_(id, rows, c) {
  var y = 0;
  if (id === 'nasa') rows.forEach(function (x) { y = Math.max(y, parseInt(x.row['Season'], 10) || 0); });
  if (id === 'fintech' && c.date) rows.forEach(function (x) { var d = x.row[c.date] instanceof Date ? x.row[c.date] : parseDate_(x.row[c.date]); if (d) y = Math.max(y, d.getFullYear()); });
  if (!y) { var n = new Date(); y = n.getFullYear() + (n.getMonth() >= 7 ? 1 : 0); }
  return ('0' + y % 100).slice(-2);
}
function endFilter_(user, id) {
  if (!CODE_PREFIX[id]) throw new Error('This project has no filtration sheet.');
  if (!filUrl_(id)) throw new Error('Generate the filtration sheet first.');
  if (filClosed_(id)) throw new Error('The filter is already closed.');
  createFiltrationSheet_(user, id, { update: true }); // the last registrations come in before it closes
  var ss = openSheet_(filUrl_(id)), c = config_(id), tabs = ss.getSheets().filter(function (s) { return /^After filtration( - (GP|STEM|Startups))?$/.test(s.getName()); });
  var cs = ss.getSheetByName(CODES_TAB), old = cs ? cs.getDataRange().getValues().slice(1) : [], byKey = {}, last = {}, year = '';
  old.forEach(function (r) { byKey[r[1]] = r[0]; var m = String(r[0]).match(/^(.+?)(\d\d)_(\d+)$/); if (m) { last[m[1]] = Math.max(last[m[1]] || 0, +m[3]); year = m[2]; } });
  var made = [], total = 0;
  tabs.forEach(function (sh) {
    var d = sheetRows_(sh), cc = Object.assign({}, c), lv = (sh.getName().match(/(GP|STEM|Startups)$/) || [''])[0]; if (id !== 'nasa') autoCols_(d.h, cc);
    year = year || codeYear_(id, d.rows, cc);
    var used = {}, col = d.rows.map(function (x) {
      var r = x.row; if (!Object.keys(r).some(function (k) { return k !== CODE_COL && String(r[k]).trim(); })) return [''];
      var key = id === 'nasa' ? normName_(r['City']) + '|' + normName_(r['Team Name']) : filKey_(r, cc, lv);
      if (id !== 'nasa') { var k0 = key, n = 1; while (used[key]) key = k0 + '#' + (++n); }
      if (!used[key]) { used[key] = true; total++; }
      if (!byKey[key]) {
        var P = CODE_PREFIX[id], p = P[lv] || P[String(r[cc.track] || '').trim()] || P[''] || Object.keys(P).map(function (q) { return P[q]; })[0];
        last[p] = (last[p] || 0) + 1; byKey[key] = p + year + '_' + ('00' + last[p]).slice(-Math.max(3, String(last[p]).length)); made.push([byKey[key], key, String(r[cc.team] || r['Team Name'] || '')]);
      }
      return [byKey[key]];
    });
    if (d.h[0] !== CODE_COL) {
      sh.insertColumnBefore(1); sh.getRange(1, 1).setValue(CODE_COL).setFontWeight('bold').setBackground('#1E1B4B').setFontColor('#FFFFFF').setHorizontalAlignment('center').setVerticalAlignment('middle');
      try { sh.setColumnWidth(1, 120); sh.setFrozenColumns(1); } catch (e) {}
    }
    if (col.length) sh.getRange(2, 1, col.length, 1).setValues(col).setFontWeight('bold').setFontColor('#1E1B4B').setBackground('#EDE9FE').setHorizontalAlignment('center').setVerticalAlignment('middle');
    try { sh.protect().setDescription('MARSAD: filter closed').setWarningOnly(true); } catch (e) {} // a warning before any change
  });
  // Every code ever given, hidden: a deleted code comes back at the next End filter, and a number is never given twice.
  if (!cs) { cs = ss.insertSheet(CODES_TAB, ss.getSheets().length); cs.appendRow(['Code', 'Key', 'Team']); try { cs.hideSheet(); } catch (e) {} }
  if (made.length) cs.getRange(cs.getLastRow() + 1, 1, made.length, 3).setValues(made.map(function (r) { return [r[0], r[1], flatCell_(r[2])]; }));
  var st = { sheet: ss.getId(), at: new Date().toISOString(), by: user.email, teams: total };
  PropertiesService.getScriptProperties().setProperty('closed:' + id, JSON.stringify(st)); cacheDel_('proj:' + id); cacheDel_('summary');
  return filState_(id);
}
function openFilter_(id) {
  if (!filClosed_(id)) throw new Error('The filter is already open.');
  openSheet_(filUrl_(id)).getSheets().forEach(function (sh) { try { sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(function (p) { if (p.getDescription() === 'MARSAD: filter closed') p.remove(); }); } catch (e) {} });
  PropertiesService.getScriptProperties().setProperty('closed:' + id, ''); return filState_(id);
}
function filState_(id) { var x = filClosed_(id); return { ok: true, url: filUrl_(id), closed: x ? { at: x.at, by: x.by, teams: x.teams } : null }; }

// The sheet belongs to the person who pressed Generate (it moves to their Drive); if Google refuses, they can edit it.
function giveTo_(ss, user) {
  if (!user || !user.email || user.email === Session.getEffectiveUser().getEmail()) return;
  try { DriveApp.getFileById(ss.getId()).setOwner(user.email); } catch (e) { try { ss.addEditor(user.email); } catch (e2) {} }
}

// ---------- 3. NASA: everybody in one sheet ----------
var NASA_FULL = NASA_PEOPLE.replace('userDetails { country }', 'userDetails { country fullName email }');
var NASA_COLS = ['Season', 'City', 'Team Name', 'Name', 'Email', 'Age', 'Status', 'Type', 'Project Submitted', 'Country', 'Date'];
var NASA_LIVE = ['Team Name', 'Age', 'Status', 'Type', 'Project Submitted']; // these follow NASA's site; the rest of a row is the coordinator's
function nasaFullRow_(n, year, city) {
  var b = nasaRow_(n, year, city), u = n.userDetails || {};
  return { 'Season': b[0], 'City': b[1], 'Team Name': b[2], 'Name': String(u.fullName || '').trim(), 'Email': String(u.email || '').trim(), 'Age': b[3], 'Status': b[5], 'Type': b[6], 'Project Submitted': b[4], 'Country': b[7], 'Date': b[8] };
}
function nasaPeopleSheet_(user, req) {
  var S = getSettings_('nasa'), url = S.filSheet; if (!S.nasaAccounts) throw new Error('Add the NASA accounts sheet in Settings first.');
  if (url && !req.update && !req.force) return { ok: true, exists: true, url: url, updated: false, dual: false, title: 'A NASA sheet was already generated: press Update same sheet', counts: { total: 0, duplicatesRemoved: 0, ready: 0 } };
  var failed = [], people = [], season = 0;
  nasaAccounts_(S.nasaAccounts).forEach(function (a) {
    try { var g = nasaCity_(a, NASA_FULL, nasaFullRow_); season = Math.max(season, g.year); people = people.concat(g.rows); } catch (e) { failed.push(a.city + ': ' + String(e.message || e).slice(0, 100)); }
  });
  people = people.filter(function (p) { return p['Season'] === season; });
  if (!people.length || (!req.update && failed.length)) throw new Error('NASA did not give every city. ' + failed.join(' · '));
  var key = function (r) { return normEmail_(r['Email']) + '|' + r['City']; }, inTeam = function (r) { return !NASA_NONE.test(String(r['Team Name'] || '').trim()); };
  people.sort(function (a, b) { var x = [a['City'], normName_(a['Team Name'])].join('|'), y = [b['City'], normName_(b['Team Name'])].join('|'); return x < y ? -1 : x > y ? 1 : 0; });
  var A = 'After filtration', N = 'Without a team', look = { issueTint: '#FEF9C3', tabColor: '#F59E0B' }, ready = { isReady: true, tabColor: '#16A34A' };
  var item = function (p) { return { row: p }; }, heads = function (t, sh) { return sh ? sheetRows_(sh) : { h: NASA_COLS, rows: [] }; };
  var ss = null, isNew = false, added = 0;
  if (req.update && url) ss = openSheet_(url);
  if (!ss) {
    isNew = true; ss = SpreadsheetApp.create((NAMES['nasa'] || 'NASA') + ' — Everybody ' + Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'));
    writeCleanTab_(ss, A, NASA_COLS, people.filter(inTeam).map(item), ready, { team: 'Team Name' }, null);
    writeCleanTab_(ss, N, NASA_COLS, people.filter(function (p) { return !inTeam(p); }).map(item), look, { team: 'Team Name' }, null);
    var s1 = ss.getSheetByName('Sheet1'); if (s1) ss.deleteSheet(s1); added = people.length;
    ss.insertSheet(FIL_META, ss.getSheets().length).appendRow(['Key', 'Tab']); try { ss.getSheetByName(FIL_META).hideSheet(); } catch (e) {}
    ss.getSheetByName(FIL_META).getRange(2, 1, people.length, 2).setValues(people.map(function (p) { return ['p|' + key(p), '']; }));
  } else {
    var meta = ss.getSheetByName(FIL_META), known = {}, now = {}; if (meta) meta.getDataRange().getValues().forEach(function (r) { known[r[0]] = true; });
    people.forEach(function (p) { now[key(p)] = p; });
    var here = {}, move = { a: [], n: [] };
    [A, N].forEach(function (name) {
      var sh = ss.getSheetByName(name); if (!sh || sh.getLastRow() < 2) return;
      var d = sheetRows_(sh), gone = [], cols = NASA_LIVE.filter(function (k) { return d.h.indexOf(k) >= 0; });
      d.rows.forEach(function (x) {
        var k = key(x.row), p = now[k]; if (!normEmail_(x.row['Email'])) return; here[k] = true; if (!p) return;
        cols.forEach(function (q) { x.row[q] = p[q]; });
        if (inTeam(p) !== (name === A)) { gone.push(x.at); move[name === A ? 'n' : 'a'].push({ row: x.row }); } // joined or left a team since
      });
      cols.forEach(function (q) { sh.getRange(2, d.h.indexOf(q) + 1, d.rows.length, 1).setValues(d.rows.map(function (x) { return [flatCell_(x.row[q])]; })); });
      gone.reverse().forEach(function (r) { sh.deleteRow(r); });
    });
    // New people only: a row the coordinator deleted never comes back.
    var fresh = people.filter(function (p) { return !here[key(p)] && !known['p|' + key(p)]; }); added = fresh.length;
    fresh.forEach(function (p) { move[inTeam(p) ? 'a' : 'n'].push(item(p)); });
    [[A, move.a, ready], [N, move.n, look]].forEach(function (t) { if (!t[1].length) return; var sh = ss.getSheetByName(t[0]); if (sh) appendFilRows_(sh, t[1], t[2]); else writeCleanTab_(ss, t[0], NASA_COLS, t[1], t[2], { team: 'Team Name' }, null); });
    if (meta && fresh.length) meta.getRange(meta.getLastRow() + 1, 1, fresh.length, 2).setValues(fresh.map(function (p) { return ['p|' + key(p), '']; }));
  }
  if (isNew) { giveTo_(ss, user); S = getSettings_('nasa'); S.filSheet = ss.getUrl(); PropertiesService.getScriptProperties().setProperty('settings:nasa', JSON.stringify(S)); }
  else if (!req.auto) try { if (user && user.email) ss.addEditor(user.email); } catch (e) {}
  var teams = {}; people.filter(inTeam).forEach(function (p) { teams[p['City'] + '|' + normName_(p['Team Name'])] = 1; });
  return { ok: true, id: ss.getId(), url: ss.getUrl(), title: ss.getName(), dual: false, updated: !isNew, added: isNew ? null : added, failed: failed, people: people.length, counts: { total: people.length, duplicatesRemoved: 0, ready: Object.keys(teams).length } };
}
// The dashboard keeps reading NASA from its own numbers, not from this sheet.
var configBeforeFilter_ = config_;
config_ = function (id) { var c = configBeforeFilter_(id); if (id === 'nasa') { c.filSheet = ''; c.filSheetGp = ''; } return c; };
var nasaPullBeforeFilter_ = nasaPull_;
nasaPull_ = function () { var st = nasaPullBeforeFilter_(); try { if (getSettings_('nasa').filSheet && !filClosed_('nasa')) nasaPeopleSheet_(null, { update: true, auto: true }); } catch (e) {} return st; };

// ---------- Generate / Update, with the three rules above ----------
var createFiltrationBeforeFilter_ = createFiltrationSheet_;
createFiltrationSheet_ = function (user, id, req) {
  req = req || {}; var closed = filClosed_(id);
  if (closed && req.auto) return { ok: true, skipped: true };
  if (closed && (req.update || req.force)) throw new Error('The filter is closed. Press "Open the filter again" first.');
  if (id === 'nasa') return nasaPeopleSheet_(user, req);
  var url = req.update ? req.url || filUrl_(id) : '', c = config_(id);
  if (url && c.filterMode) try { var ss = openSheet_(url); if (ss.getSheetByName(FIL_META)) req.moved = supUpdate_(ss, c); } catch (e) {}
  var out = createFiltrationBeforeFilter_(user, id, req);
  if (req.moved) { cacheDel_('proj:' + id); cacheDel_('summary'); }
  return out;
};
// Names and emails of the people in each NASA team, read from the “Everybody” sheet Ahmed made. For the team only, never management; not kept anywhere.
function nasaWho_() {
  var url = getSettings_('nasa').filSheet, out = { ok: true, sheet: !!url, teams: {} }; if (!url) return out;
  readTab_(url, 'After filtration').forEach(function (r) {
    var t = String(r['Team Name'] || '').replace(/\s+/g, ' ').trim(); if (NASA_NONE.test(t)) return;
    var k = r['City'] + '|' + t.toLowerCase(); (out.teams[k] = out.teams[k] || []).push({ name: String(r['Name'] || '').trim(), email: String(r['Email'] || '').trim() });
  });
  return out;
}
var doPostBeforeFilter_ = doPost;
doPost = function (e) {
  var req = {}; try { req = JSON.parse(e.postData.contents || '{}'); } catch (x) {}
  if (['endFilter', 'openFilter', 'filState', 'nasaPeople'].indexOf(req.action) < 0) return doPostBeforeFilter_(e);
  var out;
  try {
    var user = verify_(req.idToken); roles_(user, req.viewAs); canSee_(user, req.id); if (user.viewer) throw new Error('Team only.');
    out = req.action === 'nasaPeople' ? nasaWho_() : req.action === 'filState' ? filState_(req.id) : withLock_(function () { return req.action === 'endFilter' ? endFilter_(user, req.id) : openFilter_(req.id); });
  } catch (err) { out = { ok: false, error: String(err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
};
