// Deep Tech Egypt 2027: one workbook, a tab per track, empty until the form is ready. Made-up people.  node tests/deeptech.test.mjs
import { P, setting, post, run, books, newBook, Sheet } from './rules.setup.mjs';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
// the headings of the 2026 form, with its odd spaces
const M = (i, grad) => [`Member ${i}: Full name in English|n${i}`, `Member ${i}: Email Address|e${i}`, `Member ${i}: Mobile Phone|p${i}`, `Member ${i}: ${grad}|s${i}`, `Member ${i}: Gender|g${i}`, `Member ${i}: Governorate\u00a0of\u00a0Residency|v${i}`, `Member ${i}: National\u00a0ID\u00a0Number|i${i}`];
const TAIL = ['Team\u00a0Name|t2', 'Project Description In English|t5', 'Supervisor Name|n11', 'Supervisor Email Address|e7', 'Supervisor Mobile Phone|p6', 'Number of Team Members|x1'];
const GH = ['Date|h2', 'University/Institution|t1', 'Faculty/College|t5', ...TAIL, ...M(1, 'Expected Graduation Year'), ...M(2, 'Expected Graduation Year')];
const HH = ['Date|h1', 'School Name|t1', ...TAIL, ...M(1, 'Expected graduation year from school'), ...M(2, 'Expected graduation year from school')];
const SH = ['Date|h1', 'Startup Name|t1', 'What is your solution?|t2', 'Number of Team Members|x1', ...M(1, 'Role').map(h => h), ...M(2, 'Role')];
const day = i => `${String(1 + i % 20).padStart(2, '0')}/12/2026`;
const two = (t, i, y) => [`Student ${t}${String.fromCharCode(65 + i)} One`, `${t}${i}a@ex.com`, '0100000' + (1000 + i), y, 'Female', 'Cairo', '', `Student ${t}${String.fromCharCode(65 + i)} Two`, `${t}${i}b@ex.com`, '0110000' + (1000 + i), y, 'Male', 'Giza', ''];
const tail = (t, i, idea, sup) => [`${t} team ${i}`, idea, sup || `Teacher ${t}${String.fromCharCode(65 + i)}`, `sup${t}${i}@ex.com`, '0120000' + (1000 + i), '2'];
const G = (i, o = {}) => [day(i), 'Cairo University', 'Engineering', ...tail('gp', i, o.idea || 'AI sensor for farms', o.sup), ...two('gp', i, o.y || '2027')];
const H = (i, o = {}) => [day(i), o.school || 'STEM School Maadi', ...tail('hs', i, 'AI sensor for homes', o.sup), ...two('hs', i, '2028')];
const S = (i, idea) => [day(i), `Startup ${i}`, idea || 'We sell handmade furniture online', '2', ...two('su', i, 'Founder')];
const b = newBook('DeepTech Challenge Database'); const [C, g, s, h] = ['Contact Us Responses', 'Graduation Projects', 'Startups', 'High Schools'].map(n => { const x = new Sheet(n, []); b.s.push(x); return x; });
setting('deeptech', { regSheet: b.getUrl() }); const gen = (o = {}) => post({ action: 'createFiltrationSheet', id: 'deeptech', ...o });
const B = u => books[u.match(/\/d\/([^/]+)/)[1]], T = (u, n) => B(u).s.find(x => x.name === n)?.rows || [], col = (u, n, k) => { const t = T(u, n); return t.slice(1).map(x => x[t[0].indexOf(k)]); };
ok(P('deeptech') === null && /No registrations/.test(gen().error), 'empty tabs: nothing shown, no error');
g.rows = [GH]; h.rows = [HH]; ok(P('deeptech') === null, 'headings only: still nothing');
g.rows.push(G(0)); let d = P('deeptech'); ok(d.teams === 1 && d.byLevel.GP === 1 && d.lists.teams[0].team === 'gp team 0', 'the first team arrives: it starts by itself');
g.rows.push(G(1), G(2, { y: '2028' }), G(3, { idea: 'A wooden chair' }), G(4, { sup: 'Student gpE One' }), G(1)); h.rows.push(H(0), H(1, { school: 'Nile Language School' }), H(2, { school: 'Al Amal School' }));
d = P('deeptech'); ok(d.teams === 8 && d.byLevel.GP === 5 && d.byLevel.STEM === 3 && d.duplicates === 1 && !d.byLevel.Startups, 'both tracks counted, the repeated one once: ' + JSON.stringify(d.byLevel));
ok(d.lastYear === undefined || d.lastYear === 473 || d.lastYear == null, "last year's number is not read from this sheet"); ok(!d.lastYearLive, 'no live last year');
let r = gen(); ok(r.ok, 'sheet made ' + (r.error || '')); const AG = 'After filtration - GP', AS = 'After filtration - STEM', AU = 'After filtration - Startups';
ok(col(r.url, AG, 'Team Name').sort().join() === 'gp team 0,gp team 1,gp team 3' && col(r.url, 'Not 2027 GP', 'Team Name').join() === 'gp team 2' && col(r.url, 'Supervisor is a member - GP', 'Team Name').join() === 'gp team 4', 'universities: 2027 only, supervisor rule');
ok(col(r.url, AS, 'Team Name').join() === 'hs team 0' && col(r.url, 'Non-STEM - STEM', 'Team Name').join() === 'hs team 1' && col(r.url, 'School Review - STEM', 'Team Name').join() === 'hs team 2', 'schools: STEM only, unclear to review');
ok(/Deep Tech/.test(col(r.url, AG, 'MARSAD check')[col(r.url, AG, 'Team Name').indexOf('gp team 3')]), 'an unrelated idea stays, marked'); ok(!T(r.url, AU).length && !JSON.stringify(T(r.url, 'Summary')).includes('Startups: registered'), 'no startups: no startup tab');
// ---- the first startups, with another form
s.rows = []; s.rows.push(SH, S(0), S(1, 'AI doctor'), S(0)); d = P('deeptech'); ok(d.teams === 10 && d.byLevel.Startups === 2 && d.byLevel.GP === 5 && d.byLevel.STEM === 3 && d.duplicates === 2, 'startups join as a third track: ' + JSON.stringify(d.byLevel));
ok(d.lists.teams.filter(t => t.level === 'Startups').every(t => /^Startup \d/.test(t.team) && t.email && t.phone && t.supervisor && t.people === 2), 'their name, contact and people are read');
r = gen({ update: true }); ok(r.ok && col(r.url, AU, 'Team Name').sort().join() === 'Startup 0,Startup 1' && !col(r.url, AU, 'MARSAD check').some(Boolean), 'any kind of project passes, with no mark: ' + (r.error || col(r.url, AU, 'MARSAD check')));
ok(col(r.url, 'Duplicates - Startups', 'Team Name').join() === 'Startup 0', 'a startup sent twice is counted once'); d = P('deeptech'); ok(d.funnel[1].n === 6 && d.matching.sure === 6, 'after filtration: 3 GP + 1 STEM + 2 startups, all linked: ' + d.funnel[1].n);
const e = post({ action: 'endFilter', id: 'deeptech' }); ok(e.ok && e.closed.teams === 6 && col(r.url, AU, 'Team Code').join() === 'DTST27_001,DTST27_002' && col(r.url, AG, 'Team Code')[0] === 'DTGP27_001' && col(r.url, AS, 'Team Code')[0] === 'DTSTEM27_001', 'End filter gives every track its codes ' + (e.error || ''));
ok(P('deeptech').funnel[1].n === 6, 'still read after closing');
const L = run("JSON.stringify([PRESETS['iot-eg'].stTab, PRESETS['deeptech'].lastYear])"); ok(L === '[null,473]', "Egypt AI & IoT has no startups; Deep Tech's last year stays 473");
