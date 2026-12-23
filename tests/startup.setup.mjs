// Arab FinTech on the imitation of Google Sheets, prepared the way it will be done for real:
// generate the filtration sheet, type the partner's teams in their tab, then leave only the teams that passed.
import { Sheet, newBook, books, props, cache, g, run, load } from './sheets-mock.mjs';
import { HEAD, ROWS, PARTNERS, PASSED } from './startup-data.mjs';
load(['Code.gs', 'Analysis.gs', 'Orgs.gs', 'IdFix.gs', 'Startup.gs', 'Rules.gs', 'Nasa.gs', 'Filter.gs', 'TeamsData.gs', 'Session.gs']);
const T = "Startups' Application Responses";
export const reg = newBook('FinTech Challenge Database'); reg.s.push(new Sheet(T, [HEAD, ...ROWS.map(r => [...r])]));
const data = newBook('Data'); data.s.push(new Sheet('Kits', [['Project']])); props.DATA_SHEET = data.id; props.ADMINS = 'owner@gie.xyz';
run(`PRESETS['fintech'].sheet = '${reg.getUrl()}'; openIds_ = function () { return ['iot-eg']; };
  verify_ = function () { return { email: 'owner@gie.xyz' }; };
  roles_ = function (u, v) { u.admin = v !== 'management'; u.viewer = v === 'management'; u.owner = u.admin; u.superAdmin = u.admin; u.view = u.viewer ? 'management' : 'admin'; };`);
export const wipe = () => Object.keys(cache).forEach(k => delete cache[k]);
export const P = () => { wipe(); return run("project_('fintech')"); };
export const make = req => { wipe(); return run(`createFiltrationSheet_({ email: 'owner@gie.xyz' }, 'fintech', ${JSON.stringify(req || {})})`); };
export const book = () => books[JSON.parse(props['settings:fintech']).filSheet.match(/\/d\/([^/]+)/)[1]];
export const tab = n => book().s.find(s => s.name === n);
export const names = n => { const s = tab(n); return s ? s.rows.slice(1).map(r => r[0]).filter(Boolean) : null; };
export function addPartners() {
  const t = tab('Partner teams'), h = t.rows[0];
  PARTNERS.forEach(([d, n], i) => t.rows.push(h.map(c => c === 'Startup Name' ? n : c === 'Country' ? 'Egypt' : c === 'Stage of Development' ? 'MVP-Stage' : c === 'Submission Date' ? d : c === 'Member 1: Email Address' ? `partner${i}@example.com` : c === 'Member 1: Gender' ? (i % 2 ? 'Male' : 'Female') : '')));
}
export const keepPassed = () => { const t = tab('After filtration'); t.rows = t.rows.filter((r, i) => !i || PASSED.includes(r[0])); };
export { g, run };
