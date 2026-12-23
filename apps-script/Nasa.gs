// NASA Space Apps: MARSAD brings the registrations of every city by itself (NASA's team agreed, Ahmed Dec 23).
// Loaded after Rules.gs, before Session.gs. The usernames and passwords stay in Ahmed's own Google Sheet (City · Username · Password):
// they are read when needed, sent only to NASA's site, and never saved, logged or shown here. Its link is in Settings → NASA.
// Kept per person: city, team, 18 or older, project submitted, status, in person / virtual, country, date.
// Never kept: names, emails, anything about parents. Never touches verify_() or CLIENT_ID.
var NASA_API = 'https://api.spaceappschallenge.org/graphql', NASA_HOURS = 6;
var NASA_HEADS = ['Year', 'City', 'Team Name', 'Age', 'Project Submitted', 'Status', 'Type', 'Country', 'Date'];
var NASA_NONE = /^(n\s*\/?\s*a|none|null|-+)?$/i;
var NASA_LOCATIONS = 'query Locations($first: Int!, $q: String) { locations(first: $first, q: $q) { edges { node { id title country eventName } } } }';
var NASA_LOGIN = 'mutation loginUser($input: LoginUserInput!) { loginUser(input: $input) { id } }';
var NASA_PEOPLE = 'query LocalEventRegistrations($first: Int!, $after: String, $filtering: [Filter!]) { localEventRegistrations(first: $first, after: $after, filtering: $filtering) { totalCount pageInfo { endCursor hasNextPage } edges { node { createdAt level participation userDetails { country } parentalEmail teamName projectSubmitted } } } }';

function nasaAsk_(op, query, vars, cookie) {
  var res = UrlFetchApp.fetch(NASA_API, { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: cookie ? { Cookie: cookie } : {},
    payload: JSON.stringify({ operationName: op, query: query, variables: vars }) });
  var o = null; try { o = JSON.parse(res.getContentText()); } catch (e) {}
  if (!o) throw new Error('NASA\'s site did not answer (' + res.getResponseCode() + ').');
  if (o.errors && o.errors.length || !o.data) throw new Error(op === 'loginUser' ? 'NASA refused the sign-in. Check the username and password in the accounts sheet.' : 'NASA\'s site refused the request' + (o.errors && o.errors[0] ? ': ' + String(o.errors[0].message).slice(0, 80) : '') + '.');
  return { data: o.data, res: res };
}
function nasaCookie_(res) {
  var h = res.getAllHeaders(), k = Object.keys(h).filter(function (x) { return /^set-cookie$/i.test(x); })[0];
  return [].concat(k ? h[k] : []).map(function (x) { return String(x).split(';')[0]; }).join('; ');
}
// The accounts sheet: any tab with a "Username" and a "Password" column; the city is in the first column.
function nasaAccounts_(url) {
  var out = [];
  openSheet_(url).getSheets().some(function (sh) {
    var v = sh.getDataRange().getValues(), at = function (r, re) { for (var j = 0; j < r.length; j++) if (re.test(String(r[j]).trim())) return j; return -1; };
    for (var i = 0; i < Math.min(v.length, 5); i++) {
      var u = at(v[i], /^user\s*name$/i), p = at(v[i], /^password$/i); if (u < 0 || p < 0) continue;
      v.slice(i + 1).forEach(function (r) { if (String(r[0]).trim() && String(r[u]).trim() && String(r[p])) out.push({ city: cityOf_(r[0]), u: String(r[u]).trim(), p: String(r[p]) }); });
      return true;
    }
    return false;
  });
  if (!out.length) throw new Error('The accounts sheet needs the columns City, Username and Password.');
  return out;
}
// The pages of this city, the newest season first. A new season is found by itself.
function nasaPlaces_(city) {
  return nasaAsk_('Locations', NASA_LOCATIONS, { first: 50, q: city }).data.locations.edges.map(function (e) { return e.node; })
    .filter(function (n) { return cityOf_(n.title) === city && /^(united arab emirates|oman)$/i.test(n.country || ''); })
    .map(function (n) { return { id: n.id, year: parseInt((String(n.eventName).match(/20\d\d/) || [0])[0], 10) }; })
    .filter(function (n) { return n.year; }).sort(function (a, b) { return b.year - a.year; });
}
function nasaRow_(n, year, city) {
  var none = function (x) { return NASA_NONE.test(String(x == null ? '' : x).trim()); }, sub = String(n.projectSubmitted), d = new Date(n.createdAt);
  return [year, city, none(n.teamName) ? 'N/A' : String(n.teamName).trim(), none(n.parentalEmail) ? '18 or older' : 'Under 18', sub === 'true' ? 'Yes' : sub === 'false' ? 'No' : 'N/A',
    n.level || '', n.participation || '', (n.userDetails || {}).country || '', isNaN(d.getTime()) ? '' : Utilities.formatDate(d, 'Africa/Cairo', 'dd/MM/yyyy HH:mm:ss')];
}
function nasaCity_(a, query, toRow) {
  var places = nasaPlaces_(a.city); if (!places.length) throw new Error('This city has no page on NASA\'s site.');
  var cookie = nasaCookie_(nasaAsk_('loginUser', NASA_LOGIN, { input: { usernameOrEmail: a.u, password: a.p } }).res);
  if (!cookie) throw new Error('NASA did not open a session.');
  for (var i = 0; i < Math.min(places.length, 2); i++) { // before a new season's first registration, the last season stays
    var rows = [], after = '', page, total = 0;
    do {
      page = nasaAsk_('LocalEventRegistrations', query || NASA_PEOPLE, { first: 500, after: after, filtering: [{ field: 'location', value: places[i].id, compare: 'eq' }, { field: 'user', value: 'all', compare: 'eq' }] }, cookie).data.localEventRegistrations;
      total = page.totalCount; page.edges.forEach(function (e) { rows.push((toRow || nasaRow_)(e.node, places[i].year, a.city)); });
      after = page.pageInfo.endCursor || '';
    } while (page.pageInfo.hasNextPage && after && page.edges.length && rows.length < 20000);
    if (total != null && rows.length < total) throw new Error('NASA sent ' + rows.length + ' of ' + total + ' people. The old numbers stay.');
    if (rows.length) return { year: places[i].year, rows: rows };
  }
  throw new Error('No registrations yet.');
}
function nasaSheet_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('NASA_SHEET');
  if (id) try { return SpreadsheetApp.openById(id); } catch (e) {}
  var ss = SpreadsheetApp.create('MARSAD: NASA Space Apps registrations');
  return ss;
}
// A city's new list replaces only that city's rows of the same season.
function nasaWrite_(city, got) {
  var ss = nasaSheet_(), sh = ss.getSheetByName('Data base') || ss.insertSheet('Data base'), v = sh.getLastRow() ? sh.getDataRange().getValues().slice(1) : [];
  var rows = v.filter(function (r) { return String(r[0]) && !(Number(r[0]) === got.year && r[1] === city); }).map(function (r) {
    r = r.slice(0, NASA_HEADS.length); if (r[8] instanceof Date) r[8] = Utilities.formatDate(r[8], 'Africa/Cairo', 'dd/MM/yyyy HH:mm:ss'); return r;
  }).concat(got.rows);
  var all = [NASA_HEADS].concat(rows).map(function (r) { return r.map(function (x) { return typeof x === 'string' && x ? "'" + x : x; }); }); // text stays text (dates, team names like =1+1)
  sh.getRange(1, 1, all.length, NASA_HEADS.length).setValues(all);
  var extra = sh.getLastRow() - all.length; if (extra > 0) sh.getRange(all.length + 1, 1, extra, NASA_HEADS.length).clearContent();
  PropertiesService.getScriptProperties().setProperty('NASA_SHEET', ss.getId());
  return ss;
}
function nasaStatus_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('NASA_STATUS') || '{}'); } catch (e) { return {}; } }
function nasaPull_() {
  var url = getSettings_('nasa').nasaAccounts; if (!url) throw new Error('Paste the link of the accounts sheet first.');
  var list = nasaAccounts_(url), lock = LockService.getScriptLock(), st = nasaStatus_(), ss = null, now = new Date().toISOString();
  list.forEach(function (a) {
    var was = st[a.city] || {};
    try {
      var got = nasaCity_(a); lock.waitLock(20000);
      try { ss = nasaWrite_(a.city, got); } finally { lock.releaseLock(); }
      st[a.city] = { people: got.rows.length, year: got.year, at: now, tried: now, error: '' };
    } catch (e) { st[a.city] = { people: was.people || 0, year: was.year || null, at: was.at || '', tried: now, error: String(e.message || e).slice(0, 160) }; }
  });
  var here = list.map(function (a) { return a.city; }); Object.keys(st).forEach(function (k) { if (here.indexOf(k) < 0) delete st[k]; });
  PropertiesService.getScriptProperties().setProperty('NASA_STATUS', JSON.stringify(st));
  if (ss) {
    cacheDel_('proj:nasa'); cacheDel_('summary');
  }
  return st;
}
// While the accounts sheet is set, the numbers come from the sheet MARSAD fills, whatever link is in Settings.
var configMainNasa_ = config_;
config_ = function (id) {
  var c = configMainNasa_(id); if (id !== 'nasa' || !c.nasaAccounts) return c;
  var own = PropertiesService.getScriptProperties().getProperty('NASA_SHEET');
  if (own) { c.sheet = 'https://docs.google.com/spreadsheets/d/' + own; c.teamsTab = PRESETS['nasa'].teamsTab; }
  return c;
};
// Runs by itself every few hours, on Google's side: no computer has to be open.
function nasaAuto() { if (getSettings_('nasa').nasaAccounts) nasaPull_(); return 'ok'; }
function nasaTimer_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'nasaAuto') ScriptApp.deleteTrigger(t); }); // one timer only, at the hours written above
  ScriptApp.newTrigger('nasaAuto').timeBased().everyHours(NASA_HOURS).create();
}

// Settings → NASA (the owner only).
var doPostMainNasa_ = doPost;
doPost = function (e) {
  var req = {}; try { req = JSON.parse(e.postData.contents || '{}'); } catch (x) {}
  if (req.action !== 'nasaPull' && req.action !== 'nasaStatus') return doPostMainNasa_(e);
  var out;
  try {
    var user = verify_(req.idToken); roles_(user, req.viewAs);
    if (!user.owner) throw new Error('Only the primary owner can do this.');
    if (req.action === 'nasaPull') { nasaPull_(); nasaTimer_(); }
    out = { ok: true, hours: NASA_HOURS, on: !!getSettings_('nasa').nasaAccounts, cities: nasaStatus_() };
  } catch (err) { out = { ok: false, error: String(err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
};
