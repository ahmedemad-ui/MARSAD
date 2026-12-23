// One person, one team, in Egypt AI & IoT and Deep Tech. Made-up people.  node tests/oneteam.test.mjs
import { P, setting, post, run, books, newBook, Sheet } from './rules.setup.mjs';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
run('RegExp = /x/.constructor');
const nid = n => '3050101010' + String(1000 + n), M = i => ['Full name in English', 'Email Address', 'Mobile Phone', 'National\u00a0ID\u00a0Number', 'Gender'].map(x => `Member ${i}: ${x}`);
const H = o => ['Date', o, 'Team\u00a0Name', 'Project Description In English', 'Supervisor Name', 'Supervisor Email Address', 'Supervisor Mobile Phone', 'Number of Team Members', 'Member 1: Expected Graduation Year', ...M(1), ...M(2), ...M(3)];
const per = p => p == null ? ['', '', '', '', ''] : typeof p === 'number' ? ['Student Number' + String.fromCharCode(65 + p % 26) + String.fromCharCode(65 + Math.floor(p / 26)) + ' Last', `m${p}@ex.com`, '0100000' + (1000 + p), nid(p), 'Male'] : [p.n || 'Some Body Else', p.m || '', p.t || '', p.i || '', 'Female'];
let k = 0; const row = (lv, name, day, people, sup = {}) => [`${String(day).padStart(2, '0')}/12/2026`, lv === 'GP' ? 'Cairo University' : 'STEM School Maadi', name, 'AI sensors for smart farms', 'Teacher ' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[k % 26] + 'x Zed' + 'abcdefghijklmnop'[Math.floor(k / 26)], sup.m || `sup${++k}@ex.com`, sup.t || '', String(people.length), '2027', ...per(people[0]), ...per(people[1]), ...per(people[2])];
const mk = lv => { const b = newBook(lv); b.s.push(new Sheet('2026-2027 Submissions', [H(lv === 'GP' ? 'University/Institution' : 'School Name')])); return b; };
const S = mk('STEM'), G = mk('GP'), st = S.s[0].rows, gp = G.s[0].rows; setting('iot-eg', { regSheet: S.getUrl(), regSheetGp: G.getUrl() });
const AS = 'After filtration - STEM', AG = 'After filtration - GP', SP = 'Same people - STEM', RM = 'Removed people - STEM'; let url;
const T = n => books[url.match(/\/d\/([^/]+)/)[1]].s.find(x => x.name === n)?.rows || [], col = (n, h) => { const t = T(n), i = t[0]?.findIndex(x => String(x).replace(/\u00a0/g, ' ') === h); return t.slice(1).map(r => r[i]); }, names = n => col(n, 'Team Name').sort().join();
const cell = (n, team, h) => col(n, h)[col(n, 'Team Name').indexOf(team)], up = () => run("SS_MEMO_ = {}; createFiltrationSheet_({ email: 'owner@gie.xyz' }, 'iot-eg', { update: true, auto: true })");
st.push(row('STEM', 'Twice old', 1, [1, 2]), row('STEM', 'Alone', 2, [3]), row('STEM', 'Left behind', 3, [4, 5]), row('STEM', 'Quiet', 4, [6, 7]),
  row('STEM', 'Twice new', 9, [2, 1]), row('STEM', 'Three', 10, [8, 3, 9]), row('STEM', 'Bigger', 11, [4, 10, 11]));
gp.push(row('GP', 'Uni one', 1, [30, 31]), row('GP', 'Uni two', 2, [32, 33]));
url = post({ action: 'createFiltrationSheet', id: 'iot-eg' }).url;
ok(names(SP) === 'Alone,Twice old' && names(AS) === 'Bigger,Left behind,Quiet,Three,Twice new', 'the whole team again, and one alone who joined a team: the older registration goes out');
ok(cell(AS, 'Left behind', 'Member 1: Email Address') === '' && cell(AS, 'Left behind', 'Member 2: Email Address') === 'm5@ex.com' && +cell(AS, 'Left behind', 'Number of Team Members') === 1 && /1 person removed: now in team "Bigger" · Only 1 person left/.test(cell(AS, 'Left behind', 'MARSAD check')), 'one of two people left: taken out of the old team only, which stays, marked');
ok(col(RM, 'Team').join() === 'Left behind' && col(RM, 'Now in team').join() === 'Bigger' && !T('Same people - GP').length && names(AG) === 'Uni one,Uni two', 'the details are kept, and universities are not touched');
const p = P('iot-eg'); ok(p.teams === 9 && p.funnel[0].n === 9 && p.funnel[1].n === 7 && p.matching.sure === 7, 'registered stays 9, after filtration 7, all linked: ' + JSON.stringify([p.teams, p.funnel.map(x => x.n), p.matching?.sure]));
ok(JSON.stringify(T('Summary')).includes('Same people in a newer team') && T('Summary').some(r => r[0] === 'Same people in a newer team' && r[2] === 2) && /One or two people of an older team/.test(JSON.stringify(T('Summary'))), 'the first page of the sheet counts and explains it');
// ---- who is the same person
st.push(row('STEM', 'Same email other ID', 12, [{ n: 'Brother Of Six', m: 'm6@ex.com', t: '01000001006', i: nid(50) }, 12]), row('STEM', 'Wrong ID', 13, [{ n: 'Student Seven', m: 'M7@ex.com', i: '123' }, 13]),
  row('STEM', 'Teacher A', 14, [{ n: 'Kid One Here', m: 't@school.com' }, { n: 'Kid Two Here', m: 't@school.com' }], { m: 't@school.com' }), row('STEM', 'Teacher B', 15, [{ n: 'Kid Three Here', m: 't@school.com' }, 14], { m: 't@school.com' })); up();
ok(cell(AS, 'Quiet', 'Member 1: Email Address') === 'm6@ex.com', 'two valid national IDs that differ: two people, whatever the email');
ok(cell(AS, 'Quiet', 'Member 2: Email Address') === '' && /now in team "Wrong ID"/.test(cell(AS, 'Quiet', 'MARSAD check')), 'a wrong national ID: the email decides');
ok(names(AS).includes('Teacher A,Teacher B') && !names(SP).includes('Teacher A'), "the teacher's email written for the students joins nobody");
// ---- a sheet already working, its own older look, and what people do by hand
{ const t = T(AS), i = t[0].indexOf('MARSAD check'); t[0][i] = 'Review Flag'; t.slice(1).forEach(r => r[i] = r[i] || 'Ready'); }
st.push(row('STEM', 'Bigger again', 16, [4, 10, 11])); up(); ok(names(SP) === 'Alone,Bigger,Twice old' && !names(AS).split(',').includes('Bigger') && names(AS).includes('Bigger again'), 'a team already inside moves out by itself when it registers again');
{ const t = T(SP), i = t.findIndex(r => r.includes('Alone')), h = t[0], x = t.splice(i, 1)[0]; T(AS).push(T(AS)[0].map(q => h.includes(q) ? x[h.indexOf(q)] : '')); }
up(); up(); ok(col(AS, 'Team Name').filter(n => n === 'Alone').length === 1 && !names(SP).includes('Alone'), 'cut and pasted back by a person: it stays');
{ const t = T(AS); t.splice(t.findIndex(r => r.includes('Uni')), 0); const j = t.findIndex(r => r.includes('Three')); t.splice(j, 1); }
st.push(row('STEM', 'Pair', 17, [20, 21])); up(); st.push(row('STEM', 'Pair two', 18, [20, 21])); { const n0 = names(AS); ok(n0.includes('Pair'), 'a new pair enters'); } up();
{ const t = T(AS); t.splice(t.findIndex(r => r.includes('Pair two')), 1); const s = T(SP), i = s.findIndex(r => r.includes('Pair')), h = s[0], x = s.splice(i, 1)[0]; t.push(t[0].map(q => h.includes(q) ? x[h.indexOf(q)] : '')); }
up(); up(); ok(names(AS).split(',').includes('Pair') && !names(AS).includes('Pair two'), 'the coordinator keeps the older one and deletes the newer: it stays so');
gp.push(row('GP', 'Uni three', 5, [34, 35])); up(); { const t = T(AG); t.splice(t.findIndex(r => r.includes('Uni three')), 1); } gp.push(row('GP', 'Uni zero', 4, [35, 36])); up();
ok(cell(AG, 'Uni zero', 'Member 1: Email Address') === 'm35@ex.com', 'nobody is taken out because of a team the coordinator already deleted');
const before = JSON.stringify([AS, AG, SP, RM].map(T)); up(); up(); ok(JSON.stringify([AS, AG, SP, RM].map(T)) === before, 'another update changes nothing');
ok(P('iot-eg').teams === st.length + gp.length - 2, 'every registration is still counted as registered');
{ const f = run("forUser_({ id: 'x', lists: { teams: [{ key: '12', level: 'STEM', team: 'A', orgName: 'STEM School Maadi' }, { key: '12', level: 'GP', team: 'B', orgName: 'Cairo University' }] } }, { viewer: true })"); ok(f.lists.teams.map(t => t.orgName).join() === 'STEM School Maadi,Cairo University', 'management sees each team with its own school or university'); }
