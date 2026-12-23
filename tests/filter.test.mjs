// The supervisor rule, End filter and the NASA sheet with everybody. Made-up people.  node tests/filter.test.mjs
import { P, setting, post, run, g, props, books, newBook, Sheet, gp, uae } from './rules.setup.mjs';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const same = (s, n, o = {}) => run(`JSON.stringify(supCheck_(${JSON.stringify({ 'Supervisor Name': s, 'Supervisor Email Address': o.sm || '', 'Supervisor Mobile Phone': o.st || '', 'Member 1: Full name in English': 'Someone Else Here', 'Member 2: Full name in English': n, 'Member 2: Full name in Arabic': o.ar || '', 'Member 2: Email': o.m || '', 'Member 2: Phone': o.t || '' })}))`);
ok(/same/.test(same('Ahmed Mohamed', 'ahmed  mohamed')) && /same/.test(same('Dr. Ahmed Mohamed', 'Ahmed Mohamed')) && /same/.test(same('د. أحمد محمد', 'Ahmed Mohamed', { ar: 'احمد محمد' })), 'the same name in both: rejected (titles, spaces and Arabic spellings do not hide it)');
ok(/same/.test(same('Ahmed Mohamed Ali', 'Ahmed Mohamed Ali Hassan')) && /same/.test(same('Ahmed Mohamed', 'Ahmed Mohamed Ali', { sm: 'a@x.com', m: 'A@x.com' })), 'a shorter way to write the same name: rejected');
ok(same('Mona Ali Hassan', 'Ahmed Mohamed Ali') === 'null' && same('Mohamed Ali Hassan', 'Ahmed Mohamed Ali Hassan') === 'null', 'another person, or the father: fine');
ok(/"contact":"Member 2","what":"email"/.test(same('Dr Mona Ali', 'Ahmed Mohamed', { sm: 'a@x.com', m: 'a@x.com' })) && /mobile/.test(same('Mona Ali', 'Ahmed Mohamed', { st: '+20 100 123 4567', t: '01001234567' })) && !/same/.test(same('Mohamed Ali Hassan', 'Ahmed Mohamed Ali Hassan', { sm: 'a@x.com', m: 'a@x.com' })), "another person with a member's email or mobile: only marked, a father too");
// ---- Egypt: two sheets, STEM and GP
const H = ['Submission Date', 'Team Name', 'School Name', 'Academic Year', 'Project Title', 'Project Description', 'Supervisor Name', 'Supervisor Email Address', 'Supervisor Mobile Phone', 'Member 1: Full name in English', 'Member 1: Email', 'Member 1: Phone', 'Member 1: National ID', 'Member 1: Gender'];
const row = (i, lv, sup, supMail) => [`${String(1 + i % 20).padStart(2, '0')}/12/2026`, `${lv} Team ${i}`, lv === 'STEM' ? 'STEM School Maadi' : 'Cairo University', '2027', 'AI sensor ' + i, 'AI sensors for smart farms', sup || 'Teacher Number' + String.fromCharCode(65 + i), supMail || `sup${i}@ex.com`, '', `Student Name${String.fromCharCode(65 + i)} Third`, `st${i}@ex.com`, `0100000${1000 + i}`, `3050101010${(lv === 'GP' ? 5000 : 1000) + i}`, 'Male'];
const mk = lv => { const b = newBook(lv); b.s.push(new Sheet('2026-2027 Submissions', [H, ...Array.from({ length: 6 }, (_, i) => row(i, lv))])); return b; };
run("RegExp = /x/.constructor"); const S = mk('STEM'), G = mk('GP'); setting('iot-eg', { regSheet: S.getUrl(), regSheetGp: G.getUrl() });
const gen = (id, o = {}) => post({ action: 'createFiltrationSheet', id, ...o }); let r = gen('iot-eg'); ok(r.ok, 'Egypt sheet made ' + (r.error || ''));
const B = u => books[u.match(/\/d\/([^/]+)/)[1]], T = (u, n) => B(u).s.find(s => s.name === n)?.rows || [], col = (u, n, k) => { const t = T(u, n); return t.slice(1).map(x => x[t[0].indexOf(k)]); };
const AG = 'After filtration - GP', AS = 'After filtration - STEM'; ok(T(r.url, AS).length === 7 && T(r.url, AG).length === 7, 'six teams each');
const stemReg = S.s[0].rows; stemReg.push(row(6, 'STEM', 'Dr. Student NameG Third'), row(7, 'STEM', '', 'st7@ex.com')); let q = gen('iot-eg', { update: true });
ok(col(r.url, 'Supervisor is a member - STEM', 'Team Name').join() === 'STEM Team 6' && !col(r.url, AS, 'Team Name').includes('STEM Team 6'), 'a new team whose supervisor is a member never enters After filtration');
ok(/supervisor's email is Member 1's/.test(col(r.url, AS, 'MARSAD check')[col(r.url, AS, 'Team Name').indexOf('STEM Team 7')]), 'only the email is the same: in, and marked');
{ const t = T(r.url, AS), h = t[0], x = t.find(z => z[h.indexOf('Team Name')] === 'STEM Team 2'); x[h.indexOf('Supervisor Name')] = 'Student NameC Third'; }
const auto = () => run("SS_MEMO_ = {}; createFiltrationSheet_({ email: 'owner@gie.xyz' }, 'iot-eg', { update: true, auto: true })"); auto();
ok(!col(r.url, AS, 'Team Name').includes('STEM Team 2') && col(r.url, 'Supervisor is a member - STEM', 'Team Name').includes('STEM Team 2') && P('iot-eg').funnel[1].n === 12, 'a team already inside moves out by itself, and the numbers follow: 12 left');
{ const t = T(r.url, 'Supervisor is a member - STEM'), i = t.findIndex(x => x.includes('STEM Team 2')), h = t[0], a = T(r.url, AS)[0], x = t.splice(i, 1)[0]; T(r.url, AS).push(a.map(k => h.includes(k) ? x[h.indexOf(k)] : '')); }
auto(); auto(); ok(col(r.url, AS, 'Team Name').filter(n => n === 'STEM Team 2').length === 1, 'cut and pasted back by a person: it stays');
// ---- End filter
ok(post({ action: 'filState', id: 'iot-eg' }).closed === null && /Team only/.test(post({ action: 'endFilter', id: 'iot-eg', viewAs: 'management' }).error), 'open at first; management cannot close it');
S.s[0].rows.push(row(8, 'STEM')); const e = post({ action: 'endFilter', id: 'iot-eg' }); ok(e.ok && e.closed.teams === 14, 'closed, after a last update: ' + JSON.stringify(e.closed || e.error));
const codes = [...col(r.url, AS, 'Team Code'), ...col(r.url, AG, 'Team Code')]; ok(T(r.url, AS)[0][0] === 'Team Code' && T(r.url, AG)[0][0] === 'Team Code' && codes.includes('ISTEM27_001') && codes.includes('IGP27_006') && new Set(codes).size === 14, 'the first column holds one code per team: ' + codes[0] + ' … ' + codes.at(-1));
S.s[0].rows.push(row(9, 'STEM')); auto(); ok(col(r.url, AS, 'Team Name').length === 8 && /closed/.test(gen('iot-eg', { update: true }).error) && /closed/.test(gen('iot-eg', { force: true }).error), 'after closing nothing enters, by itself or by hand');
ok(P('iot-eg').funnel[1].n === 14, 'MARSAD still reads the sheet with the new column');
const codeOf = n => col(r.url, AS, 'Team Code')[col(r.url, AS, 'Team Name').indexOf(n)], keep = codeOf('STEM Team 8'), lost = codeOf('STEM Team 0');
{ const t = T(r.url, AS); t.splice(t.findIndex(x => x.includes('STEM Team 0')), 1); t.find(x => x.includes('STEM Team 8'))[0] = ''; }
ok(post({ action: 'openFilter', id: 'iot-eg' }).closed === null && /already open/.test(post({ action: 'openFilter', id: 'iot-eg' }).error), 'it can be opened again'); auto();
post({ action: 'endFilter', id: 'iot-eg' }); const again = col(r.url, AS, 'Team Code');
ok(codeOf('STEM Team 8') === keep && codeOf('STEM Team 9') === 'ISTEM27_009' && !again.includes(lost) && new Set(again).size === again.length, 'closed again: an erased code returns, a deleted team\'s number is never given to another');
// ---- UAE: three tracks, three prefixes
const u = gen('iot-ae'), ue = post({ action: 'endFilter', id: 'iot-ae' }), uc = col(u.url, 'After filtration', 'Team Code'), ut = col(u.url, 'After filtration', 'Track');
ok(ue.ok && uc.every((x, i) => x.startsWith({ 'Grad Projects': 'UAEGP', 'High Schools': 'UAEHS', Startups: 'UAEST' }[ut[i]])) && new Set(uc).size === uc.length, 'UAE codes by track: ' + uc[0] + ', ' + uc.at(-1));
ok(!T(u.url, 'Supervisor is a member').length, 'startups have no supervisor: nobody is rejected for it'); ok(/no filtration sheet/.test(post({ action: 'endFilter', id: 'seaperch-na' }).error), 'robotics: no End filter');
// ---- NASA
const acc = newBook('Accounts'); acc.s.push(new Sheet('C', [['', 'Username', 'Password'], ['Sharjah', 's', 'p'], ['Dubai', 'd', 'p']]));
const man = (i, team, sub, adult) => ({ createdAt: '2026-10-02T10:00:00Z', level: 'Registered', participation: 'Virtual', userDetails: { country: 'Oman', fullName: 'Person ' + i, email: `p${i}@ex.com` }, parentalEmail: adult ? null : 'parent@ex.com', teamName: team, projectSubmitted: team ? String(!!sub) : null });
const DB = { s: [man(1, 'Alpha', true, true), man(2, 'alpha', true), man(3, null)], d: [man(4, 'Alpha', false, true), man(5, 'Beta'), man(6, null, false, true)] };
g.UrlFetchApp.fetch = (x, o) => { const b = JSON.parse(o.payload), v = b.variables, back = (d, h = {}) => ({ getContentText: () => JSON.stringify(d), getResponseCode: () => 200, getAllHeaders: () => h });
  if (b.operationName === 'Locations') return back({ data: { locations: { edges: [{ node: { id: v.q === 'Dubai' ? 'd' : 's', title: v.q, country: 'United Arab Emirates', eventName: '2026 NASA' } }] } } });
  if (b.operationName === 'loginUser') return back({ data: { loginUser: { id: 1 } } }, { 'Set-Cookie': 'a=1' }); const all = DB[v.filtering[0].value]; return back({ data: { localEventRegistrations: { totalCount: all.length, pageInfo: { hasNextPage: false }, edges: all.map(node => ({ node })) } } }); };
ok(/accounts sheet/.test(gen('nasa').error), 'NASA without its accounts sheet: a clear message'); setting('nasa', { nasaAccounts: acc.getUrl() });
const N = gen('nasa'), A = 'After filtration', W = 'Without a team'; ok(N.ok && N.people === 6 && N.counts.ready === 3 && T(N.url, A).length === 5 && T(N.url, W).length === 3, 'one sheet with everybody: 4 in teams, 2 without ' + (N.error || ''));
const who = post({ action: 'nasaPeople', id: 'nasa' }); ok(who.ok && who.sheet && Object.values(who.teams).flat().length === 4 && Object.values(who.teams).flat().every(x => x.email), 'names and emails of the teams come from that sheet'); ok(/Team only/.test(post({ action: 'nasaPeople', id: 'nasa', viewAs: 'management' }).error), 'management never gets them');
ok(T(N.url, A)[0].includes('Season') && col(N.url, A, 'Season').every(x => x === 2026) && col(N.url, A, 'Email').includes('p1@ex.com') && !/parent@/.test(JSON.stringify(B(N.url).s.map(s => s.rows))), 'season, names and emails are there; nothing about parents');
ok(gen('nasa').exists === true, 'Generate again only warns');
{ const t = T(N.url, A), n = t[0].indexOf('Notes'), i = t.findIndex(x => x.includes('p5@ex.com')); t.splice(i, 1); t.find(x => x.includes('p4@ex.com'))[n] = 'called'; }
DB.d[0].projectSubmitted = 'true'; DB.s[2].teamName = 'Gamma'; DB.d.push(man(7, 'Beta')); const nu = gen('nasa', { update: true });
ok(nu.added === 1 && !col(N.url, A, 'Email').includes('p5@ex.com') && col(N.url, A, 'Notes')[col(N.url, A, 'Email').indexOf('p4@ex.com')] === 'called' && col(N.url, A, 'Project Submitted')[col(N.url, A, 'Email').indexOf('p4@ex.com')] === 'Yes', 'Update: new people in, deleted ones stay out, notes kept, project status follows NASA');
ok(col(N.url, A, 'Email').includes('p3@ex.com') && !col(N.url, W, 'Email').includes('p3@ex.com'), 'somebody who joined a team since moves to After filtration');
const ne = post({ action: 'endFilter', id: 'nasa' }), nc = Object.fromEntries(col(N.url, A, 'Email').map((m, i) => [m, col(N.url, A, 'Team Code')[i]]));
ok(ne.ok && nc['p1@ex.com'] === nc['p2@ex.com'] && nc['p1@ex.com'] !== nc['p4@ex.com'] && /^NASA26_00\d$/.test(nc['p1@ex.com']) && ne.closed.teams === 4, 'one code per team, the same for its people: ' + JSON.stringify(nc));
const pn = P('nasa'); ok(!/@ex\.com|Person \d/.test(JSON.stringify(pn)) && pn.funnel === null, 'the NASA page itself still holds no names or emails');
ok(post({ action: 'me' }).season.nasa.filSheet === N.url && !('filSheet' in post({ action: 'me', viewAs: 'management' }).season.nasa), 'the team finds the sheet; management does not get the link');
