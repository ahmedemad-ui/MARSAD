// Runs the pure part of the backend on rows shaped like the SeaPerch sheet.  node tests/summarize.test.mjs
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
fs.copyFileSync(new URL('../apps-script/Code.gs', import.meta.url), '/tmp/marsad-code.cjs');
const { summarize_, PRESETS } = require('/tmp/marsad-code.cjs');
const c = { ...PRESETS['seaperch-na'] };
const T = (o) => ({ 'Team Name': 'A', 'School or organisation': 'X', Organisation: 'X', 'Competition class': 'Open Class', Country: 'Egypt', 'State/Province': '', City: '', 'Do you need a SeaPerch kit?': 'Yes', Date: '03/12/2026', Status: 'completed', Amount: '22680.00', Email: 'a@gmail.com', ...o });
const teams = [
  T({ 'Team Name': 'Yurts', 'School or organisation': 'Test', 'State/Province': 'الإسكندرية', City: 'Alexandria' }),
  T({ 'Team Name': 'NISYGs', 'Competition class': 'Middle School Class', 'State/Province': 'Andaman and Nicobar Islands', City: 'Alexandria' }),
  T({ 'Team Name': 'Sharks', 'Competition class': 'High School Class', 'State/Province': 'Cairo', Status: 'pending', Amount: '' }),
  T({ 'Team Name': 'Owls', 'State/Province': 'الجيزة', Email: 'it@gie.xyz', 'Do you need a SeaPerch kit?': 'No', Date: '20/11/2026' })
];
const members = [{ 'Team Name': 'NISYGs', 'How many team members? (1–4)': '2', 'Member 1 Gender': 'Male', 'Member 2 Gender': 'Female' }];
const now = new Date(2026, 11, 3, 22);
const a = summarize_(teams, members, { ...c, hideTests: false }, now);
const b = summarize_(teams, members, { ...c, hideTests: true }, now);
const ok = (cond, msg) => { if (!cond) { console.error('FAIL', msg); process.exitCode = 1; } else console.log('ok  ', msg); };
ok(a.teams === 3 && a.pending === 1, 'paid teams 3, pending 1 (tests counted)');
ok(b.teams === 1 && b.hiddenTests === 2, 'hide tests: school "Test" and @gie.xyz removed');
ok(a.byTrack.Open === 2 && a.byTrack.Middle === 1, 'classes cleaned: ' + JSON.stringify(a.byTrack));
ok(a.byGovernorate.Alexandria === 2 && a.byGovernorate.Giza === 1, 'governorates from Arabic/English: ' + JSON.stringify(a.byGovernorate));
ok(a.girlsPct === 50 && a.people === 2, 'girls 50% of 2 people');
ok(a.income === 68040, 'income sums paid rows only: ' + a.income);
ok(a.weekNew === 2 && a.prevWeekNew === 1, 'this week 2, week before 1');
ok(a.kits['Needs a kit'] === 2 && a.kits['Has a kit'] === 1, 'kits ' + JSON.stringify(a.kits));
