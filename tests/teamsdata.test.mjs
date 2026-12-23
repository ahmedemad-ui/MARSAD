// Teams data form: who still has to answer, which passports need a fix, and who got an email.  node tests/teamsdata.test.mjs
import { make, addPartners, keepPassed, tab, wipe, g } from './startup.setup.mjs';
import { answers } from './teamsdata.setup.mjs';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const post = b => { wipe(); return JSON.parse(g.doPost({ postData: { contents: JSON.stringify({ id: 'fintech', ...b }) } })); };
make(); addPartners(); make({ update: true }); keepPassed();
g.SpreadsheetApp.newCellImage = () => { throw new Error('the logo is private'); };
let d = post({ action: 'teamsData' }); ok(d.ok && !d.form && !d.waiting.length, 'no link in Settings yet: nothing is read, nobody can be emailed');
const teams = tab('After filtration').rows.slice(1).map(r => r[0]).filter(Boolean); const book = answers(teams);
d = post({ action: 'teamsData' }); ok(d.ok, 'read ' + (d.error || ''));
ok(d.answered === 2 && d.waiting.length + d.noMail.length === teams.length - 2 && !d.waiting.some(x => teams.slice(0, 2).includes(x.team)), `${teams.length} passed, 2 answered (capitals do not matter), ${d.waiting.length} still to answer`);
ok(d.waiting.every(x => /@/.test(x.to) && !x.cc.includes(x.to)), 'each waiting team has an address, its other members in copy');
ok(d.ready === 2 && d.fix.length === 2 && d.fix[0].what.length === 2, 'two people ready, two to correct, an older answer is ignored');
ok(d.fix[0].to === 'rana@ex.com' && d.fix[0].cc[0] === 'sami@ex.com' && d.fix[1].to === 'ola@ex.com' && !d.fix[1].cc.length, 'the email goes to the person; with a wrong address, to the teammate');
ok(!/N1234567|N7654321|X1111111|X2222222/.test(JSON.stringify(d)), 'no passport number leaves the answers sheet');
ok(post({ action: 'teamsDataSent', kind: 'form', list: [d.waiting[0]] }).ok && post({ action: 'teamsDataSent', kind: 'form', list: [d.waiting[0]] }).ok && post({ action: 'teamsDataSent', kind: 'fix', list: [d.fix[0]] }).ok, 'sent is saved');
d = post({ action: 'teamsData' }); ok(d.waiting[0].times === 2 && d.waiting[0].sent && !d.waiting[1].sent && d.fix[0].times === 1 && !d.fix[1].sent, 'a reminder is counted, others stay “Not sent”');
// ---- the emails of the finals
ok(d.teams.length === teams.length - d.noMail.length && d.teams.every(x => /@/.test(x.to) && !x.sent.win) && d.teams.some(x => x.team === teams[0]), 'every team that passed can get the emails, answered or not');
ok(d.teams.every(x => x.country) && d.teams.some(x => /egypt/i.test(x.country)) && !d.people, 'each team has its country: ' + [...new Set(d.teams.map(x => x.country))].join());
ok(post({ action: 'teamsMailSave', kind: 'pitch', subject: 'Slides', text: 'Hello [team name]' }).ok && post({ action: 'teamsData' }).mails.pitch.text === 'Hello [team name]' && post({ action: 'teamsMailSave', kind: 'pitch', subject: '', text: '' }).ok && !post({ action: 'teamsData' }).mails.pitch, 'the edited text is kept, and can go back to the first one');
ok(/Nothing to save/.test(post({ action: 'teamsMailSave', kind: 'x', text: 'a' }).error) && /too long/.test(post({ action: 'teamsMailSave', kind: 'win', text: 'a'.repeat(4001) }).error) && post({ action: 'teamsMailSave', kind: 'win', text: 'a', viewAs: 'management' }).error, 'unknown, too long, or management: refused');
post({ action: 'teamsDataSent', kind: 'ticket', list: [d.teams[1]] }); post({ action: 'teamsDataSent', kind: 'win', list: [d.teams[0]] }); d = post({ action: 'teamsData' });
ok(d.teams[1].sent.ticket.times === 1 && !d.teams[0].sent.ticket && d.teams[0].sent.win.times === 1 && !d.teams[0].sent.thanks, 'who got which email is remembered');
// ---- the Feedback tab
{ const { props, Sheet, newBook, run } = await import('./sheets-mock.mjs'), FH = ['Timestamp', 'Schedule Adherence: on time', 'Issue Resolution: solved', 'Overall Experience: all', 'Any suggestions?', 'Your name'];
  const f = (name, rows) => { const b = newBook(name); b.s.push(new Sheet('Form Responses 1', [FH, ...rows])); return b; }, set = o => { props['settings:fintech'] = JSON.stringify({ ...JSON.parse(props['settings:fintech']), ...o }); };
  ok(post({ action: 'feedback' }).ok && !post({ action: 'feedback' }).linked, 'feedback: nothing linked yet');
  const now = f('2027 Arab FinTech Challenge - Participants Feedback (Responses)', []), old = f('Arab FinTech 26 - Participants feedback  (Responses)', [['x', 5, 'Yes', 5, 'secret words', 'Sami'], ['x', 4, 'Maybe', 5, '', 'Rana'], ['', '', '', '', '', '']]); set({ teamsSurveySheet: now.getUrl(), teamsSurveyLast: old.getUrl() });
  let q = post({ action: 'feedback' }); ok(q.seasons.length === 1 && q.seasons[0].year === 2026 && q.seasons[0].answers === 2 && q.seasons[0].questions.length === 3 && q.seasons[0].questions[0].scale.join() === '0,0,0,1,1' && q.seasons[0].questions[1].choice.maybe === 1, 'the last edition is shown while the new one is empty');
  ok(!/secret|Sami|Rana|suggest/.test(JSON.stringify(q)), 'nothing written, and no name, leaves the sheet'); now.s[0].rows.push(['x', 3, 'No', 4, '1 word', 'A']); q = post({ action: 'feedback' });
  ok(q.seasons.map(x => x.year).join() === '2027,2026' && q.seasons[0].questions.length === 3, 'the new edition comes first'); run("openIds_ = function () { return ['fintech']; }"); const mg = post({ action: 'feedback', viewAs: 'management' }); ok(mg.seasons?.length === 2 && post({ action: 'feedback', id: 'iot-eg' }).error, 'management sees it too; only this project has it ' + (mg.error || '')); run("openIds_ = function () { return ['iot-eg']; }"); }
{ globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} }); globalThis.document = { addEventListener() {}, documentElement: { classList: { add() {}, toggle() {}, contains: () => false }, dataset: {} }, querySelector: () => null, body: null }; globalThis.location = { hash: '', search: '', hostname: 'x' }; let M; try { M = await import('../src/pages/teamsmails.js'); } catch (e) { console.log('skip  the email texts need a browser: ' + e.message.slice(0, 80)); }
  if (M) { const all = M.FINALS.map(f => f.subject + f.text).join(''); ok(M.FINALS.length === 6 && !/[\u0600-\u06FF]/.test(all), 'six emails, English only');
    const t = M.fill(M.FINALS[0].text, { 'team name': 'A & B', 'form link': 'https://forms.gle/x', year: '2027' }), h = M.textHtml(t); ok(/>Open the form<\/a>/.test(h) && /A &amp; B/.test(h) && M.missing(t).join() === '[place],[date],[deadline],[covered members]', 'names and links are filled, the rest is asked for: ' + M.missing(t).join());
    ok(M.covered({ country: 'Egypt' }) === 'two members' && M.covered({ country: 'Jordan' }) === 'one member', 'one traveler, two for Egypt');
    ok(/<ol/.test(M.textHtml('1. a\n2. b')) && !/<script/.test(M.textHtml('<script>x</script>')), 'lists, and nothing typed becomes code'); } }
ok(post({ action: 'teamsData', viewAs: 'management' }).error && /no teams data/.test(post({ action: 'teamsData', id: 'iot-eg' }).error), 'the team only, and only for this project');
const F = () => book.tr.s[0].rows; let u = post({ action: 'teamsTravel' }); ok(u.ok && u.added === 4 && F().length === 9 && F()[6][3] === 'Rana Sample Two' && /1abcdefgh/.test(F()[5][2]), 'flights & rooms: four people, the passport name, the logo ' + (u.error || ''));
F()[5][4] = 'MS 703'; ok(post({ action: 'teamsTravel' }).added === 0 && F()[5][4] === 'MS 703', 'pressed again: nothing twice, the flight number stays');
F().splice(7, 1); const an = book.s.find(s => s.name === 'Form Responses 1').rows; an.push([...an[1]]); an.at(-1)[12] = 'Rana Sample Two Hassan'; u = post({ action: 'teamsTravel' }); ok(u.added === 0 && u.fixed === 1 && F()[6][3] === 'Rana Sample Two Hassan' && F().length === 8, 'a corrected name is corrected; a deleted row stays deleted');
book.setName('2099 Arab FinTech'); d = post({ action: 'teamsData' }); ok(d.notYet === 2099 && !d.waiting.length && d.answered === 2, 'a form of a later season never asks this season\'s teams');
book.s.find(s => s.name === 'Passport check').name = 'x'; ok(/two tabs/.test(post({ action: 'teamsData' }).error), 'a missing tab gives a clear message');
{ const me = v => { wipe(); return JSON.parse(g.doPost({ postData: { contents: JSON.stringify({ action: 'me', viewAs: v }) } })).season; }; const a = me().fintech, m = (me('management') || {}).fintech || {}; ok(a && a.teamsForm && a.teamsSheet && a.teamsTravel && !m.teamsSheet && !m.teamsTravel, 'every admin device gets the three links; management does not'); }
