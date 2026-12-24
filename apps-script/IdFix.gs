// National ID correction by private link. Its own file, loaded after Code.gs (same way as Session.gs and Orgs.gs):
// it wraps doPost, project_ and createFiltrationSheet_ and never touches verify_() or CLIENT_ID.
//   coordinator presses "Send email" → idfixPrepare gives every person a private link → the app sends from the coordinator's Gmail
//   → idfixSent marks them "Waiting" → the person opens the link (apps-script/idfix-page, a separate project with no permissions)
//   → idfixGet / idfixSubmit check the number, write it in the filtration sheet (green row) and in the "National ID review" tab.
// Nothing here ever deletes a team or a row. The page address is IDFIX_PAGE (a Script Property IDFIX_URL replaces it, for tests).
var IDFIX_TAB = 'IdFix', IDFIX_REVIEW = 'National ID review';
var IDFIX_HEAD = ['Project', 'Key', 'Token', 'Team', 'Track', 'Who', 'Name', 'Status', 'Sent on', 'Sent by', 'Times sent', 'Fixed on', 'Fixed by', 'New National ID', 'Note', 'In sheet'];
var IDFIX_GREEN = '#BBF7D0';
// a/~/ in the address: without it Google can move the link to another signed-in account and fail with "unable to open the file".
var IDFIX_PAGE = 'https://script.google.com/a/~/macros/s/AKfycbzNsJItOm-jE3vRQi9M4lK5VklbtMgnkguVoriZnc-I4Rd4VCAcSPgXLdq17RFAUrJd/exec';

// ---------- pure helpers (covered by tests/idfix.test.mjs) ----------
function idfixClean_(v) { return toLatinDigits_(v).replace(/[\s\-.]/g, ''); }
function idfixCheck_(a, b) {
  var x = idfixClean_(a), y = idfixClean_(b);
  if (!x) return 'empty';
  if (/\D/.test(x)) return 'letters';
  if (x.length !== 14) return 'length';
  if (x !== y) return 'different';
  var p = nidProblem_(x);
  if (!p) return '';
  return /birth date/.test(p) ? 'date' : /governorate/.test(p) ? 'gov' : 'notreal';
}
function idfixKey_(x) { return [x.level || '', normName_(x.team), normEmail_(x.supervisorEmail), x.who].join('|'); }
function idfixCols_(heads) {
  var find = function (re) { for (var i = 0; i < heads.length; i++) if (re.test(heads[i])) return i; return -1; };
  return { supEmail: find(/^supervisor.*e-?mail/i), supNid: find(/^supervisor.*national/i),
    member: function (n) { return find(new RegExp('^member\\s*' + n + '\\b.*national', 'i')); } };
}
function idfixNidCol_(cols, who) { var m = String(who).match(/^Member\s*(\d+)/i); return m ? cols.member(m[1]) : cols.supNid; }
// The team's rows in one tab: same team name, and same supervisor email whenever both sides have one.
function idfixRows_(values, teamCol, rec) {
  var heads = values[0].map(function (h) { return String(h || '').split('|')[0].trim(); }), cols = idfixCols_(heads), ti = heads.indexOf(teamCol), out = [];
  var k = String(rec.key).split('|'), nid = idfixNidCol_(cols, rec.who);
  if (ti < 0 || nid < 0) return out;
  for (var i = 1; i < values.length; i++) {
    if (normName_(values[i][ti]) !== k[1]) continue;
    var e = cols.supEmail >= 0 ? normEmail_(values[i][cols.supEmail]) : '';
    if (e && k[2] && e !== k[2]) continue;
    // matched by team name only (no supervisor email to compare): never write over a number that is already right,
    // it belongs to someone else (another team with a similar name, or members in another order)
    if (!(e && k[2]) && !nidProblem_(values[i][nid])) continue;
    out.push({ row: i + 1, col: nid + 1 });
  }
  return out;
}
// The same number on another person: in the same team it is refused, in another team it is accepted and noted.
function idfixSameId_(people, rec, id) {
  var other = '';
  for (var i = 0; i < people.length; i++) {
    var p = people[i];
    if (idfixClean_(p.nid) !== id || p.key === rec.key) continue;
    if (p.key.split('|').slice(0, 3).join('|') === rec.key.split('|').slice(0, 3).join('|')) return { same: true, other: '' };
    if (!other) other = p.team;
  }
  return { same: false, other: other };
}
// Splits the people with problems: those still wrong, and those who fixed their ID by link.
function idfixOverlay_(issues, log) {
  var open = [], fixed = [];
  issues.forEach(function (x) {
    if (x.kinds.indexOf('id') < 0 || x.supervisorEmail === undefined) { open.push(x); return; } // undefined: a copy cached before this version
    var r = log[idfixKey_(x)] || {};
    x.fixKey = idfixKey_(x);
    x.fix = { status: r.status || 'none', on: r.status === 'fixed' ? r.fixedOn : (r.sentOn || '') };
    if (r.status !== 'fixed') { open.push(x); return; }
    fixed.push(x);
    var keep = x.kinds.map(function (k, i) { return k === 'id' ? -1 : i; }).filter(function (i) { return i >= 0; });
    if (keep.length) open.push(Object.assign({}, x, { kinds: keep.map(function (i) { return x.kinds[i]; }), problems: keep.map(function (i) { return x.problems[i]; }), fix: null }));
  });
  return { open: open, fixed: fixed };
}

// ---------- the log ("MARSAD — Data" → tab "IdFix") ----------
function idfixDay_(v) { return v instanceof Date ? Utilities.formatDate(v, 'Africa/Cairo', 'yyyy-MM-dd HH:mm') : String(v || ''); }
function idfixRead_(filter) {
  var v = dataTab_(IDFIX_TAB, IDFIX_HEAD).getDataRange().getValues(), out = [];
  for (var i = 1; i < v.length; i++) {
    var r = v[i], o = { at: i + 1, project: String(r[0]), key: String(r[1]), token: String(r[2]), team: String(r[3]), level: String(r[4]), who: String(r[5]), name: String(r[6]), status: String(r[7]),
      sentOn: idfixDay_(r[8]), sentBy: String(r[9]), times: Number(r[10]) || 0, fixedOn: idfixDay_(r[11]), fixedBy: String(r[12]), nid: String(r[13]), note: String(r[14]), inSheet: r[15] === true || r[15] === 'TRUE' };
    if (!filter || filter(o)) out.push(o);
  }
  return out;
}
function idfixWrite_(o) {
  var row = [o.project, o.key, o.token, o.team, o.level, o.who, o.name, o.status, o.sentOn, o.sentBy, o.times, o.fixedOn, o.fixedBy, o.nid, o.note, !!o.inSheet].map(function (v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; });
  var sh = dataTab_(IDFIX_TAB, IDFIX_HEAD);
  if (o.at) sh.getRange(o.at, 1, 1, row.length).setValues([row]);
  else { sh.appendRow(row); o.at = sh.getLastRow(); }
}
function idfixLog_(id) {
  var hit = cacheGet_('idfix:' + id);
  if (hit) return hit;
  var m = {};
  idfixRead_(function (o) { return o.project === id; }).forEach(function (o) { m[o.key] = { status: o.status, sentOn: o.sentOn, fixedOn: o.fixedOn }; });
  cachePut_('idfix:' + id, m, 1800);
  return m;
}

// ---------- the filtration sheet ----------
function idfixBooks_(id) {
  var c = config_(id), seen = {}, out = [];
  [c.filSheet, c.filSheetGp].forEach(function (u) { var k = sheetId_(u); if (k && !seen[k]) { seen[k] = true; try { out.push(openSheet_(u)); } catch (e) {} } });
  return out;
}
function idfixTeamCol_(heads, id) { var c = config_(id); autoCols_(heads, c); return c.team; }
// Writes one corrected number. Returns true when the team's row was found and changed.
function idfixApply_(id, rec) {
  var done = false;
  idfixBooks_(id).forEach(function (ss) {
    ss.getSheets().forEach(function (sh) {
      var name = sh.getName();
      if (name === 'Summary' || name === FIL_META || name === IDFIX_REVIEW || /^Duplicates/.test(name)) return;
      if (rec.level && /(GP|STEM|Startups)$/.test(name) && !new RegExp(rec.level + '$').test(name) && !/^Not 2027 GP/.test(name)) return;
      if (sh.getLastRow() < 2) return;
      var v = sh.getDataRange().getValues(), heads = v[0].map(function (h) { return String(h || '').split('|')[0].trim(); });
      idfixRows_(v, idfixTeamCol_(heads.filter(String), id), rec).forEach(function (p) {
        sh.getRange(p.row, p.col).setNumberFormat('@').setValue(rec.nid)
          .setNote('National ID corrected on ' + rec.fixedOn + ' by the ' + rec.fixedBy + (rec.note ? '\n' + rec.note : ''));
        sh.getRange(p.row, 1, 1, sh.getLastColumn()).setBackground(IDFIX_GREEN);
        done = true;
      });
    });
  });
  return done;
}
function idfixApplyAll_(id, everyone) {
  idfixRead_(function (o) { return o.project === id && o.status === 'fixed' && (everyone || !o.inSheet); }).forEach(function (o) {
    if (idfixApply_(id, o)) { o.inSheet = true; idfixWrite_(o); }
  });
}
// The "National ID review" tab: everybody with a wrong ID and where they stand. MARSAD's own tab, written again each time.
function idfixReview_(id, project) {
  var books = idfixBooks_(id); if (!books.length) return false;
  var log = {}; idfixRead_(function (o) { return o.project === id; }).forEach(function (o) { log[o.key] = o; });
  var p = project || project_(id), rows = [], seen = {};
  var push = function (key, team, level, who, name, problem, r) {
    if (seen[key]) return; seen[key] = true;
    var s = r.status === 'fixed' ? 'Fixed · اتصلح' : r.status === 'sent' ? 'Waiting · لسه مردش' : 'Not sent · متبعتلوش';
    rows.push({ s: r.status || 'none', v: [team, level, who, name, problem, s, r.status === 'fixed' ? r.nid : '', r.fixedOn || '', r.fixedBy || '', r.sentOn || '', r.times || '', r.status === 'fixed' && !r.inSheet ? ((r.note ? r.note + ' · ' : '') + 'Team row not found in this sheet') : (r.note || '')] });
  };
  ((p.lists || {}).issues || []).concat((p.lists || {}).idFixed || []).forEach(function (x) {
    if (!x.fixKey) return;
    push(x.fixKey, x.team, x.level || '', x.who, x.name, x.problems.filter(function (_, i) { return x.kinds[i] === 'id'; }).join(' · '), log[x.fixKey] || {});
  });
  Object.keys(log).forEach(function (k) { var o = log[k]; if (o.status) push(k, o.team, o.level, o.who, o.name, '', o); });
  var rank = { none: 0, sent: 1, fixed: 2 };
  rows.sort(function (a, b) { return rank[a.s] - rank[b.s]; });
  var head = ['Team', 'Track', 'Who', 'Name', 'What was wrong', 'Status', 'New National ID', 'Fixed on', 'Fixed by', 'Email sent on', 'Times sent', 'Note'];
  books.forEach(function (ss) {
    var sh = ss.getSheetByName(IDFIX_REVIEW) || ss.insertSheet(IDFIX_REVIEW, ss.getSheets().length);
    sh.clear();
    var all = [head].concat(rows.map(function (r) { return r.v.map(function (v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }); }));
    sh.getRange(1, 1, all.length, head.length).setNumberFormat('@').setValues(all).setVerticalAlignment('middle');
    sh.getRange(1, 1, 1, head.length).setFontWeight('bold').setBackground('#1E1B4B').setFontColor('#FFFFFF');
    if (rows.length) sh.getRange(2, 1, rows.length, head.length).setBackgrounds(rows.map(function (r) { var bg = r.s === 'fixed' ? IDFIX_GREEN : r.s === 'sent' ? '#FEF3C7' : '#FFFFFF'; return head.map(function () { return bg; }); }));
    sh.setFrozenRows(1); sh.setTabColor('#8E74FF');
    [180, 70, 110, 210, 260, 170, 150, 140, 110, 140, 90, 260].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  });
  return true;
}

// ---------- the app's actions (signed-in team only) ----------
function idfixTeam_(req) {
  var user = verify_(req.idToken); roles_(user, req.viewAs); canSee_(user, req.id);
  if (user.viewer) throw new Error('Team only.');
  return user;
}
function idfixPrepare_(id, keys) {
  var base = PropertiesService.getScriptProperties().getProperty('IDFIX_URL') || IDFIX_PAGE;
  var want = {}; (keys || []).forEach(function (k) { want[k] = true; });
  var log = {}; idfixRead_(function (o) { return o.project === id; }).forEach(function (o) { log[o.key] = o; });
  var out = [], used = {};
  ((project_(id).lists || {}).issues || []).forEach(function (x) {
    if (!x.fixKey || !want[x.fixKey] || used[x.fixKey]) return;
    used[x.fixKey] = true;
    var own = emailProblem_(x.email) ? '' : x.email.trim(), sup = emailProblem_(x.supervisorEmail) ? '' : x.supervisorEmail.trim();
    var to = own || sup; if (!to) return;
    var o = log[x.fixKey];
    if (!o) {
      o = { project: id, key: x.fixKey, token: (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40), team: x.team, level: x.level || '', who: x.who, name: x.name, status: '', sentOn: '', sentBy: '', times: 0, fixedOn: '', fixedBy: '', nid: '', note: '', inSheet: false };
      idfixWrite_(o);
    }
    out.push({ key: o.key, team: x.team, who: x.who, name: x.name, toSupervisor: !own && x.who !== 'Supervisor', to: to, cc: own && sup && sup.toLowerCase() !== own.toLowerCase() ? sup : '', url: base + '?k=' + o.token });
  });
  return out;
}
function idfixSent_(user, id, keys) {
  var want = {}; (keys || []).forEach(function (k) { want[k] = true; });
  idfixRead_(function (o) { return o.project === id && want[o.key] && o.status !== 'fixed'; }).forEach(function (o) {
    o.status = 'sent'; o.sentOn = idfixDay_(new Date()); o.sentBy = user.email; o.times++; idfixWrite_(o);
  });
  cacheDel_('idfix:' + id);
  idfixApplyAll_(id, false);
  return idfixReview_(id);
}

// ---------- the public page (the private link is the only key) ----------
function idfixFind_(token) {
  token = String(token || '');
  if (!/^[0-9a-f]{40}$/.test(token)) return null;
  return idfixRead_(function (o) { return o.token === token; })[0] || null;
}
function idfixState_(o) { return !o ? 'unknown' : o.status === 'fixed' ? 'fixed' : openIds_().indexOf(o.project) < 0 ? 'closed' : 'open'; }
function idfixPeople_(id) {
  var out = [];
  var c = config_(id), add = function (url, tab, level) {
    if (!url) return;
    var rows = readTab_(url, tab); if (!rows.length) return;
    var heads = Object.keys(rows[0]), cc = Object.assign({}, c); autoCols_(heads, cc);
    var cols = idfixCols_(heads);
    rows.forEach(function (r) {
      if (level) r._srcLevel = level;
      var base = { level: c.levels ? levelOf_(r, cc) : '', team: String(r[cc.team] || '').trim(), supervisorEmail: cols.supEmail >= 0 ? r[heads[cols.supEmail]] : '' };
      var put = function (who, i) { if (i >= 0 && r[heads[i]]) out.push({ key: idfixKey_(Object.assign({ who: who }, base)), team: base.team, nid: r[heads[i]] }); };
      put('Supervisor', cols.supNid);
      for (var n = 1; n <= 12; n++) put('Member ' + n, cols.member(n));
    });
  };
  add(c.sheet, c.teamsTab, c.gpSheet ? 'STEM' : ''); add(c.gpSheet, c.gpTab, 'GP'); if (c.stTab) add(c.gpSheet, c.stTab, 'Startups');
  return out;
}
function idfixGet_(req) {
  var o = idfixFind_(req.c), s = idfixState_(o);
  return s === 'open' || s === 'fixed' ? { ok: true, state: s, name: o.name, team: o.team, project: NAMES[o.project] || o.project, supervisor: o.who === 'Supervisor' } : { ok: true, state: s };
}
function idfixSubmit_(req) {
  var o = idfixFind_(req.c), s = idfixState_(o);
  if (s !== 'open') return { ok: true, state: s };
  var cache = CacheService.getScriptCache(), k = 'idfixtry:' + o.token, tries = Number(cache.get(k)) || 0;
  if (tries >= 20) return { ok: true, state: 'open', problem: 'wait' };
  cache.put(k, String(tries + 1), 3600);
  var bad = idfixCheck_(req.a, req.b);
  if (bad) return { ok: true, state: 'open', problem: bad };
  var id = idfixClean_(req.a), same = idfixSameId_(idfixPeople_(o.project), o, id);
  if (same.same) return { ok: true, state: 'open', problem: 'sameteam' };
  return withLock_(function () {
    o = idfixFind_(req.c); s = idfixState_(o);                 // pressed twice, or fixed meanwhile
    if (s !== 'open') return { ok: true, state: s };
    o.status = 'fixed'; o.nid = id; o.fixedOn = idfixDay_(new Date());
    o.fixedBy = o.who === 'Supervisor' || req.by === 'supervisor' ? 'supervisor' : 'student';
    o.note = same.other ? 'Same number is also in team "' + same.other + '"' : '';
    idfixWrite_(o); cacheDel_('idfix:' + o.project);            // saved first: nothing is lost if the sheet is busy
    try { if (idfixApply_(o.project, o)) { o.inSheet = true; idfixWrite_(o); } idfixReview_(o.project); } catch (e) {}
    return { ok: true, state: 'done' };
  });
}

// ---------- wrappers ----------
var projectMainIdfix_ = project_;
project_ = function (id, rebuild) {
  var out = projectMainIdfix_(id, rebuild);
  if (out && out.dataIssues && out.lists && out.lists.issues && out.lists.issues.length) {
    try { var s = idfixOverlay_(out.lists.issues, idfixLog_(id)); out.lists.issues = s.open; out.lists.idFixed = s.fixed; out.dataIssues = issueCounts_(s.open); } catch (e) {}
  }
  return out;
};
// New rows from the registration form still carry the old number: put the corrected one back in.
var createFiltrationMainIdfix_ = createFiltrationSheet_;
createFiltrationSheet_ = function (user, id, req) {
  var out = createFiltrationMainIdfix_(user, id, req);
  if (out && out.ok && !out.exists && !out.skipped && (!out.auto || out.added)) {
    try { idfixApplyAll_(id, !out.auto); if (!out.auto && idfixRead_(function (o) { return o.project === id; }).length) idfixReview_(id); } catch (e) {}
  }
  return out;
};
var doPostMainIdfix_ = doPost;
doPost = function (e) {
  var req = {};
  try { req = JSON.parse(e.postData.contents || '{}'); } catch (x) {}
  if (['idfixGet', 'idfixSubmit', 'idfixPrepare', 'idfixSent'].indexOf(req.action) < 0) return doPostMainIdfix_(e);
  var out;
  try {
    if (req.action === 'idfixGet') out = idfixGet_(req);
    else if (req.action === 'idfixSubmit') out = idfixSubmit_(req);
    else {
      var user = idfixTeam_(req);
      if (req.action === 'idfixPrepare') out = { ok: true, people: withLock_(function () { return idfixPrepare_(req.id, req.keys); }) };
      else out = { ok: true, review: withLock_(function () { return idfixSent_(user, req.id, req.keys); }) };
    }
  } catch (err) { out = { ok: false, error: String(err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
};
