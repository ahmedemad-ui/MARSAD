// Runs the pure part of the backend on rows shaped like the SeaPerch sheet.  node tests/summarize.test.mjs
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
fs.copyFileSync(new URL('../apps-script/Code.gs', import.meta.url), '/tmp/marsad-code.cjs');
const B = require('/tmp/marsad-code.cjs');
const c = { ...B.PRESETS['seaperch-na'] };
const T = (o) => ({ 'Order ID': '21', 'Full name': 'Sup', Phone: '+20 10 0', Email: 'a@gmail.com', 'Which kit?': '', 'Team Name': 'A', 'School or organisation': 'X', Organisation: 'X', 'Competition class': 'Open Class', Country: 'Egypt', 'State/Province': '', City: '', 'Do you need a SeaPerch kit?': 'Yes', Date: '03/12/2026', Status: 'completed', Amount: '22680.00', ...o });
const teams = [
  T({ 'Order ID': '2117', 'Team Name': 'Yurts', 'School or organisation': 'Test', 'State/Province': 'الإسكندرية', City: 'Alexandria' }),
  T({ 'Order ID': '2118', 'Team Name': 'NISYGs', 'Competition class': 'Middle School Class', 'State/Province': 'Andaman and Nicobar Islands', City: 'Alexandria', Amount: '24300.00' }),
  T({ 'Team Name': 'Sharks', 'Competition class': 'High School Class', 'State/Province': 'Cairo', Status: 'pending', Amount: '', 'Order ID': '' }),
  T({ 'Order ID': '2120', 'Team Name': 'Voucher', 'Competition class': 'Open Class', Amount: '0.00', 'Do you need a SeaPerch kit?': 'No', Date: '01/01/2026' }),
  T({ 'Order ID': '2121', 'Team Name': 'Owls', 'State/Province': 'الجيزة', Email: 'it@gie.xyz', Amount: '21060.00', Date: '20/11/2026' })
];
const members = [{ 'Team Name': 'NISYGs', 'How many team members? (1–4)': '2', 'Member 1 Gender': 'Male', 'Member 2 Gender': 'Female' }];
const contacts = [{ Date: '03/12/2026', 'Your Name': 'Mona', Email: 'm@x.com', Message: 'When does it open?' }, { Date: '02/12/2026' }, { Date: '20/11/2026' }];
const now = new Date(2026, 11, 3, 22);
const a = B.summarize_(teams, members, { ...c, hideTests: false }, now, contacts);
const b = B.summarize_(teams, members, { ...c, hideTests: true }, now, contacts);
const ok = (cond, msg) => { if (!cond) { console.error('FAIL', msg); process.exitCode = 1; } else console.log('ok  ', msg); };
ok(a.teams === 4 && a.pending === 1, 'paid = has order ID (voucher with 0 counts): 4 paid, 1 pending');
ok(b.teams === 2 && b.hiddenTests === 2, 'hide tests: school "Test" and @gie.xyz removed');
ok(a.byTrack.Open === 3 && a.byTrack.Middle === 1, 'classes cleaned: ' + JSON.stringify(a.byTrack));
ok(a.byGovernorate.Alexandria === 2 && a.byGovernorate.Giza === 1, 'governorates from Arabic/English: ' + JSON.stringify(a.byGovernorate));
ok(a.girlsPct === 50 && a.people === 2, 'girls 50% of 2 people');
ok(a.weekNew === 2 && a.prevWeekNew === 1, 'this week 2, week before 1');
ok(a.kits['Kit without battery'] === 1 && a.kits['Full kit'] === 1 && a.kits['Drive pack'] === 1 && a.kits['Has a kit'] === 1, 'kit type from amount at 54 EGP/USD: ' + JSON.stringify(a.kits));
ok(a.questions.total === 3 && a.questions.today === 1 && a.lists.questions[0].name === 'Mona', 'questions + contact list');
ok(a.lists.teams.filter(t => t.paid && !t.members).length === 3, '3 paid teams without member names');
ok(a.target === 45 && a.lastYear === 35, 'target 45, last year 35');
B.applyShipping_(a, { '2117': { shipped: true, on: '2026-12-05' } });
ok(a.kitShipping.need === 3 && a.kitShipping.shipped === 1 && a.kitShipping.left === 2, 'kit shipping: 3 needed, 1 shipped, 2 left');
const v = B.forUser_(a, { viewer: true });
ok(v.limited && v.income === undefined && v.kits === undefined && !('phone' in v.lists.teams[0]) && v.lists.questions.length === 0, 'overview-only: no money, kits, contacts');
ok(B.forUser_(a, { viewer: false }).lists.teams[0].phone, 'team members still see contacts');
const html = B.reportHtml_('seaperch-na', a, 'details');
ok(/Kits not shipped yet/.test(html) && !/2117</.test(html), 'details report lists kits left to ship');

// Idea competition: approved = in the after-filtration sheet; kits only for approved teams (Fanni Mobtaker)
const f = { ...B.PRESETS['fanni'], team: 'Team', join: 'Email', stage: 'Result', supervisor: 'Name', phone: 'Phone', email: ['Email'], date: 'Date' };
const fr = [{ Team: 'A', Email: 'a@x.com', Date: '03/12/2026' }, { Team: 'B', Email: 'b@x.com', Date: '03/12/2026' }, { Team: 'C', Email: 'c@x.com', Date: '03/12/2026' }, { Team: 'D', Email: 'd@x.com', Date: '02/12/2026' }];
const fil = [{ Email: 'B@x.com ', Result: '' }, { Email: 'c@x.com', Result: 'Semi-final' }];
const fa = B.summarize_(fr, [], f, now, null, fil);
ok(fa.teams === 4 && fa.pending === 0, 'ideas: every registration counts (no payment)');
ok(JSON.stringify(fa.funnel.map(x => x.n)) === '[4,2,1,0,0]', 'funnel registered 4 → approved (in filtration sheet) 2 → semi-final 1: ' + JSON.stringify(fa.funnel));
B.applyShipping_(fa, {});
ok(fa.kitShipping.need === 2 && fa.kits.Kit === 2, 'Fanni kits only for teams in the filtration sheet: ' + JSON.stringify(fa.kits));
