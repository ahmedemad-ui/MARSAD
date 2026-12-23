// Teams data form (Arab FinTech Challenge): idea, logo, passports and visa photos of the teams that passed.
// Its own file, loaded LAST (after Filter.gs). Two links in Settings: the form (teamsForm) and its answers sheet (teamsSheet).
//   who still has to answer  = teams in After filtration whose name is not in the answers
//   which passport is wrong  = read from the "Passport check" tab of the answers sheet (the rules live there, once)
// The app sends the emails from the coordinator's own Gmail; here we only remember who got one ("MARSAD — Data" → tab "Teams data").
// Passport numbers, scans and photos never leave the answers sheet. Nothing is deleted. Never touches verify_() or CLIENT_ID.
var TD_TAB = 'Teams data', TD_HEAD = ['Project', 'Kind', 'Key', 'Team', 'Sent on', 'Sent by', 'Times'];
var TD_PROJECTS = ['fintech'];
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
  var S = getSettings_(id), out = { ok: true, form: S.teamsForm || '', sheet: S.teamsSheet || '', waiting: [], answered: 0, ready: 0, fix: [], noMail: [] };
  if (!S.teamsForm || !S.teamsSheet) return out;
  var t = tdSheet_(S.teamsSheet), v = t.ans.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); }), log = tdLog_(id);
  var ti = h.findIndex(function (x) { return /^team name/i.test(x); }), done = {}, mails = {};
  v.slice(1).forEach(function (r) {
    var k = normName_(r[ti]); if (!k) return; done[k] = true; mails[k] = {};      // the latest answer is the last row
    h.forEach(function (x, i) { var m = x.match(/^(1st|2nd|3rd)\b.*e-?mail/i); if (m) mails[k][m[1].toLowerCase()] = String(r[i] || '').trim(); });
  });
  out.answered = Object.keys(done).length;
  var c = config_(id), rows = [];
  if (c.filSheet) { try { rows = readTab_(c.filSheet, c.filTab || 'After filtration'); } catch (e) { rows = readTab_(c.filSheet, 'After filtration'); } }
  var heads = rows.length ? Object.keys(rows[0]) : [], cc = Object.assign({}, c); if (rows.length) autoCols_(heads, cc);
  var mailCols = heads.filter(function (x) { return /^member\s*\d.*e-?mail/i.test(x); }), seen = {};
  rows.forEach(function (r) {
    var team = String(r[cc.team] || '').trim(), k = normName_(team); if (!k || done[k] || seen[k]) return; seen[k] = true;
    var to = []; mailCols.forEach(function (x) { var e = String(r[x] || '').trim(); if (!emailProblem_(e) && to.map(normEmail_).indexOf(normEmail_(e)) < 0) to.push(e); });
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
  if (['teamsData', 'teamsDataSent'].indexOf(req.action) < 0) return doPostMainTeams_(e);
  var out;
  try {
    var user = idfixTeam_(req); if (TD_PROJECTS.indexOf(req.id) < 0) throw new Error('This project has no teams data form.');
    if (req.action === 'teamsData') out = teamsData_(req.id);
    else { if (['form', 'fix'].indexOf(req.kind) < 0) throw new Error('Nothing to save.'); out = withLock_(function () { return teamsDataSent_(user, req.id, req.kind, req.list); }); }
  } catch (err) { out = { ok: false, error: String(err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
};
