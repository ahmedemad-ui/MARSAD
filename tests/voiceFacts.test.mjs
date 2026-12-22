// The voice checklist: every number the voice gets is the number the screen shows.  node tests/voiceFacts.test.mjs
import { createRequire } from 'module';
import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { PROJECTS } = await import('../src/data/projects.js');
const { metrics, approvedOf, daysSinceOpen, govRows, afterData, beforeAfter } = await import('../src/lib/insight.js');
const { orgRanking, orgTakeaway } = await import('../src/lib/orgs.js');
const { projectFacts, homeFacts } = await import('../src/lib/voiceFacts.js');
const require = createRequire(import.meta.url);
const tmp = path.join(os.tmpdir(), 'marsad-code-vf.cjs');
fs.copyFileSync(fileURLToPath(new URL('../apps-script/Code.gs', import.meta.url)), tmp);
const B = require(tmp);
const ok = (cond, msg) => { if (!cond) { console.error('FAIL', msg); process.exitCode = 1; } else console.log('ok  ', msg); };
const byId = id => PROJECTS.find(p => p.id === id);
const deep = (o, f, at = '') => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) deep(v, f, at + '.' + k); else f(o, at); };

// ---- an idea project with filtration and governorates (Egypt AI & IoT shape) ----
const iso = d => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
const T = (i, o) => ({ key: 'k' + i, team: 'Team ' + i, supervisor: 'Sup ' + i, phone: '+20 100 000 00' + i, email: `s${i}@school.edu.eg`, paid: true, date: iso(i % 9), stage: 'Registered', girls: 1, boys: 2, people: 3, ...o });
const teams = [
  T(1, { governorate: 'Cairo', level: 'GP', stage: 'Approved' }), T(2, { governorate: 'Cairo', level: 'STEM', stage: 'Approved' }),
  T(3, { governorate: 'Giza', level: 'STEM' }), T(4, { governorate: 'Giza', level: 'GP', stage: 'Approved' }),
  T(5, { governorate: 'Alexandria', level: 'STEM', stage: 'Approved' }), T(6, { governorate: 'Needs review', level: 'GP' }),
  T(7, { governorate: '', level: 'STEM' }), T(8, { governorate: 'Aswan', level: 'GP', stage: 'Approved' })
];
const count = f => teams.reduce((m, t) => { const k = f(t); if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
const iot = { teams: teams.length, weekNew: 5, prevWeekNew: 2, byLevel: count(t => t.level), byGovernorate: count(t => t.governorate || 'Needs review'), byDay: count(t => t.date),
  people: 24, girls: 8, boys: 16, girlsPct: 33, boysPct: 67, duplicates: 2, hiddenTests: 3, funnel: [{ stage: 'Registered', n: 8 }, { stage: 'Approved', n: 5 }],
  lists: { teams }, questions: { week: 4, total: 9, waiting: 2, replied: 7 }, dataIssues: { id: 2, name: 1, email: 0, people: 3, teams: 2 } };
const P = byId('iot-eg'), F = projectFacts(P, iot), m = metrics(P, iot);
ok(F.overview.teams === m.v && m.v === 8, 'Overview teams = screen (8)');
ok(F.overview.girls_boys.girls === 8 && F.overview.girls_boys.boys === 16 && F.overview.girls_boys.girls_percent === m.girlsPct, 'girls and boys = screen');
ok(F.overview.levels.GP.teams === 4 && F.overview.levels.STEM.teams === 4, 'GP and STEM = screen');
const gsum = Object.values(F.overview.governorates.rows).reduce((n, x) => n + (typeof x === 'number' ? x : x.total), 0);
ok(gsum === 8, 'governorate rows add up to all teams, incl. Needs review (' + gsum + ')');
ok(F.overview.governorates.rows['Not clear yet (needs review)'].total === 2, 'Needs review row = 2 (empty and "Needs review")');
ok(F.overview.governorates.governorates_count === govRows(teams).filter(([k]) => k !== 'Needs review').length, 'governorates count = screen');
const days = daysSinceOpen(P, iot), ps = Object.values(F.overview.speed.per_day).reduce((a, b) => a + b, 0);
ok(ps === days.reduce((a, d) => a + d[1], 0), 'pace per day = screen bars');
ok(F.overview.passed_filtration.passed === 5 && F.overview.passed_filtration.percent === 63, 'passed filtration 5 of 8 (63%)');
ok(F.after_filtration.summary.passed === approvedOf(iot).length, 'After filtration passed = screen');
const ba = beforeAfter(iot);
ok(F.after_filtration.before_after.teams.before === ba.before.teams && F.after_filtration.before_after.teams.after === ba.after.teams, 'before/after = screen');
ok(F.after_filtration.same_overview_on_approved_teams.teams === afterData(iot).teams, 'After filtration overview = screen');
ok(F.after_filtration.cleaned_and_flagged.duplicates_removed === 2 && F.after_filtration.cleaned_and_flagged.test_registrations_hidden === 3, 'duplicates and hidden tests');
ok(F.more_details.website_messages.waiting === 2, 'More details: website messages waiting');
ok(F.more_details.who_to_call.data_issues.national_id_wrong_or_missing.count === 2, 'More details: data issues');

// ---- viewer (Overview only): no More details, no names, mobiles or emails ----
const V = projectFacts(P, iot, { viewer: true });
ok(!V.more_details, 'viewer gets no More details');
let leak = ''; deep(V, (x, at) => { if (typeof x === 'string' && (/@|\+20[\d\s]{7,}|Sup \d|Team \d/.test(x))) leak = at + '=' + x; });
ok(!leak, 'viewer facts carry no names, mobiles or emails' + (leak ? ' (' + leak + ')' : ''));

// ---- a robotics project from the real backend summary (SeaPerch) ----
const R = (o) => ({ 'Order ID': '21', 'Full name': 'Sup', Phone: '+20 10 0', Email: 'a@gmail.com', 'Which kit?': '', 'Team Name': 'A', 'School or organisation': 'X', Organisation: 'X', 'Competition class': 'Open Class', Country: 'Egypt', 'State/Province': 'Cairo', City: '', 'Do you need a SeaPerch kit?': 'Yes', Date: '03/12/2026', Status: 'completed', Amount: '22680.00', ...o });
const rows = [R({ 'Order ID': '2117', 'Team Name': 'Yurts' }), R({ 'Order ID': '2118', 'Team Name': 'Owls', 'Competition class': 'Middle School Class', Amount: '24300.00' }), R({ 'Team Name': 'Sharks', Status: 'pending', Amount: '', 'Order ID': '' })];
const sp = B.summarize_(rows, [], { ...B.PRESETS['seaperch-na'], hideTests: true }, new Date(2026, 11, 3, 22), []);
const S = projectFacts(byId('seaperch-na'), sp);
ok(S.overview.teams === sp.teams && sp.teams === 2, 'SeaPerch paid teams = backend (2)');
ok(S.overview.registered_not_paid === sp.pending && sp.pending === 1, 'SeaPerch registered not paid = 1');
ok(/no filtration stage/.test(S.after_filtration.note), 'robotics: says no filtration stage instead of 0');
ok(S.more_details.income.amount === Math.round(sp.income), 'SeaPerch income = backend');

// ---- Home ----
const H = homeFacts([P, byId('seaperch-na')], { 'iot-eg': iot, 'seaperch-na': sp });
ok(H.season_total_teams === H.live.reduce((n, r) => n + (typeof r.teams === 'number' ? r.teams : 0), 0), 'Home season total = sum of open projects');
ok(H.this_week_focus.length <= 3, 'Home focus: three actions at most');

// ---- Top-10 universities / schools ranking & takeaway ----
const manyOrgs = Array.from({ length: 13 }, (_, i) => [
  { key: 'o' + i + 'a', paid: true, level: 'GP', org: i === 0 ? 'جامعة المنصورة' : `University ${i + 1}`, governorate: 'Cairo' },
  ...(i === 0 ? [{ key: 'o0b', paid: true, level: 'GP', org: 'Mansoura Univ', governorate: 'Cairo' }] : [])
]).flat();
const rank = orgRanking(manyOrgs, 'GP');
ok(rank.top10.length === 10 && rank.restCount === 3 && rank.restTeams === 3 && rank.top10[0].name === 'Mansoura University' && rank.top10[0].gov === 'Dakahlia' && rank.top10[0].n === 2, 'orgRanking caps top 10, merges Mansoura variants, tracks rest');
ok(/Mansoura University/.test(orgTakeaway(rank, 'universities')) && /top 10 universities brought/.test(orgTakeaway(rank, 'universities')), 'orgTakeaway formats clean summary');
