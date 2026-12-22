// National ID correction by link, run end to end on a small imitation of Google Sheets.  node tests/idfix.test.mjs
import fs from 'fs';
import vm from 'vm';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const read = f => fs.readFileSync(new URL('../apps-script/' + f, import.meta.url), 'utf8');

// ---- imitation of the Google services the backend uses ----
const books = {}; let n = 0;
class Sheet {
  constructor(name, rows = []) { this.name = name; this.rows = rows; this.bg = {}; this.notes = {}; }
  getName() { return this.name; } getLastRow() { return this.rows.length; } getLastColumn() { return Math.max(0, ...this.rows.map(r => r.length)); }
  appendRow(r) { this.rows.push([...r]); return this; } clear() { this.rows = []; this.bg = {}; return this; }
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.rows.length), Math.max(1, this.getLastColumn())); }
  getFilter() { return null; } getProtections() { return [1]; }
  getRange(r, c, h = 1, w = 1) {
    const S = this, cell = (i, j) => (S.rows[r - 1 + i] ||= [])[c - 1 + j];
    const o = { getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => cell(i, j) ?? '')), getDisplayValue: () => String(cell(0, 0) ?? ''),
      setValues: v => { if (v.length !== h || v.some(x => x.length !== w)) throw new Error(`setValues size in ${S.name}`); v.forEach((x, i) => x.forEach((y, j) => { cell(i, j); S.rows[r - 1 + i][c - 1 + j] = typeof y === 'string' && y[0] === "'" ? y.slice(1) : y; })); return p; },
      setValue: v => o.setValues([[v]]), setNote: t => { S.notes[r + ',' + c] = t; return p; }, setBackground: b => { for (let i = 0; i < h; i++) S.bg[r + i] = b; return p; }, setBackgrounds: b => { b.forEach((x, i) => { S.bg[r + i] = x[0]; }); return p; } };
    const p = new Proxy(o, { get: (t, k) => t[k] || (() => p) }); return p;
  }
}
const chain = (t) => new Proxy(t, { get: (x, k) => (k in x ? (typeof x[k] === 'function' ? x[k].bind(x) : x[k]) : () => {}) });
class Book {
  constructor(name, id) { this.id = id; this.name = name; this.s = []; books[id] = this; }
  getId() { return this.id; } getName() { return this.name; } getUrl() { return `https://docs.google.com/spreadsheets/d/${this.id}/edit`; }
  getSheets() { return this.s.map(chain); } getSheetByName(x) { const s = this.s.find(y => y.name === x); return s ? chain(s) : null; }
  insertSheet(x) { const s = new Sheet(x); this.s.push(s); return chain(s); } deleteSheet() {} setActiveSheet() {} moveActiveSheet() {} addEditor() {}
}
const newBook = (name) => new Book(name, ('BOOK' + ++n).padEnd(30, 'x'));
const props = {}, cache = {}; let locked = 0;
const g = { console, JSON, Math, Date, RegExp, Object, String, Number, Array, Error, parseInt, encodeURIComponent,
  SpreadsheetApp: { openById: id => { if (!books[id]) throw new Error('no book ' + id); return books[id]; }, create: x => { const b = newBook(x); b.insertSheet('Sheet1'); return b; }, flush() {}, WrapStrategy: {}, BorderStyle: {}, ProtectionType: {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, setProperties: o => Object.assign(props, o) }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, removeAll: l => l.forEach(k => delete cache[k]) }) },
  LockService: { getScriptLock: () => ({ waitLock() { if (locked) throw new Error('nested lock'); locked = 1; }, tryLock: () => true, releaseLock() { locked = 0; } }) },
  Utilities: { formatDate: (d, z, f) => { const s = new Date(d.getTime() + 72e5).toISOString(); return f.includes('HH') ? s.slice(0, 16).replace('T', ' ') : s.slice(0, 10); }, getUuid: () => crypto.randomUUID(), computeDigest: (a, s) => [...String(s)].map(x => x.charCodeAt(0)), base64EncodeWebSafe: x => Buffer.from(x).toString('base64url'), DigestAlgorithm: {}, newBlob: () => { throw new Error('x'); }, sleep() {} },
  ContentService: { createTextOutput: t => ({ setMimeType: () => t }), MimeType: {} }, Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@gie.xyz' }) },
  DriveApp: { getFileById: () => ({ setOwner() {}, getDateCreated: () => new Date() }) }, UrlFetchApp: { fetch: () => { throw new Error('offline'); } }, ScriptApp: { getProjectTriggers: () => [] }, Logger: { log() {} } };
vm.createContext(g);
for (const f of ['Code.gs', 'Orgs.gs', 'IdFix.gs', 'Session.gs']) vm.runInContext(read(f), g, { filename: f });

// ---- a project with four teams; two of them have the same name ----
const H = ['Team Name', 'Track', 'Supervisor Full Name', 'Supervisor Email', 'Supervisor Mobile Phone', 'Supervisor National ID', 'Number of Team Members', 'Member 1: Full Name in English', 'Member 1: Email', 'Member 1: Mobile Phone', 'Member 1: National ID', 'Member 2: Full Name in English', 'Member 2: Email', 'Member 2: Mobile Phone', 'Member 2: National ID', 'Date', 'Governorate'];
const GOOD = ['29003158800886', '30503150100015', '30604150200021', '30705150300031', '30506150400041', '30407150100051', '30308150200061'];
const team = (name, sup, supNid, m1, m2, e1 = 'm1@x.com') => [name, 'School', 'Sup One Two', sup, '010', supNid, '2', 'Omar Adel Aly', e1, '011', m1, 'Sara Hany Aly', 'm2@x.com', '012', m2, '20/12/2026', 'Cairo'];
const reg = newBook('Registration'); reg.s.push(new Sheet('2026-2027', [H, team('Nile Coders', 'a@x.com', GOOD[0], '2900315880088', GOOD[1]), team('Nile Coders', 'b@x.com', GOOD[0], '123', GOOD[2]), team('Smart Farm', 'c@x.com', '', GOOD[3], '', 'bad'), team('Delta', 'd@x.com', GOOD[4], GOOD[5], '30213450100011')]));
const fil = newBook('Filtration'); fil.s.push(new Sheet('Summary', [['x']]), new Sheet('After filtration', reg.s[0].rows.slice(0, 4).map(r => [...r])));
const data = newBook('Data'); data.s.push(new Sheet('Kits', [['Project']])); props.DATA_SHEET = data.id;
const ID = 'iot-ae'; props.IDFIX_URL = 'https://script.google.com/macros/s/PAGE/exec'; props.ADMINS = 'owner@gie.xyz';
vm.runInContext(`config_ = function (id) { return Object.assign({}, PRESETS[id], { kind: 'ideas', sheet: '${reg.getUrl()}', teamsTab: '2026-2027', filSheet: '${fil.getUrl()}', filTab: 'After filtration', hideTests: false }); };
  var OPEN_T = ['${ID}']; openIds_ = function () { return OPEN_T; };
  verify_ = function (t) { if (t !== 'good') throw new Error('Session expired. Sign in again.'); return { email: 'coord@gie.xyz' }; };
  roles_ = function (u, v) { u.admin = false; u.viewer = v === 'management'; };`, g);
const post = b => JSON.parse(g.doPost({ postData: { contents: JSON.stringify(b) } }));
const P = () => vm.runInContext(`project_('${ID}')`, g);
const sheet = x => fil.s.find(s => s.name === x), log = () => data.s.find(s => s.name === 'IdFix').rows;

let p = P(); const ids = () => p.lists.issues.filter(x => x.kinds.includes('id'));
ok(ids().length === 5 && p.dataIssues.id === 5 && ids().every(x => x.fixKey && x.fix.status === 'none'), 'five wrong or missing IDs, all "Not sent": ' + ids().map(x => x.team + '/' + x.who).join(', '));
ok(new Set(ids().map(x => x.fixKey)).size === 5, 'two teams with the same name are kept apart');

ok(/Session expired/.test(post({ action: 'idfixPrepare', id: ID, keys: [] }).error) && /Team only/.test(post({ action: 'idfixPrepare', idToken: 'good', viewAs: 'management', id: ID, keys: [] }).error), 'only the signed-in team can make links');
const keys = ids().map(x => x.fixKey), pr = post({ action: 'idfixPrepare', idToken: 'good', id: ID, keys });
ok(pr.ok && pr.people.length === 5 && pr.people.every(x => /\?k=[0-9a-f]{40}$/.test(x.url)) && new Set(pr.people.map(x => x.url)).size === 5, 'a different private link for each person');
const who = (t, w, i = 0) => pr.people.filter(x => x.team === t && x.who === w)[i];
ok(who('Nile Coders', 'Member 1').to === 'm1@x.com' && who('Nile Coders', 'Member 1').cc === 'a@x.com' && who('Smart Farm', 'Supervisor').to === 'c@x.com' && who('Smart Farm', 'Supervisor').cc === '', 'to the person, supervisor in copy; a supervisor gets their own');
ok(P().lists.issues.filter(x => x.fix).every(x => x.fix.status === 'none'), 'making the links alone does not say "sent"');
const all = keys.slice(0, 4), sn = post({ action: 'idfixSent', idToken: 'good', id: ID, keys: all });
p = P(); ok(sn.ok && sn.review && ids().filter(x => x.fix.status === 'sent').length === 4 && ids().filter(x => x.fix.status === 'none').length === 1, 'four Waiting, one Not sent');
let rv = sheet('National ID review');
ok(rv.rows.length === 6 && rv.rows.filter(r => /Waiting/.test(r[5])).length === 4 && rv.rows.filter(r => /Not sent/.test(r[5])).length === 1, '"National ID review" tab lists all five');
const again = post({ action: 'idfixPrepare', idToken: 'good', id: ID, keys });
ok(again.people.every((x, i) => x.url === pr.people[i].url) && log().length === 6, 'a reminder keeps the same link');

// ---- the person's side ----
const tok = x => x.url.split('k=')[1], T1 = tok(who('Nile Coders', 'Member 1', 1)), sub = (c, a, b = a, by) => post({ action: 'idfixSubmit', c, a, b, by });
const get = post({ action: 'idfixGet', c: T1 });
ok(get.state === 'open' && get.name === 'Omar Adel Aly' && get.team === 'Nile Coders' && !JSON.stringify(get).match(/\d{3}|@/), 'the page shows name and team only, no ID, email or mobile');
ok(post({ action: 'idfixGet', c: 'f'.repeat(40) }).state === 'unknown' && post({ action: 'idfixGet', c: '' }).state === 'unknown', 'a made-up link opens nothing');
ok(sub(T1, GOOD[6], GOOD[5]).problem === 'different' && sub(T1, '123').problem === 'length' && sub(T1, '').problem === 'empty' && sub(T1, '3050315010001a').problem === 'letters' && sub(T1, '30513150100015').problem === 'date' && sub(T1, '30503150500015').problem === 'gov', 'wrong numbers are refused with the reason');
ok(sub(T1, GOOD[2]).problem === 'sameteam', 'a teammate\'s number is refused');
const before = JSON.stringify(sheet('After filtration').rows), D = sub(T1, '٣٠٣٠٨١٥٠٢٠٠٠٦١', GOOD[6], 'student');
const af = sheet('After filtration');
ok(D.state === 'done' && af.rows[2][10] === GOOD[6] && af.bg[3] === '#BBF7D0', 'Arabic digits accepted, number written in the right team, row green');
const was = JSON.parse(before); was[2][10] = GOOD[6];
ok(JSON.stringify(was) === JSON.stringify(af.rows) && !af.bg[2] && !af.bg[4], 'no other cell or row changed (the other "Nile Coders" untouched)');
ok(/by the student/.test(af.notes['3,11']), 'the cell says when and by whom');
ok(sub(T1, GOOD[1]).state === 'fixed' && af.rows[2][10] === GOOD[6] && post({ action: 'idfixGet', c: T1 }).state === 'fixed', 'the link closes after the correction');
p = P(); ok(p.dataIssues.id === 4 && p.lists.idFixed.length === 1 && p.lists.idFixed[0].fix.status === 'fixed', 'MARSAD count goes down and the person shows Fixed');
rv = sheet('National ID review'); const fx = rv.rows.find(r => /Fixed/.test(r[5]));
ok(rv.rows.length === 6 && fx[6] === GOOD[6] && fx[8] === 'student' && fx[7], 'review tab keeps the person, with the new number, date and who');

const T2 = tok(who('Smart Farm', 'Member 2'));
ok(who('Smart Farm', 'Member 2').to === 'm2@x.com' && sub(T2, GOOD[5], GOOD[5], 'supervisor').state === 'done' && /team "Delta"/.test(sheet('National ID review').rows.find(r => r[6] === GOOD[5])[11]), 'a number that is also in another team is accepted and noted');
const T3 = tok(who('Delta', 'Member 2'));
ok(sub(T3, '30213150100011'.replace('0213', '0211')).state === 'done' && /not found/.test(sheet('National ID review').rows.find(r => r[0] === 'Delta')[11]), 'a team that is not in the filtration sheet: saved and said so in the tab');
sheet('After filtration').rows.push([...reg.s[0].rows[4]]);
vm.runInContext(`withLock_(function () { idfixApplyAll_('${ID}', false); })`, g);
ok(sheet('After filtration').rows[4][14] === '30211150100011', 'when that team arrives later, the corrected number is put in');

vm.runInContext('OPEN_T = [];', g);
const T4 = tok(who('Smart Farm', 'Supervisor'));
ok(sub(T4, GOOD[6]).state === 'closed' && post({ action: 'idfixGet', c: T4 }).state === 'closed', 'a closed project closes its links');
vm.runInContext(`OPEN_T = ['${ID}'];`, g);
for (let i = 0; i < 20; i++) sub(T4, '1');
ok(sub(T4, GOOD[6]).problem === 'wait', 'too many tries: wait an hour');
ok(post({ action: 'nothing', idToken: 'good' }).error === 'Unknown action' && post({ action: 'me', idToken: 'good' }).ok, 'the other actions still work');
