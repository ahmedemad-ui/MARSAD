// Runs the pure part of the backend on rows shaped like the SeaPerch sheet.  node tests/summarize.test.mjs
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const tmp = path.join(os.tmpdir(), 'marsad-code.cjs');
fs.copyFileSync(fileURLToPath(new URL('../apps-script/Code.gs', import.meta.url)), tmp);
const B = require(tmp);
const c = { ...B.PRESETS['seaperch-na'] };
const T = (o) => ({ 'Order ID': '21', 'Full name': 'Sup', Phone: '+20 10 0', Email: 'a@gmail.com', 'Which kit?': '', 'Team Name': 'A', 'School or organisation': 'X', Organisation: 'X', 'Competition class': 'Open Class', Country: 'Egypt', 'State/Province': '', City: '', 'Do you need a SeaPerch kit?': 'Yes', Date: '03/12/2026', Status: 'completed', Amount: '22680.00', ...o });
const teams = [
  T({ 'Order ID': '2117', 'Team Name': 'Yurts', 'School or organisation': 'Test', 'State/Province': 'الإسكندرية', City: 'Alexandria' }),
  T({ 'Order ID': '2118', 'Team Name': 'NISYGs', 'Competition class': 'Middle School Class', 'State/Province': 'Andaman and Nicobar Islands', City: 'Alexandria', Amount: '24300.00' }),
  T({ 'Team Name': 'Sharks', 'Competition class': 'High School Class', 'State/Province': 'Cairo', Status: 'pending', Amount: '', 'Order ID': '' }),
  T({ 'Team Name': '3omda - test', 'Competition class': 'Open Class', 'State/Province': 'Cairo', Status: 'ordered', Amount: '10000.00', 'Order ID': 'Ordered' }),
  T({ 'Order ID': '2120', 'Team Name': 'Voucher', 'Competition class': 'Open Class', Amount: '0.00', 'Do you need a SeaPerch kit?': 'No', Date: '01/01/2026' }),
  T({ 'Order ID': '2121', 'Team Name': 'Owls', 'State/Province': 'الجيزة', Email: 'it@gie.xyz', Amount: '21060.00', Date: '20/11/2026' })
];
const members = [{ 'Team Name': 'NISYGs', 'How many team members? (1–4)': '2', 'Member 1 Gender': 'Male', 'Member 2 Gender': 'Female' }];
const contacts = [{ Date: '03/12/2026', 'Your Name': 'Mona', Email: 'm@x.com', Message: 'When does it open?' }, { Date: '02/12/2026' }, { Date: '20/11/2026' }];
const now = new Date(2026, 11, 3, 22);
const a = B.summarize_(teams, members, { ...c, hideTests: false }, now, contacts);
const b = B.summarize_(teams, members, { ...c, hideTests: true }, now, contacts);
const ok = (cond, msg) => { if (!cond) { console.error('FAIL', msg); process.exitCode = 1; } else console.log('ok  ', msg); };
ok(a.teams === 4 && a.pending === 2, 'paid = numeric order ID only ("Ordered" is pending, voucher 0 counts): 4 paid, 2 pending');
ok(b.teams === 2 && b.hiddenTests === 3, 'hide tests: school "Test", "3omda - test", and @gie.xyz removed');
ok(a.byTrack.Open === 3 && a.byTrack.Middle === 1, 'classes cleaned: ' + JSON.stringify(a.byTrack));
ok(a.byGovernorate.Alexandria === 2 && a.byGovernorate.Giza === 1, 'governorates from Arabic/English: ' + JSON.stringify(a.byGovernorate));
ok(a.girlsPct === 50 && a.people === 2, 'girls 50% of 2 people');
ok(a.boys === 1 && a.boysPct === 50, 'boys counted too: ' + a.boys + ' (' + a.boysPct + '%)');
ok(a.weekNew === 2 && a.prevWeekNew === 1, 'this week 2, week before 1');
ok(a.kits['Kit without battery'] === 1 && a.kits['Full kit'] === 1 && a.kits['Drive pack'] === 1 && a.kits['No kit'] === 1, 'kit type + No kit counted: ' + JSON.stringify(a.kits));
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

// Idea competition: approved = matched FOR SURE to the after-filtration sheet (two details must agree)
const f = { ...B.PRESETS['fanni'], team: 'Team', email: ['Email'], member1Email: 'M1', stage: 'Result', supervisor: 'Name', phone: 'Phone', date: 'Date' };
const fr = [
  { Team: 'Nile Bots', Email: 'a@x.com', M1: 'a1@x.com', Date: '03/12/2026' },
  { Team: 'فريق الأمل', Email: 'b@x.com', M1: 'b1@x.com', Date: '03/12/2026' },
  { Team: 'Sky', Email: 'c@x.com', M1: 'c1@x.com', Date: '03/12/2026' },
  { Team: 'Sky', Email: 'd@x.com', M1: 'd1@x.com', Date: '02/12/2026' },
  { Team: 'Volt', Email: 'e@x.com', M1: 'e1@x.com', Date: '02/12/2026' }];
const fil = [
  { Team: 'NILE  BOTS!', Email: 'A@x.com ', M1: 'a1@x.com', Result: '' },      // 3 of 3 → sure
  { Team: 'الامل', Email: 'b@x.com', M1: '', Result: 'Semi-final' },            // name (Arabic spelling) + email → sure
  { Team: 'Sky', Email: '', M1: '' },                                            // only the name, two teams called Sky → review
  { Team: 'Volt', Email: 'zz@x.com', M1: 'e1@x.com' },                           // two agree but the email differs → review
  { Team: 'Ghost', Email: 'g@x.com', M1: 'g1@x.com' }];                          // nobody → not found
const fa = B.summarize_(fr, [], f, now, null, fil);
ok(fa.matching.sure === 2 && fa.matching.review === 2 && fa.matching.notFound === 1, 'matching: 2 sure, 2 to review, 1 not found ' + JSON.stringify(fa.matching));
ok(JSON.stringify(fa.funnel.map(x => x.n)) === '[5,2,1,0,0]', 'only sure matches count as approved: ' + JSON.stringify(fa.funnel.map(x => x.n)));
ok(/equally/.test(fa.lists.review[0].reason) && /differ/.test(fa.lists.review[1].reason), 'review reasons: ' + fa.lists.review.map(r => r.reason).join(' / '));
B.applyShipping_(fa, {});
ok(fa.kitShipping.need === 2, 'Fanni kits only for surely-approved teams');
// the team confirms "Volt" is the same team → it counts
const fb = B.summarize_(fr, [], { ...f, confirmed: { [fa.lists.review[1].id]: 'Volt' } }, now, null, fil);
ok(fb.matching.sure === 3 && fb.funnel[1].n === 3, 'after the team confirms a match, it counts');
ok(B.forUser_(fa, { viewer: true }).matching === undefined, 'overview-only people do not get matching details');

// ---- Deep Tech / AI & IoT: idea forms, no payment, STEM vs GP, duplicates keep latest, auto-filtration ----
{
  const rowsI = [
    { 'Team Name': 'Nova', Email: 'n@x.com', 'School or University': 'University', 'Graduation Year': '2027', School: 'Cairo University', Idea: 'Smart AI medical diagnosis using deep learning', Governorate: 'Cairo', Date: '01/12/2026', 'Member 1 Gender': 'Female', 'Member 2 Gender': 'Male' },
    { 'Team Name': 'nova ', Email: 'N@x.com', 'School or University': 'University', 'Graduation Year': '2027', School: 'Cairo University', Idea: 'AI medical imaging assistant', Governorate: 'Cairo', Date: '03/12/2026', 'Member 1 Gender': 'Female', 'Member 2 Gender': 'Male' },
    { 'Team Name': 'Stem Stars', Email: 's@x.com', 'School or University': 'School', School: 'ستيم العبور', Idea: 'IoT smart irrigation sensor', Governorate: 'الجيزة', Date: '02/12/2026', 'Member 1 Gender': 'أنثى' },
    { 'Team Name': 'Plain School', Email: 'p@x.com', 'School or University': 'School', School: 'Al Salam Language School', Idea: 'AI robot', Governorate: 'Cairo', Date: '02/12/2026' },
    { 'Team Name': 'Junior GP', Email: 'j@x.com', 'School or University': 'University', 'Graduation Year': '2029', School: 'Ain Shams', Idea: 'AI drone', Governorate: 'Cairo', Date: '02/12/2026' }
  ];
  const ci = B.autoCols_(Object.keys(rowsI[0]), { ...B.PRESETS['deeptech'] });
  const d = B.summarize_(rowsI, [], ci, now, null, null);
  ok(d.teams === 4 && d.duplicates === 1, 'idea form: duplicate kept latest, 4 unique teams');
  ok(d.lists.teams[0].date === '2026-12-03', 'dedupe kept latest submission date (2026-12-03)');
  ok(d.byLevel.GP === 2 && d.byLevel.STEM === 2, 'STEM / GP from school-or-university column: ' + JSON.stringify(d.byLevel));
  ok(d.autoFiltration && d.autoFiltration.counts.passed === 2 && d.autoFiltration.counts.nonStem === 1 && d.autoFiltration.counts.notGrad2027 === 1, 'auto-filtration counts: ' + JSON.stringify(d.autoFiltration.counts));
  ok(d.girls === 2 && d.people === 3, 'girls from the team row genders: ' + d.girls + '/' + d.people);
  { const two = [{ ...rowsI[2], 'Member 2 Gender': 'Male' }, { ...rowsI[2], Email: 'other@x.com', 'Member 2 Gender': '' }], e = B.summarize_(two, [], { ...ci }, now, null, null);
    ok(e.teams === 2 && e.people === 3 && e.lists.teams.map(t => t.people).join() === '2,1' && e.lists.teams.reduce((n, t) => n + t.girls, 0) === e.girls, 'two teams with one name: each counts its own members'); }
  ok(d.target === 450 && d.targetRange.GP[1] === 300, 'target = low end of GP 250–300 + STEM 200–250');
  const pp = B.applyPipeline_(JSON.parse(JSON.stringify(a)), [{ Id: '1', 'Contact name': 'Ali', 'Team name': 'NISYGs', Teams: 1 }, { Id: '2', 'Contact name': 'Sara', 'Center name': 'Robo Center', Teams: 3 }]);
  ok(pp.promised === 3 && pp.pipeline[0].registered, 'pipeline: registered team drops out, 3 promised left');
}

// ---- Missing / wrong data in idea forms (national ID, full name, email) ----
{
  ok(B.nidProblem_('29003158800886') === '' && /13 digits/.test(B.nidProblem_('2900315880088')) && /repeated/.test(B.nidProblem_('00000000000000')) && /empty/.test(B.nidProblem_('')), 'national ID checks');
  ok(/birth date/.test(B.nidProblem_('29013328800886')) && /governorate code/.test(B.nidProblem_('29003159900886')) && B.nidProblem_('٢٩٠٠٣١٥٨٨٠٠٨٨٦') === '', 'national ID: date, governorate code, Arabic digits');
  ok(/2 of 3/.test(B.nameProblem_('Ahmed Emad', '')) && B.nameProblem_('', 'أحمد عماد فؤاد') === '', 'full name needs 3 names');
  ok(/not valid/.test(B.emailProblem_('ab.com')) && B.emailProblem_('a@b.com') === '', 'email check');
  const iss = B.dataIssues_([{ 'Team Name': 'X', 'Supervisor Name': 'Ola Ali Hassan', 'Supervisor Email Address': 'o@x.com', 'Supervisor Mobile Phone': '+20 10', 'Supervisor National ID Number': '123', 'Number of Team Members': '1',
    'Member 1: Full Name in English': 'Ali', 'Member 1: Email Address': '', 'Member 1: Mobile Phone': '+20 11', 'Member 1: National ID Number': '29003158800886',
    'Member 2: Full Name in English': '', 'Member 2: Email Address': '', 'Member 2: National ID Number': '' }], { team: 'Team Name' });
  ok(iss.length === 2 && iss[0].who === 'Supervisor' && iss[1].who === 'Member 1' && iss[1].supervisorPhone === '+20 10', 'one row per person, unused member slots skipped: ' + iss.map(x => x.who + ':' + x.problems.join('/')).join(' | '));
}

// ---- Institution (university / school) name merging & governorate of the institution itself ----
{
  const m1 = B.normOrgRule_('Mansoura University', 'GP');
  const m2 = B.normOrgRule_('جامعة المنصورة', 'GP');
  const m3 = B.normOrgRule_('mansoura univ', 'GP');
  ok(m1.name === 'Mansoura University' && m2.name === 'Mansoura University' && m3.name === 'Mansoura University' && m1.gov === 'Dakahlia', 'GP Mansoura variants merge to Dakahlia');

  const s1 = B.normOrgRule_('Dakahlia STEM School', 'STEM');
  const s2 = B.normOrgRule_('STEM Dakahlia', 'STEM');
  const s3 = B.normOrgRule_('مدرسة المتفوقين بالدقهلية', 'STEM');
  ok(s1.name === 'STEM School Dakahlia' && s2.name === 'STEM School Dakahlia' && s3.name === 'STEM School Dakahlia' && s1.gov === 'Dakahlia', 'STEM Dakahlia variants merge to Dakahlia');

  ok(B.normOrgRule_('Suez Canal University', 'GP').gov === 'Ismailia', 'Suez Canal University sits in Ismailia');
  ok(B.normOrgRule_('Cairo University', 'GP').gov === 'Giza', 'Cairo University sits in Giza');

  // Student registered from Qalyubia attending STEM Fayoum -> institution gov is Fayoum (not Qalyubia)
  const fRows = [
    { 'Team Name': 'Fayoum Eagles', 'School or University': 'STEM School', 'School Name': 'STEM Fayoum', Governorate: 'Qalyubia', Email: 'fe@x.com', Date: '08/12/2026' }
  ];
  const cf = B.autoCols_(Object.keys(fRows[0]), { ...B.PRESETS['iot-eg'] });
  const fs = B.summarize_(fRows, [], cf, now, null, null);
  ok(fs.lists.teams[0].orgName === 'STEM School Fayoum' && fs.lists.teams[0].orgGov === 'Fayoum' && fs.lists.teams[0].governorate === 'Qalyubia', 'orgGov reflects school location (Fayoum), separate from student residence (Qalyubia)');

  const fv = B.forUser_(fs, { viewer: true });
  ok(fv.lists.teams[0].orgName === 'STEM School Fayoum' && fv.lists.teams[0].orgGov === 'Fayoum' && !('phone' in fv.lists.teams[0]) && !('email' in fv.lists.teams[0]), 'viewer receives orgName/orgGov without PII');
}
