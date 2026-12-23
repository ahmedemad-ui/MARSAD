// Teams data form (Arab FinTech Challenge): idea, logo, passports and visa photos of the teams that passed.
// Its own file, loaded LAST (after Filter.gs). Two links in Settings: the form (teamsForm) and its answers sheet (teamsSheet).
//   who still has to answer  = teams in After filtration whose name is not in the answers
//   which passport is wrong  = read from the "Passport check" tab of the answers sheet (the rules live there, once)
// Flights & rooms sheet (teamsTravel): “Update flights & rooms” writes the teams that answered, one row per person. Append only: what people typed is
// never changed, a deleted row never comes back; only a name corrected in the form is corrected here.
// The app sends the emails from the coordinator's own Gmail; here we only remember who got one ("MARSAD — Data" → tab "Teams data").
// Passport numbers, scans and photos never leave the answers sheet. Nothing is deleted. Never touches verify_() or CLIENT_ID.
var TD_TAB = 'Teams data', TD_HEAD = ['Project', 'Kind', 'Key', 'Team', 'Sent on', 'Sent by', 'Times'];
var TD_PROJECTS = ['fintech'];
// The emails of the finals: to every team that passed, one email per team with all its members. The coordinator edits the text in the
// app; the last text is kept here (one property per email), so every coordinator opens the same one.
var TD_MAILS = ['win', 'online', 'program', 'pitch', 'ticket', 'thanks'];
function tdMails_(id) {
  var P = PropertiesService.getScriptProperties(), o = {};
  TD_MAILS.forEach(function (k) { try { var x = JSON.parse(P.getProperty('tdmail:' + id + ':' + k) || 'null'); if (x && x.text) o[k] = x; } catch (e) {} });
  return o;
}
function teamsMailSave_(user, id, kind, subject, text) {
  if (TD_MAILS.indexOf(kind) < 0) throw new Error('Nothing to save.');
  var P = PropertiesService.getScriptProperties(), key = 'tdmail:' + id + ':' + kind; subject = String(subject || '').trim(); text = String(text || '').trim();
  if (!text) { P.deleteProperty(key); return { ok: true }; }              // empty = back to the first text
  if (text.length > 4000) throw new Error('This email is too long to save. Shorten it a little.');
  P.setProperty(key, JSON.stringify({ subject: subject.slice(0, 200), text: text, by: user.email })); return { ok: true };
}
function tdLog_(id) {
  var m = {};
  dataTab_(TD_TAB, TD_HEAD).getDataRange().getValues().slice(1).forEach(function (r, i) { if (r[0] === id) m[r[1] + '|' + r[2]] = { at: i + 2, on: idfixDay_(r[4]), times: Number(r[6]) || 1 }; });
  return m;
}
function tdSheet_(url) {
  var ss = openSheet_(url), tabs = ss.getSheets(), ck = ss.getSheetByName('Passport check');
  var ans = tabs.filter(function (s) { return s.getLastRow() >= 1 && s.getLastColumn() >= 5 && s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].some(function (h) { return /^team name/i.test(String(h).trim()); }); })[0];
  if (!ans || !ck) throw new Error('The answers sheet needs its two tabs: the form answers and “Passport check”.');
  return { ans: ans, ck: ck };
}
function teamsData_(id) {
  var S = getSettings_(id), out = { ok: true, form: S.teamsForm || '', sheet: S.teamsSheet || '', travel: S.teamsTravel || '', waiting: [], answered: 0, ready: 0, fix: [], noMail: [], teams: [], survey: S.teamsSurvey || '', mails: tdMails_(id) };
  if (!S.teamsForm || !S.teamsSheet) return out;
  var t = tdSheet_(S.teamsSheet), v = t.ans.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); }), log = tdLog_(id);
  var ti = h.findIndex(function (x) { return /^team name/i.test(x); }), done = {}, mails = {};
  var sentOf = function (kinds, k) { var o = {}; kinds.forEach(function (q) { var l = log[q + '|' + k]; if (l) o[q] = { on: l.on, times: l.times }; }); return o; };
  v.slice(1).forEach(function (r) {
    var k = normName_(r[ti]); if (!k) return; done[k] = true; mails[k] = {};     // the latest answer is the last row
    h.forEach(function (x, i) { var m = x.match(/^(1st|2nd|3rd)\b.*e-?mail/i); if (m) mails[k][m[1].toLowerCase()] = String(r[i] || '').trim(); });
  });
  out.answered = Object.keys(done).length;
  var c = config_(id), rows = [];
  if (c.filSheet) { try { rows = readTab_(c.filSheet, c.filTab || 'After filtration'); } catch (e) { rows = readTab_(c.filSheet, 'After filtration'); } }
  var heads = rows.length ? Object.keys(rows[0]) : [], cc = Object.assign({}, c); if (rows.length) autoCols_(heads, cc);
  // The form of 2027 is only for the teams of 2027: while After filtration still holds an older season, nobody is waiting.
  var fy = +((openSheet_(S.teamsSheet).getName().match(/20\d\d/) || [])[0] || 0), sy = 0;
  if (cc.date) rows.forEach(function (r) { var d = r[cc.date] instanceof Date ? r[cc.date] : parseDate_(r[cc.date]); if (d) sy = Math.max(sy, d.getFullYear() + (d.getMonth() >= 9 ? 1 : 0)); });
  if (fy && sy < fy) { out.notYet = fy; rows = []; }
  var mailCols = heads.filter(function (x) { return /^member\s*\d.*e-?mail/i.test(x); }), seen = {};
  rows.forEach(function (r) {
    var team = String(r[cc.team] || '').trim(), k = normName_(team); if (!k || seen[k]) return; seen[k] = true;
    var to = []; mailCols.forEach(function (x) { var e = String(r[x] || '').trim(); if (!emailProblem_(e) && to.map(normEmail_).indexOf(normEmail_(e)) < 0) to.push(e); });
    var bad = tdBad_(r, heads);
    // Somebody's address is wrong: the ones the team wrote later in the teams data form are used too.
    if ((bad.length || !to.length) && done[k]) ['1st', '2nd', '3rd'].forEach(function (w) { var e = (mails[k] || {})[w]; if (e && !emailProblem_(e) && to.map(normEmail_).indexOf(normEmail_(e)) < 0) to.push(e); });
    out.teams.push({ key: k, team: team, country: cc.country ? String(r[cc.country] || '').trim() : '', to: to, bad: bad, sent: sentOf(TD_MAILS, k) });
    if (done[k]) return;
    if (!to.length) { out.noMail.push(team); return; }
    var l = log['form|' + k]; out.waiting.push({ key: k, team: team, to: to[0], cc: to.slice(1), sent: l ? l.on : '', times: l ? l.times : 0 });
  });
  var p = t.ck.getDataRange().getValues(), at = p.findIndex(function (r) { return String(r[0]).trim() === 'Team' && r.indexOf('Status') > 0; });
  if (at < 0) throw new Error('The “Passport check” tab lost its heading row.');
  var ph = p[at].map(String), col = function (n) { return ph.indexOf(n); };
  p.slice(at + 1).forEach(function (r) {
    var st = r[col('Status')]; if (st === 'Ready') out.ready++; if (st !== 'Fix') return;
    var team = String(r[0]).trim(), k = normName_(team), who = String(r[col('Member')]), key = k + '|' + who, l = log['fix|' + key], m = mails[k] || {}, own = m[who.toLowerCase()] || '', other = m[who === '1st' ? '2nd' : '1st'] || '';
    var ok = !emailProblem_(own), ok2 = !emailProblem_(other);
    out.fix.push({ key: key, team: team, who: who, name: String(r[col('Name')]).trim(), what: String(r[col('What to fix')]).split('\n').filter(String), to: ok ? own : ok2 ? other : '', cc: ok && ok2 && normEmail_(own) !== normEmail_(other) ? [other] : [], sent: l ? l.on : '', times: l ? l.times : 0 });
  });
  return out;
}
// Feedback form (tab “Feedback”): only the answers people choose (1 to 5, or yes / no / maybe) are counted. What they write, and who wrote it, never
// leaves the sheet. Two links in Settings: this edition's answers and the last edition's, newest first. The year is in the sheet's name.
function feedback_(id) {
  var S = getSettings_(id), out = { ok: true, seasons: [], linked: !!(S.teamsSurveySheet || S.teamsSurveyLast) }, seen = {};
  [S.teamsSurveySheet, S.teamsSurveyLast].forEach(function (url) {
    if (!sheetId_(url) || seen[sheetId_(url)]) return; seen[sheetId_(url)] = true;
    var ss = openSheet_(url), y = ss.getName().match(/\b20(\d\d)\b|\b(\d\d)\b/), v = ss.getSheets()[0].getDataRange().getValues(), h = (v.shift() || []).map(function (x) { return String(x).trim(); });
    v = v.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
    var qs = []; h.forEach(function (q, i) {
      if (!i || !q) return;
      var a = v.map(function (r) { return String(r[i] == null ? '' : r[i]).trim(); }).filter(String); if (!a.length) return;
      if (a.every(function (x) { return /^[1-5]$/.test(x); })) { var c = [0, 0, 0, 0, 0]; a.forEach(function (x) { c[+x - 1]++; }); qs.push({ q: q, scale: c }); }
      else if (a.every(function (x) { return /^(yes|no|maybe)$/i.test(x); })) { var o = { yes: 0, maybe: 0, no: 0 }; a.forEach(function (x) { o[x.toLowerCase()]++; }); qs.push({ q: q, choice: o }); }
    });
    if (qs.length) out.seasons.push({ year: y ? 2000 + +(y[1] || y[2]) : 0, answers: v.length, questions: qs });
  });
  out.seasons.sort(function (a, b) { return b.year - a.year; });
  return out;
}
// Members of one team we cannot be sure to reach by email: name, what is written, why, and the mobile to call.
function tdBad_(r, heads) {
  var out = [];
  for (var i = 1; i <= 12; i++) {
    var pick = function (re) { var h = heads.filter(function (x) { return new RegExp('^member\\s*' + i + '\\b.*' + re, 'i').test(x); })[0]; return h ? String(r[h] == null ? '' : r[h]).trim().replace(/^'/, '') : ''; };
    var name = pick('name'), mail = pick('e-?mail'), tel = pick('(phone|mobile)'); if (!name && !mail && !tel) continue;
    var why = emailProblem_(mail); if (!why && (/@(gmial|gmai|gamil|gmil|gnail|gmaill|hotnail|hotmial|hotmai|yaho|yahooo|outlok|iclould)\./i.test(mail) || /\.(con|cmo|vom|comm|ocm|coom)$/i.test(mail))) why = 'Email looks misspelt';
    if (why) out.push({ name: name || 'Member ' + i, email: mail, why: why, phone: tel });
  }
  return out;
}
var TD_TRAVEL = 'Teams & Flights';
function teamsTravel_(user, id) {
  var S = getSettings_(id); if (!S.teamsTravel || !S.teamsSheet) throw new Error('Add the flights & rooms sheet link in Settings first.');
  var sh = openSheet_(S.teamsTravel).getSheetByName(TD_TRAVEL); if (!sh) throw new Error('The flights & rooms sheet lost its “' + TD_TRAVEL + '” tab.');
  var g = sh.getDataRange().getValues(), at = g.findIndex(function (r) { return String(r[0]).trim() === 'Team' && String(r[3]).indexOf('Name') === 0; }); if (at < 0) throw new Error('The “' + TD_TRAVEL + '” tab lost its heading row.');
  var v = tdSheet_(S.teamsSheet).ans.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); }), col = function (re) { return h.findIndex(function (x) { return re.test(x); }); };
  var ti = col(/^team name/i), ci = col(/^country/i), li = col(/^team logo/i), last = {}, order = [], log = tdLog_(id), data = dataTab_(TD_TAB, TD_HEAD), now = idfixDay_(new Date()), added = 0, fixed = 0;
  v.slice(1).forEach(function (r) { var k = normName_(r[ti]); if (!k) return; if (!last[k]) order.push(k); last[k] = r; });
  var next = at + 1; g.forEach(function (r, i) { if (i > at && (String(r[0]).trim() || String(r[3]).trim())) next = i + 1; });
  order.forEach(function (k) {
    var r = last[k];
    ['1st', '2nd'].forEach(function (w) {
      var pi = col(new RegExp('^' + w + ' .*as written in the passport', 'i')), ni = col(new RegExp('^' + w + ' team member name', 'i')), name = String((pi >= 0 && r[pi]) || r[ni] || '').trim().replace(/^[=+\-@]+/, ''); if (!name) return;
      var l = log['travel|' + k + '|' + w], team = String(r[ti]).trim().replace(/^[=+\-@]+/, '');
      if (l) {
        var old = String(data.getRange(l.at, 4).getValue()), i = g.findIndex(function (x, n) { return n > at && normName_(x[0]) === k && String(x[3]).trim() === old; });
        if (old !== name && i >= 0) { sh.getRange(i + 1, 4).setValue(name); data.getRange(l.at, 4).setValue(name); fixed++; }
        return;
      }
      if (g.some(function (x, n) { return n > at && normName_(x[0]) === k && normName_(x[3]) === normName_(name); })) return;   // typed by hand already
      next++; sh.getRange(next, 1, 1, 4).setValues([[team, String(r[ci] || '').trim(), '', name]]); tdLogo_(sh.getRange(next, 3), r[li]);
      data.appendRow([id, 'travel', k + '|' + w, name, now, user.email, 1]); added++;
    });
  });
  return { ok: true, added: added, fixed: fixed, teams: order.length, url: S.teamsTravel };
}
// The logo itself when Google may read the file (the “Team Logo” folder is open), otherwise a link to it.
function tdLogo_(cell, link) {
  var m = String(link || '').match(/[-\w]{25,}/); if (!m) return;
  try { cell.setValue(SpreadsheetApp.newCellImage().setSourceUrl('https://lh3.googleusercontent.com/d/' + m[0] + '=w200').setAltTextTitle('Logo').build()); }
  catch (e) { cell.setValue('https://drive.google.com/file/d/' + m[0] + '/view'); }
}
function teamsDataSent_(user, id, kind, list) {
  var sh = dataTab_(TD_TAB, TD_HEAD), log = tdLog_(id), now = idfixDay_(new Date()), safe = function (v) { return /^[=+\-@]/.test(v) ? "'" + v : v; };
  (list || []).slice(0, 300).forEach(function (x) {
    var k = String(x.key || ''), l = log[kind + '|' + k]; if (!k) return;
    if (l) sh.getRange(l.at, 1, 1, 7).setValues([[id, kind, k, safe(String(x.team || '')), now, user.email, l.times + 1]]);
    else sh.appendRow([id, kind, k, safe(String(x.team || '')), now, user.email, 1]);
  });
  return { ok: true };
}
var doPostMainTeams_ = doPost;
doPost = function (e) {
  var req = {}; try { req = JSON.parse(e.postData.contents || '{}'); } catch (x) {}
  if (['teamsData', 'teamsDataSent', 'teamsTravel', 'teamsMailSave', 'feedback'].indexOf(req.action) < 0) return doPostMainTeams_(e);
  var out;
  try {
    if (req.action === 'feedback') { var who = verify_(req.idToken); roles_(who, req.viewAs); canSee_(who, req.id); } // everybody who sees the project
    var user = req.action === 'feedback' ? who : idfixTeam_(req); if (TD_PROJECTS.indexOf(req.id) < 0) throw new Error('This project has no teams data form.');
    if (req.action === 'feedback') out = feedback_(req.id);
    else if (req.action === 'teamsData') out = teamsData_(req.id);
    else if (req.action === 'teamsTravel') out = withLock_(function () { return teamsTravel_(user, req.id); });
    else if (req.action === 'teamsMailSave') out = teamsMailSave_(user, req.id, req.kind, req.subject, req.text);
    else { if (['form', 'fix'].concat(TD_MAILS).indexOf(req.kind) < 0) throw new Error('Nothing to save.'); out = withLock_(function () { return teamsDataSent_(user, req.id, req.kind, req.list); }); }
  } catch (err) { out = { ok: false, error: String(err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
};
