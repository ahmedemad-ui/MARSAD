// The number on the screen = the rows of After filtration, also when a team's first member moved to a newer team. Made-up people.  node tests/match.test.mjs
import { P, setting, post, run, books, newBook, Sheet } from './rules.setup.mjs';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
run('RegExp = /x/.constructor');
const nid = n => '3050101010' + String(1000 + n), M = i => ['Full name in English', 'Email Address', 'Mobile Phone', 'National\u00a0ID\u00a0Number', 'Gender'].map(x => `Member ${i}: ${x}`);
const abc = n => String.fromCharCode(65 + n % 26) + 'x' + String.fromCharCode(97 + Math.floor(n / 26)), per = p => p == null ? ['', '', '', '', ''] : [`Student${abc(p)} Last`, `m${p}@ex.com`, '0100000' + (1000 + p), nid(p), 'Male'];
const D = d => `${String(d).padStart(2, '0')}/12/2026`, people = a => [...per(a[0]), ...per(a[1]), ...per(a[2])];
const H = o => ['Date', o, 'Team\u00a0Name', 'Project Description In English', 'Supervisor Name', 'Supervisor Email Address', 'Supervisor Mobile Phone', 'Number of Team Members', 'Member 1: Expected Graduation Year', ...M(1), ...M(2), ...M(3)];
let k = 0; const row = (gp, name, day, a, sup) => [D(day), gp ? 'Cairo University' : 'STEM School Maadi', name, 'AI deep tech sensors for smart farms', sup === '' ? '' : 'Teacher ' + abc(++k) + ' Zed', sup ?? `sup${++k}@ex.com`, '', String(a.length), '2027', ...people(a)];
const SH = ['Date', 'Startup Name', 'What is your solution?', 'Number of Team Members', ...M(1), ...M(2), ...M(3)], su = (name, day, a) => [D(day), name, 'We sell handmade furniture', String(a.length), ...people(a)];
const T = (url, n) => books[url.match(/\/d\/([^/]+)/)[1]].s.find(x => x.name === n)?.rows || [];
const check = (id, url, tabs, l) => {
  run('SS_MEMO_ = {}'); const p = P(id), n = tabs.reduce((t, x) => t + Math.max(0, T(url, x).length - 1), 0);
  ok(n > 0 && p.matching.sure === n && !p.matching.review && !p.matching.notFound && p.funnel[1].n === n, `${l}: ${p.funnel[1].n} on the screen, ${n} rows in the sheet ${JSON.stringify((p.lists.review || []).map(r => r.reason))}`); return p;
};
const fill = (gp, st) => {
  gp.push(row(1, 'Gp first gone', 1, [1, 2]), row(1, 'Gp newer', 9, [1, 3, 4]), row(1, 'Gp quiet', 2, [5, 6]), row(1, 'Gp no supervisor mail', 3, [7, 8, 9], ''), row(1, 'Gp newest', 10, [7, 10, 11]));
  st.push(row(0, 'St first gone', 1, [21, 22]), row(0, 'St newer', 9, [21, 23, 24]), row(0, 'St no supervisor mail', 3, [27, 28, 29], ''), row(0, 'St newest', 10, [27, 30, 31]));
};
const AG = 'After filtration - GP', AS = 'After filtration - STEM', AU = 'After filtration - Startups';
{ const G = newBook('g'), S = newBook('s'); G.s.push(new Sheet('2026-2027 Submissions', [H('University/Institution')])); S.s.push(new Sheet('2026-2027 Submissions', [H('School Name')]));
  fill(G.s[0].rows, S.s[0].rows); setting('iot-eg', { regSheet: S.getUrl(), regSheetGp: G.getUrl() });
  const r = post({ action: 'createFiltrationSheet', id: 'iot-eg' }); ok(r.ok, 'Egypt AI & IoT sheet ' + (r.error || ''));
  ok(T(r.url, 'Removed people - GP').length === 3 && T(r.url, 'Removed people - STEM').length === 3, 'two people moved in each track');
  const p = check('iot-eg', r.url, [AG, AS], 'Egypt AI & IoT'); ok(p.teams === 9, 'registered is not touched'); }
{ const b = newBook('d'); const [g, s, h] = ['Graduation Projects', 'Startups', 'High Schools'].map(n => { const x = new Sheet(n, []); b.s.push(x); return x; });
  g.rows = [H('University/Institution')]; h.rows = [H('School Name')]; fill(g.rows, h.rows);
  s.rows = [SH, su('Su first gone', 1, [41, 42, 43]), su('Su newer', 9, [41, 44, 45]), su('Su quiet', 2, [46, 47]), su('Twin', 3, [48, 49, 50]), su('Twin', 4, [51, 52, 53]), su('Su takes twin', 12, [48, 54, 55])];
  setting('deeptech', { regSheet: b.getUrl() }); const r = post({ action: 'createFiltrationSheet', id: 'deeptech' }); ok(r.ok, 'Deep Tech sheet ' + (r.error || ''));
  ok(T(r.url, 'Removed people - Startups').length === 3, 'two people moved between startups');
  check('deeptech', r.url, [AG, AS, AU], 'Deep Tech (with startups that have no supervisor, and two with one name)'); }
{ const c = run("config_('fanni')"); ok(!c.filterMode && run("oneTeamRule_(config_('fanni'))") === false, 'Fanni Mobtaker has no filtration sheet of its own yet: not touched'); }
