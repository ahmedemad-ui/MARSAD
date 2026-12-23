// The fixed rules of the flexible projects: next season only the link changes.  node tests/rules.test.mjs
import { P, setting, post, nasa, uae, gp, su, GH, NH, run, newBook, Sheet, books, props } from './rules.setup.mjs';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
let p = P('nasa');
ok(p.teams === 240 && p.people === 1006 && p.noTeam === 458 && p.season === 2026, `NASA: only the latest year, people → teams: ${p.teams} teams, ${p.people} people, ${p.noTeam} with no team`);
ok(p.byCountry.Dubai === 137 && p.byCountry['Al Ain'] === 29 && p.byCountry.Sharjah === 49 && p.byCountry.Muscat === 25 && p.peopleByPlace.Dubai === 553, 'cities, whatever the spelling: ' + JSON.stringify(p.byCountry));
ok(!/parent\d|Parent \d|n\d+@example/.test(JSON.stringify(p)), "nobody's email and no parent's data reaches MARSAD");
ok(!Object.keys(p.byDay).length && p.girlsPct == null && p.funnel === null && !Object.keys(p.byTrack).length, 'what the sheet does not have is not made up');
const next = newBook('NASA 2027'); next.s.push(new Sheet('Participants', [['Team Name', 'City', 'Year', 'Name', 'Gender', 'Timestamp'], ['Alpha', 'dubai', 2027, 'A', 'Female', '01/10/2027'], ['alpha ', 'Dubai', 2027, 'B', 'Male', '01/10/2027'], ['Beta', 'Muscat', 2027, 'C', 'Male', '02/10/2027']]));
setting('nasa', { regSheet: next.getUrl() }); p = P('nasa');
ok(p.teams === 2 && p.people === 3 && p.byDay['2027-10-01'] === 1 && p.girls === 1 && p.season === 2027, 'next season: another link, another tab name and order, more columns → all read');
delete props['settings:nasa'];

p = P('iot-ae');
ok(p.teams === 103 && p.byTrack['Grad Projects'] === 53 && p.byTrack.Startups === 50 && !p.byTrack['High Schools'] && p.hiddenTests === 1 && p.duplicates === 1, 'UAE: three tabs, one list: ' + JSON.stringify(p.byTrack));
ok(p.byCountry['Abu Dhabi'] > 0 && p.byCountry['Outside the UAE'] === 12 && p.byCountry['Not given'] === 6 && !Object.keys(p.byCountry).some(k => /^al ain|cairo|helsinki/i.test(k)), 'emirates: ' + JSON.stringify(p.byCountry));
ok(p.lists.teams.find(t => t.team === 'AI project 3').date === '2026-12-20', 'registered twice: the last one kept');
ok(p.people === 206 && p.girls + p.boys === 206 && p.dataIssues.id === 0 && p.dataIssues.name === 0, 'members and gender from every tab');
ok(p.funnel === null && p.target === 576, 'nothing "passed" before a filtration sheet exists'); ok(p.autoFiltration === null, 'and no automatic "100% passed"');
const hs = uae.s.find(s => /High School/.test(s.name)); hs.rows = [['Date|h', 'School Name|t', 'Emirate|s', 'Team Name|t', 'Project Idea|t', 'Supervisor Name|n', 'Supervisor Email|e', 'Number of Members|n', 'Member 1 Name|n', 'Member 1 Email|e', 'Member 1 Gender|s'], ['22/12/2026', 'Dubai School', 'Dubai', 'Falcons', 'Smart bin', 'Mr A', 'a@example.com', '4', 'X Y', 'x@example.com', 'Male']];
p = P('iot-ae'); ok(p.byTrack['High Schools'] === 1 && p.teams === 104, 'the schools tab is read by itself once the first school registers'); 
{ const five = newBook('five'), sh = new Sheet('High', [['Team Name', 'Member 4: Name|n', 'Member 4: Email Address|e4', 'Member 4: Gender|g', 'Member 5: Name|n', 'Member 4: Email Address|e5', 'Member 5: Gender|g'], ['F', 'Four', 'four@example.com', 'Male', 'Five', 'five@example.com', 'Female']]); five.s.push(sh);
  const o = run(`trackTab_(SpreadsheetApp.openById('${five.getId()}').getSheets()[0])`)[0]; ok(o['Member 4: Email Address'] === 'four@example.com' && o['Member 5: Email Address'] === 'five@example.com', "the fifth member's email under a wrong heading goes to the fifth member"); }
setting('iot-ae', { dates: { opens: '2026-12-01' } }); const q = P('iot-ae'); ok(q.teams < 104 && q.teams > 0 && Object.keys(q.byDay).every(d => d >= '2026-12-01'), `the same sheet next season: only rows from the opening date (${q.teams})`);
const me = post({ action: 'me' }); ok(me.season['iot-ae'].dates.opens === '2026-12-01' && me.season.fintech && !me.season['iot-eg'], 'the dates in Settings reach everybody'); ok(!('filSheet' in post({ action: 'me', viewAs: 'management' }).season.nasa), 'management does not get the sheet links');
delete props['settings:iot-ae'];
const f = run("SS_MEMO_ = {}; createFiltrationSheet_({ email: 'owner@gie.xyz' }, 'iot-ae', {})"), fb = books[f.url.match(/\/d\/([^/]+)/)[1]], af = fb.s.find(s => s.name === 'After filtration').rows;
ok(af.length === 105 && af[0][0] === 'Team Name' && af[0].includes('Track') && af[0].includes('Emirate') && af.some(r => r.includes('Startups')) && af.some(r => r.includes('High Schools')), 'one filtration sheet for the three tracks'); ok(af.slice(1).filter(r => /outside the UAE/.test(r[af[0].indexOf('MARSAD check')])).length === 12, 'teams from outside the UAE are marked, not removed');
fb.s.find(s => s.name === 'After filtration').rows = af.slice(0, 41); p = P('iot-ae'); ok(p.funnel[1].n === 40 && p.matching.sure === 40, 'then "passed" follows the coordinator: 40');
// one person, one team
delete props['settings:iot-ae']; const st = uae.s.find(x => /Startups/.test(x.name)), row = (i, name, d, who) => { const r = su(i); r[3] = name; r[0] = d; who.forEach((w, k) => { r[10 + k * 4] = w + '@same.com'; r[11 + k * 4] = '+97155' + (2e6 + w.charCodeAt(0)); }); if (who.length < 2) { r[13] = r[14] = r[15] = r[16] = ''; } return r; };
st.rows.push(row(70, 'Old Name', '01/11/2026', ['a', 'b']), row(71, 'New Name', '16/12/2026', ['a', 'b']), row(72, 'Half Old', '02/11/2026', ['c', 'd']), row(73, 'Half New', '17/12/2026', ['d', 'e']));
const s1 = run("SS_MEMO_ = {}; createFiltrationSheet_({ email: 'owner@gie.xyz' }, 'iot-ae', {})"), sb = books[s1.url.match(/\/d\/([^/]+)/)[1]], T = n => sb.s.find(x => x.name === n)?.rows || [], names = n => T(n).slice(1).map(r => r[0]);
ok(names('Same people').join() === 'Old Name' && names('After filtration').includes('New Name') && !names('After filtration').includes('Old Name'), 'the same people twice: the latest stays, the older one goes to Same people');
const rowOf = (tab, n) => { const t = T(tab), r = t.find(x => x[0] === n); return r && Object.fromEntries(t[0].map((h, j) => [h, r[j]])); }, mails = n => Object.entries(rowOf('After filtration', n)).filter(([k, v]) => /^Member \d Email/.test(k) && v).map(x => x[1]);
ok(mails('Half Old').join() === 'c@same.com' && mails('Half New').join() === 'd@same.com,e@same.com', 'one person of an older team in a newer one: out of the old team, stays in the new one');
ok(/^1 person removed: now in team "Half New"/.test(rowOf('After filtration', 'Half Old')['MARSAD check']) && names('Removed people').join() === 'Half Old' && /d@same.com/.test(T('Removed people')[1][5]), 'the old team is marked, and the details are kept in Removed people');
ok(P('iot-ae').teams === 108, 'registration numbers stay as they are');
st.rows.push(row(74, 'Newest Name', '22/12/2026', ['a', 'b'])); const up = () => run("SS_MEMO_ = {}; createFiltrationSheet_({ email: 'owner@gie.xyz' }, 'iot-ae', { update: true, auto: true })"); up();
ok(names('Same people').includes('New Name') && names('After filtration').includes('Newest Name') && !names('After filtration').includes('New Name'), 'they register a third time: the update moves the older one by itself');
{ // the first member of an older team moved to a newer one: the team is still linked to its registration
  st.rows.push(row(80, 'First Gone', '03/11/2026', ['f', 'g']), row(81, 'First Came', '20/12/2026', ['f', 'h'])); up(); run('SS_MEMO_ = {}');
  const p = P('iot-ae'), n = names('After filtration').length, d = p.lists.teams.find(t => t.team === 'First Gone');
  ok(mails('First Gone').join() === 'g@same.com' && p.matching.sure === n && !p.matching.review && !p.matching.notFound && d.stage !== 'Registered', `the screen counts every row of After filtration: ${p.matching.sure} of ${n}, ${JSON.stringify(p.lists.review.map(r => r.reason))}`);
  ok(p.ideaToCheck === T('After filtration').slice(1).filter(r => /is the idea about/.test(r[1])).length, 'only the idea marks are counted as ideas');
}
const back = T('Same people').find(r => r[0] === 'New Name'); T('After filtration').push([...back]); up(); up(); ok(names('After filtration').filter(n => n === 'New Name').length === 1 && names('Same people').filter(n => n === 'New Name').length === 1, 'a team a person brings back stays');
// later, on Update: the FIRST member (the email the team is known by) leaves an older team; and one person going alone does not take a team of 3 with them
st.rows.push(row(75, 'Solo New', '22/12/2026', ['c'])); const n0 = names('After filtration').length; up(); up();
ok(mails('Half Old').length === 0 && names('After filtration').filter(n => n === 'Half Old').length === 1 && names('After filtration').length === n0 + 1 && /now in team "Half New".*now in team "Solo New"/.test(rowOf('After filtration', 'Half Old')['MARSAD check']), 'the update takes the person out once, and the old team is not added again');
ok(names('Removed people').length === 3, 'each removed person is written once');
ok(/1 person only/.test(rowOf('After filtration', 'Solo New')['MARSAD check']) && !/1 person only/.test(rowOf('After filtration', 'Half New')['MARSAD check']), 'someone registered alone passes, marked');
{ const t = T('After filtration'), r = t.find(x => x[0] === 'Half Old'), k = t[0].findIndex(h => /member 1.*mail/i.test(h)); r[k] = 'c@same.com'; up(); ok(mails('Half Old').join() === 'c@same.com', 'a person put back by hand stays'); }
ok(run("sameTeam_([{mail:'1'},{mail:'2'},{mail:'3'},{mail:'4'},{mail:'5'}], [{mail:'1'}])") === false && run("sameTeam_([{mail:'1'},{mail:'2'},{mail:'3'},{mail:'4'},{mail:'5'}], [{mail:'1'},{mail:'2'},{mail:'3'},{mail:'4'},{mail:'9'}])") === true, 'one of five going alone: not the same team; four of five: the same team');
{ const d = P('iot-ae'); ok(d.filtration || d.funnel, 'the dashboard still reads the sheet'); console.log('    after filtration', JSON.stringify(d.funnel)); }
delete props['settings:iot-ae'];
setting('nasa', { regSheet: 'https://docs.google.com/spreadsheets/d/EXCELEXCELEXCELEXCELEXCELEXCEL/edit' }); let err = ''; try { P('nasa'); } catch (e) { err = e.message; } ok(/Save as Google Sheets/.test(err), 'an Excel link says what to do'); delete props['settings:nasa'];
const mv = post({ action: 'project', id: 'nasa', viewAs: 'management' }).project; ok(!('noTeam' in mv) && post({ action: 'project', id: 'nasa' }).project.noTeam === 458, 'people without a team name: More details only, never sent to management'); ok(mv.byCountry.Dubai === 137 && mv.lists.teams[0].country && mv.people === 1006, 'management sees the cities');
for (const id of ['nasa', 'iot-ae']) { const a = run(`analysis_('${id}', true)`), l = [a.headline, ...a.strengths, ...a.legacy, ...a.weaknesses, ...a.grow]; ok(a.fixed && !l.some(x => /governorate|student|undefined|NaN|null/i.test(x)), id + ': ' + l.join(' | ')); }
