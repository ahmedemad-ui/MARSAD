// NASA (one row per person, three years in one tab) and UAE AI & IoT (one tab per track) on the imitation of Google Sheets.
// All names are made up. The shapes and the odd values are the ones seen in the real sheets.
import { Sheet, newBook, books, props, cache, g, run, load } from './sheets-mock.mjs';
load(['Code.gs', 'Analysis.gs', 'Orgs.gs', 'IdFix.gs', 'Startup.gs', 'Rules.gs', 'Nasa.gs', 'Filter.gs', 'TeamsData.gs', 'Session.gs']);
const data = newBook('Data'); data.s.push(new Sheet('Kits', [['Project']])); props.DATA_SHEET = data.id; props.ADMINS = 'owner@gie.xyz';
// ---- NASA
export const NH = ['Year', 'Project ', 'Name', 'Email', 'Location', 'City', 'Parent/Guardian Name', 'Parent/Guardian Email', 'Team Name'];
let k = 0; const P1 = (y, city, team, n) => Array.from({ length: n }, () => [y, 'NASA Space Apps', 'Person ' + ++k, `n${k}@example.com`, 'United Arab Emirates', city, 'Parent ' + k, `parent${k}@example.com`, team]);
export const plan = { Dubai: [137, 246, 553], Sharjah: [49, 92, 208], 'Al-ain': [29, 27, 99], Muscat: [25, 93, 146] };
const rows26 = Object.entries(plan).flatMap(([c, [teams, none, all]]) => { const out = P1(2026, c, 'N/A', none); let left = all - none;
  for (let i = 0; i < teams; i++) { const n = i === teams - 1 ? left : Math.min(6, Math.max(1, Math.round(left / (teams - i)))); left -= n; out.push(...P1(2026, i % 3 ? c : c.toLowerCase(), i % 2 ? `${c} team ${i}` : ` ${c.toUpperCase()}  Team ${i}`, n)); } return out; });
rows26[300][8] = String(rows26[300][8]).toUpperCase();
export const nasa = newBook('NASA database'); nasa.s.push(new Sheet('Data base', [NH, ...P1(2024, 'Dubai', 'Old A', 4), ...rows26, ...P1(2025, 'Muscat', 'Old B', 3)]));
// ---- UAE AI & IoT
const M = i => [`Member ${i}: Full name in English|name-${i}`, `Member ${i}: Email Address|email-${i}`, `Member ${i}: Mobile Phone|phone-${i}`, `Member ${i}: Gender|select-${i}`];
export const GH = ['Date|hidden-1', 'Time|hidden-2', 'University/Institution|text-1', 'Faculty/College|text-2', 'Emirate|select-7', 'Graduation Project Title|text-4', 'Project Description in English|textarea-5', 'Supervisor Name|name-1', 'Supervisor Email Address|email-1', 'Number of Team Members|number-1', ...M(1), ...M(2)];
export const SH = ['Date|hidden-1', 'Time|hidden-2', 'Submission ID|hidden-3', 'Startup Name|text-1', 'Website|url-6', 'City|text-3', 'What is your solution?|textarea-6', 'Stage of Development|select-17', 'Number of Team Members|number-1', ...M(1), ...M(2)];
const EM = ['Abu Dhabi', 'Dubai', 'Sharjah', 'Umm Al Quwain', 'Ras Al Khaimah', 'Ajman'];
const day = i => { const d = new Date(Date.UTC(2026, 9, 5 + Math.floor(i * 1.45))); return [d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCFullYear()].map(x => String(x).padStart(2, '0')).join('/'); };
const two = i => ['Leader ' + i, `l${i}@example.com`, '+97150' + (1e6 + i), i % 3 ? 'Male' : 'Female', 'Second ' + i, `s${i}@example.com`, '', i % 2 ? 'Female' : 'Male'];
export const gp = i => [day(i), '9:00 am', 'University ' + i % 9, 'Engineering', EM[i * 7 % 13 % 6], 'AI project ' + i, 'A smart sensor system', 'Dr ' + i, `dr${i}@example.com`, '2', ...two(i)];
const CITY = ['Dubai', 'abudhabi', 'alain,auh', 'العين', 'Sharjah, UAE', 'Cairo', 'Helsinki', ''];
export const su = i => [day(i), '9:00 am', String(i), 'Startup ' + i, 'https://s.com', CITY[i % 8], 'AI platform', ['MVP', 'Idea', 'Seed'][i % 3] + '-Stage', '2', ...two(100 + i)];
export const uae = newBook('UAE AI & IoT Challenge Database');
const gieRow = gp(60); gieRow[5] = '2'; gieRow[11] = 'someone@gie.xyz'; const twice = gp(3); twice[0] = '20/12/2026';
uae.s.push(new Sheet('UAE Graduation Projects Submissions', [GH, gieRow, ...Array.from({ length: 53 }, (_, i) => gp(i)), twice]), new Sheet('UAE High School Submissions', []), new Sheet('UAE Startups Submissions', [SH, ...Array.from({ length: 50 }, (_, i) => su(i))]));
run(`PRESETS['nasa'].sheet = '${nasa.getUrl()}'; PRESETS['iot-ae'].sheet = '${uae.getUrl()}'; openIds_ = function () { return ['iot-eg', 'nasa', 'iot-ae']; };
  verify_ = function () { return { email: 'owner@gie.xyz' }; };
  roles_ = function (u, v) { u.admin = v !== 'management'; u.viewer = v === 'management'; u.owner = u.admin; u.superAdmin = u.admin; u.view = u.viewer ? 'management' : 'admin'; };`);
export const wipe = () => Object.keys(cache).forEach(x => delete cache[x]);
export const P = id => { wipe(); return run(`SS_MEMO_ = {}; project_('${id}')`); };
export const setting = (id, s) => { props['settings:' + id] = JSON.stringify({ ...(JSON.parse(props['settings:' + id] || '{}')), ...s }); };
export const post = b => { wipe(); return JSON.parse(g.doPost({ postData: { contents: JSON.stringify({ idToken: 'x', ...b }) } })); };
export { g, run, props, books, newBook, Sheet };
