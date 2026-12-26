// Talks to the Apps Script backend. Every call carries the Google ID token;
// the backend checks it is a company account, and what this person may see, before it returns any data.
import { CONFIG } from '../config.js';
import { idToken } from './auth.js';
import { PROJECTS } from '../data/projects.js';
import { statusOf } from './status.js';
import { getSettings, setSettings } from './store.js';

// Answers are kept in memory AND localStorage (SWR: stale-while-revalidate), so opening the app,
// returning Home, or switching projects shows at once, while live sheets always sync in the background.
const memo = new Map(), TTL = 30e3;
const SWR_PRE = 'marsad.swr.';
const mkey = k => (viewAs() || 'admin') + '|' + k;
function swrRead(key) {
  try {
    const raw = localStorage.getItem(SWR_PRE + key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function swrWrite(key, v) {
  try {
    const json = JSON.stringify({ t: Date.now(), v });
    if (json.length < 1800000) localStorage.setItem(SWR_PRE + key, json);
  } catch { /* quota full: keep memory cache only */ }
}
// The backend refreshes by itself every few minutes (and on Refresh data); every answer says when, for the line under the button.
const noteRefresh = (at, by) => { if (at) dispatchEvent(new CustomEvent('marsad:refreshed', { detail: { at, by } })); };
export function emitSync(state, detail = '') {
  dispatchEvent(new CustomEvent('marsad:sync', { detail: { state, detail, at: Date.now() } }));
}
function remember(k, fn, fresh = false) {
  const key = mkey(k), hit = memo.get(key);
  if (!fresh && hit && (hit.p || Date.now() - hit.t < TTL)) return hit.p || Promise.resolve(hit.v);
  const p = fn().then(v => {
    memo.set(key, { t: Date.now(), v });
    swrWrite(key, v);
    return v;
  }, e => {
    if (memo.get(key)?.p === p) memo.delete(key);
    throw e;
  });
  memo.set(key, { ...(hit || {}), p });
  return p;
}
/** The last answer right now from memory or localStorage (0ms, no waiting). */
export function peekProject(id) {
  const k = mkey('p:' + id), m = memo.get(k)?.v;
  if (m) return m;
  const disk = swrRead(k);
  if (disk?.v) { memo.set(k, disk); return disk.v; }
  return null;
}
export function peekSummary() {
  const k = mkey('summary'), m = memo.get(k)?.v;
  if (m) return m;
  const disk = swrRead(k);
  if (disk?.v) { memo.set(k, disk); return disk.v; }
  return null;
}
/** How old the saved copy is, in minutes (Infinity when there is none). */
export function savedAge(kind, id) {
  const k = mkey(kind === 'p' ? 'p:' + id : 'summary'), hit = memo.get(k) || swrRead(k);
  return hit?.t ? (Date.now() - hit.t) / 60000 : Infinity;
}
/** A saved copy older than 20 minutes is shown faded with a clear "Updating the numbers…" line until the new one arrives. */
export function markStale(on) {
  document.body.classList.toggle('swr-old', !!on);
  let n = document.getElementById('swr-note');
  if (on && !n) { n = document.createElement('div'); n.id = 'swr-note'; n.setAttribute('role', 'status'); n.textContent = 'Updating the numbers… these are from your last visit.'; document.body.appendChild(n); }
  if (!on && n) n.remove();
}
export const peekMe = () => me || swrRead(mkey('me'))?.v || null;
export function peekAnalysis(id) {
  const k = mkey('ai6:' + id), m = memo.get(k)?.v;
  if (m) return m;
  const disk = swrRead(k);
  if (disk?.v) { memo.set(k, disk); return disk.v; }
  return null;
}
// Forget the in-memory copy so the next read asks the backend; the last numbers stay on disk and are painted at once meanwhile.
export const forget = id => { [mkey('p:' + id), mkey('summary')].forEach(k => memo.delete(k)); };
/** Fetch the open projects in the background so opening one is instant. */
export function warm(ids) { ids.forEach((id, i) => setTimeout(() => getProject(id).catch(() => {}), 150 + i * 250)); }

// Projects this person may see: all for the super admin, the open ones for everyone else.
export function visibleProjects(m) {
  if (m?.admin) return PROJECTS;
  const open = m?.open?.length ? m.open : PROJECTS.filter(p => statusOf(p).key === 'live').map(p => p.id);
  return PROJECTS.filter(p => open.includes(p.id));
}
// On the globe everyone sees every project; closed ones open only for the super admin.
export const canOpen = (m, p) => !!m?.admin || visibleProjects(m).some(x => x.id === p.id);
export const VIEW_NAMES = { admin: 'Super admin', management: 'Management', team: 'Team' };

export const isDemo = () => !CONFIG.API_URL;

// Reading actions are asked again when the connection drops (Dec 25): after Refresh data the server can take about a minute
// to read every sheet, and a phone may give up first ("Load failed"). The server keeps what it read, so the second ask is quick.
const READS = new Set(['summary', 'project', 'analysis', 'me', 'logos']);
async function call(action, body = {}, again = 0) {
  // text/plain avoids the CORS pre-flight Apps Script cannot answer.
  let res;
  try {
    res = await fetch(CONFIG.API_URL, {
      redirect: 'follow',
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, idToken: await idToken(), viewAs: viewAs() || undefined, ...body })
    });
  } catch (e) {
    if (READS.has(action) && again < 2 && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      await new Promise(r => setTimeout(r, again ? 15000 : 5000));
      return call(action, body, again + 1);
    }
    throw e;
  }
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Who am I: { view, admin, viewer, superAdmin, open }.
// view: 'admin' (super admin: every project + Settings) · 'management' (overview only, open projects) · 'team' (open projects, everything).
// A super admin can switch to the other two views to try them; the backend applies the same limits as for real users.
const VKEY = 'marsad.viewAs';
export function viewAs() { try { return localStorage.getItem(VKEY) || ''; } catch { return ''; } }
let me = null;
export async function getMe() {
  if (me) return me;
  if (isDemo()) {
    const v = viewAs() || 'admin';
    me = { superAdmin: true, view: v, admin: v === 'admin', viewer: v === 'management', open: null };
    return me;
  }
  me = await call('me');
  if (applySeason(me.season)) setTimeout(() => dispatchEvent(new Event('marsad:reload')));
  swrWrite(mkey('me'), me);
  return me;
}
// Opening dates, target and filtration sheet of the flexible projects come from the server, so a new season set by the
// owner shows for everybody. Returns true when something on this device changed.
function applySeason(season) {
  let changed = false;
  for (const [id, s] of Object.entries(season || {})) {
    const now = getSettings(id), patch = {};
    for (const k of ['dates', 'target', 'filSheet', 'teamsForm', 'teamsSheet', 'teamsTravel', 'teamsSurvey', 'teamsSurveySheet', 'teamsSurveyLast']) if (k in s && JSON.stringify(now[k] || null) !== JSON.stringify(s[k] || null)) patch[k] = s[k] || undefined;
    if (Object.keys(patch).length) { setSettings(id, patch); changed = true; }
  }
  return changed;
}
export const resetMe = () => { me = null; };
export function setViewAs(v) {
  try { v && v !== 'admin' ? localStorage.setItem(VKEY, v) : localStorage.removeItem(VKEY); } catch { /* this session only */ }
  me = null; memo.clear();
  dispatchEvent(new Event('marsad:view'));
}

// Refresh: the backend filters and rereads the open projects; the page keeps the saved numbers and then loads the new ones.
export async function refreshAll() {
  emitSync('syncing', 'Reading sheets…');
  const pressed = Date.now();
  let res = null;
  if (!isDemo()) {
    // The backend filters and rereads the open projects (usually 10 to 20 seconds) and overwrites its saved copy.
    // The numbers on screen stay. If the answer is late or lost (a phone on a weak network), no error is shown:
    // the page asks every 5 seconds (up to 3 minutes) until the new numbers are saved, then shows them.
    try { res = await Promise.race([call('refresh'), new Promise(r => setTimeout(() => r(null), 40000))]); } catch { res = null; }
    if (!res || !res.at) {
      const until = Date.now() + 180000;
      while (Date.now() < until) {
        await new Promise(r => setTimeout(r, 5000));
        let d = null; try { d = await call('summary', { fresh: false }); } catch { continue; }
        if (d && d.lastRefresh && Date.parse(d.lastRefresh) > pressed) { res = { at: d.lastRefresh, by: d.lastRefreshBy }; break; }
      }
    }
  }
  memo.clear(); // the saved copy in this browser stays, so the page redraws at once and then takes the new numbers
  await new Promise(r => { const done = () => { removeEventListener('marsad:loaded', done); r(); }; addEventListener('marsad:loaded', done); setTimeout(done, 25000); dispatchEvent(new Event('marsad:reload')); });
  emitSync('ok');
  return { at: (res && res.at) || new Date().toISOString(), by: (res && res.by) || 'button' };
}
export async function draftReply(id, msg) { if (isDemo()) return { sure: false, why: 'Preview', subject: 'Re: your message', body: 'Hi,\n\nThank you for your message.\n\nBest regards' }; return (await call('draftReply', { id, msg })).draft; }
export async function sendReply(id, msg, subject, body) { if (isDemo()) return { ok: true }; return call('sendReply', { id, msg, subject, body }); }
export async function markReplied(id, mid) { if (isDemo()) return { ok: true }; return call('markReplied', { id, mid }); }
// reload: ask the backend again (skip this page's 30 s copy) without making the backend write a new one.
export async function getAnalysis(id, fresh = false, reload = false) { if (isDemo()) return null; return remember('ai6:' + id, async () => (await call('analysis', { id, fresh })).analysis, fresh || reload); }
export function getSummary(fresh = false) { return remember('summary', () => summaryNow(fresh), fresh); }
async function summaryNow(fresh) {
  if (isDemo()) { const m = await getMe(), all = demoSummary(); if (m.admin) return all; const ok = visibleProjects(m).map(p => p.id); return Object.fromEntries(Object.entries(all).filter(([k]) => ok.includes(k))); }
  const d = await call('summary', { fresh }); noteRefresh(d.lastRefresh, d.lastRefreshBy); return d.projects;
}

export function getProject(id, fresh = false) { return remember('p:' + id, () => projectNow(id, fresh), fresh); }
async function projectNow(id, fresh) {
  if (isDemo()) { const p = demoExtras(id, demoSummary()[id] || null); return p && (await getMe()).viewer ? limit(p) : p; }
  const d = await call('project', { id, fresh }); noteRefresh(d.lastRefresh, d.lastRefreshBy); return d.project;
}

// Kits plan row: { key, team, kit, needed, missing, contact, done, note }.
export async function saveKitPlan(id, row) {
  if (isDemo()) { (demoPlan[id] ||= {})[row.key] = { ...row, by: 'preview@gie.xyz', on: new Date().toISOString().slice(0, 10) }; return { ok: true }; }
  return call('kitPlan', { id, row });
}
// Teams pipeline row: { id?, contact, phone, email, team, center, teams } · remove: true deletes it.
export async function savePipeline(id, row, remove = false) {
  if (isDemo()) { const l = (demoPipe[id] ||= []); const i = l.findIndex(x => x.id === row.id); if (remove) { if (i >= 0) l.splice(i, 1); return { ok: true }; } const r = { ...row, id: row.id || String(Date.now()), by: 'preview@gie.xyz', on: new Date().toISOString().slice(0, 10) }; i >= 0 ? (l[i] = r) : l.push(r); return { ok: true, id: r.id }; }
  return call('pipeline', { id, row, remove });
}
// Teams interested row: same fields as pipeline, tracked separately before teams commit.
export async function saveInterested(id, row, remove = false) {
  if (isDemo()) { const l = (demoInt[id] ||= []); const i = l.findIndex(x => x.id === row.id); if (remove) { if (i >= 0) l.splice(i, 1); return { ok: true }; } const r = { ...row, id: row.id || String(Date.now()), by: 'preview@gie.xyz', on: new Date().toISOString().slice(0, 10) }; i >= 0 ? (l[i] = r) : l.push(r); return { ok: true, id: r.id }; }
  return call('interested', { id, row, remove });
}
// Generate a divided, highlighted filtration Google Sheet on Drive.
// A list from the app → a new Google Sheet on the Drive of the person who pressed.
export async function exportSheet(id, title, headers, rows) {
  if (isDemo()) throw new Error('Connect the backend to save lists to Google Drive.');
  return call('exportSheet', { id, title, headers, rows });
}
export async function createFiltrationSheet(id, opts = {}) {
  if (isDemo()) throw new Error('Connect the backend to generate a Google Sheet on Drive.');
  return call('createFiltrationSheet', { id, ...opts });
}

// End filter: codes for every team left, then the sheet closes. { url, closed: { at, by, teams } | null }
export const endFilter = id => call('endFilter', { id });
export const openFilter = id => call('openFilter', { id });
/** Names and emails of NASA's teams, from Ahmed's own sheet. For the team only; never kept on the device. */
export const nasaPeople = () => (isDemo() ? Promise.resolve({ sheet: false, teams: {} }) : call('nasaPeople', { id: 'nasa' }));
export const filState = id => (isDemo() ? Promise.resolve({ url: '', closed: null }) : call('filState', { id }));

// Teams data form (Arab FinTech): who still has to answer, whose passport needs a fix, and who got an email.
export const teamsData = id => (isDemo() ? Promise.resolve({ form: '', sheet: '', waiting: [], fix: [], noMail: [], teams: [], mails: {}, answered: 0, ready: 0 }) : call('teamsData', { id }));
export const teamsDataSent = (id, kind, list) => (isDemo() ? Promise.resolve({ ok: true }) : call('teamsDataSent', { id, kind, list }));
export const teamsMailSave = (id, kind, subject, text) => (isDemo() ? Promise.resolve({ ok: true }) : call('teamsMailSave', { id, kind, subject, text }));
// Kept like the project's numbers: the last answer shows at once, the new one follows. The project page reads it before the tab is opened.
export const feedback = id => (isDemo() ? Promise.resolve({ seasons: [], linked: false }) : remember('fb:' + id, () => call('feedback', { id })));
export function peekFeedback(id) { const k = mkey('fb:' + id); return memo.get(k)?.v || swrRead(k)?.v || null; }
export const teamsTravel = id => call('teamsTravel', { id });

// National ID correction: a private link per person, then "these were sent".
export async function idfixPrepare(id, keys) {
  if (isDemo()) return keys.map(key => ({ key, team: 'Sample team 1', who: 'Member 3', name: 'Sample Student', to: 'student@example.com', cc: 'supervisor@example.com', url: 'https://example.com/?k=preview' }));
  return (await call('idfixPrepare', { id, keys })).people;
}
export async function idfixSent(id, keys) { if (isDemo()) return { ok: true, review: true }; return call('idfixSent', { id, keys }); }

export async function setGov(id, key, governorate) {
  if (isDemo()) return { ok: true, key, governorate };
  return call('setGov', { id, key, governorate });
}

export async function markKit(id, key, shipped, note = '') {
  if (isDemo()) { demoShip[key] = shipped ? { on: new Date().toISOString().slice(0, 10), note } : null; return { ok: true }; }
  return call('markKit', { id, key, shipped, note });
}

// The team settles an uncertain match: same team (regKey) or not in registration (null).
export async function confirmMatch(id, filId, regKey) {
  if (isDemo()) return { ok: true };
  return call('confirmMatch', { id, filId, regKey: regKey || 'none' });
}

// One-page PDF of the management overview or of More details, for one or more projects.
export async function getReport(ids, part = 'overview') {
  if (shellPdf()) {
    try {
      const { projectsDoc } = await import('./report.js'), { byId } = await import('../data/projects.js'), { logoSrc } = await import('./logos.js');
      const logo = p => { const u = logoSrc(p); return /^data:/.test(u) ? u : ''; };
      const list = (await Promise.all(ids.map(id => getProject(id).then(d => d && { p: byId(id), d, logo: logo(byId(id)) }, () => null)))).filter(Boolean);
      if (list.length) return makePdf(`MARSAD ${part === 'details' ? 'details' : 'overview'}`, projectsDoc(list, part));
    } catch { /* fall back to Google */ }
  }
  if (isDemo()) return { name: `MARSAD ${part} (preview).pdf`, base64: DEMO_PDF };
  return call('report', { ids, part });
}

// Any report built on screen (a list, a drill-down, the infographic) → PDF.
// Desktop makes it on the computer in under a second; the web and phones ask Google (a few seconds).
const shellPdf = () => window.marsadShell?.pdf;
const fileName = name => String(name || 'MARSAD report').replace(/[^\w .\-\u0600-\u06FF&]/g, '').slice(0, 90) + ' ' + new Date().toISOString().slice(0, 10) + '.pdf';
export async function makePdf(name, html) {
  if (shellPdf()) { try { return { name: fileName(name), base64: await shellPdf()(html) }; } catch { /* fall back to Google */ } }
  if (isDemo()) return { name: `${name} (preview).pdf`, base64: DEMO_PDF };
  return call('pdf', { name, html });
}

// One-time Gemini Live token for the voice assistant (the Gemini key never leaves the backend).
export async function voiceSession() {
  if (isDemo()) throw new Error('voice_not_configured');
  return call('voiceSession');
}

export async function saveProjectSettings(id, settings) {
  if (isDemo()) return { ok: true };
  return call('saveSettings', { id, settings });
}

export const nasaStatus = () => call('nasaStatus');
export const nasaPull = () => call('nasaPull');

// ---------------- demo data (shown with a "Demo numbers" tag) ----------------
const demoShip = {}, demoPlan = {}, demoPipe = {}, demoInt = {};
function demoExtras(id, p) {
  if (!p) return p;
  p.kitPlan = Object.values(demoPlan[id] || {}).map(r => ({ 'Team key': r.key, Team: r.team, 'Kit type': r.kit, Needed: r.needed, Missing: r.missing, 'Contact needed': r.contact, Done: r.done, Note: r.note, By: r.by, On: r.on }));
  if (PROJECTS.find(x => x.id === id)?.kind === 'ideas' && !p.lists.issues) {
    // Made-up people, to preview the "Who should we call?" lists.
    const sup = { supervisor: 'Sample Supervisor One', supervisorPhone: '+20 10 0000 0101', org: 'Sample STEM School', level: 'STEM' };
    p.lists.issues = [
      { key: 'S1|Member 3', team: 'Sample team 1', who: 'Member 3', name: 'Sample Student Name Three', phone: '+20 12 0000 0303', email: 'student3@example.com', nid: '30512052801234', ...sup, problems: ['National ID: governorate code 05 does not exist'], kinds: ['id'] },
      { key: 'S2|Supervisor', team: 'Sample team 2', who: 'Supervisor', name: 'Sample Supervisor Two', phone: '+20 11 0000 0202', email: 'supervisor2@example.com', nid: '29813451201234', supervisor: 'Sample Supervisor Two', supervisorPhone: '+20 11 0000 0202', org: 'Sample University', level: 'GP', problems: ['National ID: birth date inside it is not real'], kinds: ['id'] },
      { key: 'S3|Member 1', team: 'Sample team 3', who: 'Member 1', name: 'Sample Student', phone: '', email: 'student1@example.com', nid: '', ...sup, problems: ['Name not complete (2 of 3 names)', 'National ID empty'], kinds: ['name', 'id'] }
    ];
    p.lists.issues.forEach((x, i) => { if (x.kinds.includes('id')) { x.fixKey = x.key; x.supervisorEmail = 'supervisor1@example.com'; x.fix = { status: i === 1 ? 'sent' : 'none', on: i === 1 ? '2026-12-22 14:10' : '' }; } });
    p.lists.idFixed = [{ ...p.lists.issues[0], key: 'S4|Member 2', fixKey: 'S4|Member 2', team: 'Sample team 4', who: 'Member 2', name: 'Sample Student Name Two', fix: { status: 'fixed', on: '2026-12-22 15:32' } }];
    const has = k => p.lists.issues.filter(x => x.kinds.includes(k)).length;
    p.dataIssues = { id: has('id'), name: has('name'), email: has('email'), people: p.lists.issues.length, teams: 3 };
  }
  if (id === 'seaperch-na') {
    const names = new Set(p.lists.teams.map(t => String(t.team).toLowerCase()));
    p.pipeline = (demoPipe[id] || []).map(r => ({ ...r, teams: +r.teams || 1, registered: names.has(String(r.team || '').toLowerCase()) }));
    p.promised = p.pipeline.filter(x => !x.registered).reduce((n, x) => n + x.teams, 0);
    p.interested = (demoInt[id] || []).map(r => ({ ...r, teams: +r.teams || 1, registered: names.has(String(r.team || '').toLowerCase()) }));
  }
  return p;
}
// Idea competition sample (Deep Tech / AI & IoT): STEM vs GP, some approved after filtration.
function demoIdeas(n, seed) {
  const govs = ['Cairo', 'Giza', 'Alexandria', 'Dakahlia', 'Sharqia', 'Assiut', 'Qalyubia', 'Minya'];
  const d = k => { const t = new Date(); t.setDate(t.getDate() - k); return t.toISOString().slice(0, 10); };
  let r = seed; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  const teams = Array.from({ length: n }, (_, i) => { const lv = rnd() < .58 ? 'GP' : 'STEM', ppl = 2 + Math.floor(rnd() * 3), g = Math.floor(rnd() * (ppl + 1));
    return { key: 'T' + i, paid: true, team: 'Sample team ' + (i + 1), level: lv, track: lv === 'GP' ? 'Graduation Projects' : 'STEM', date: d(Math.floor(Math.pow(rnd(), 1.6) * 20)), governorate: govs[Math.floor(Math.pow(rnd(), 1.4) * govs.length)],
      stage: rnd() < .42 ? 'Approved' : 'Registered', people: ppl, girls: g, boys: ppl - g, supervisor: 'Sample supervisor', email: `team${i}@example.com`, phone: '+20 100 000 ' + String(1000 + i), org: lv === 'GP' ? 'Sample University' : 'Sample STEM School' }; });
  const count = (list, f) => list.reduce((m, t) => { const k = f(t); if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
  const people = teams.reduce((s, t) => s + t.people, 0), girls = teams.reduce((s, t) => s + t.girls, 0), boys = people - girls;
  const wk = Date.now() - 7 * 864e5, wk2 = Date.now() - 14 * 864e5, day = t => new Date(t.date + 'T00:00').getTime();
  return { teams: n, people, girls, boys, girlsPct: Math.round(girls / people * 100), boysPct: 100 - Math.round(girls / people * 100), byLevel: count(teams, t => t.level), byTrack: count(teams, t => t.track), byGovernorate: count(teams, t => t.governorate), byDay: count(teams, t => t.date),
    weekNew: teams.filter(t => day(t) >= wk).length, prevWeekNew: teams.filter(t => day(t) >= wk2 && day(t) < wk).length, duplicates: Math.round(n * .04), hiddenTests: 0,
    funnel: [{ stage: 'Registered', n }, { stage: 'Approved', n: teams.filter(t => t.stage === 'Approved').length }],
    lists: { teams, questions: [] }, updated: new Date().toISOString() };
}
function limit(p) {
  const s = JSON.parse(JSON.stringify(p));
  ['income', 'currency', 'kits', 'kitShipping', 'questions', 'byCountry', 'kitPlan', 'pipeline'].forEach(k => delete s[k]);
  s.lists = { teams: s.lists.teams.map(({ key, paid, team, track, date, governorate, level, stage, people, girls, boys }) => ({ key, paid, team, track, date, governorate, level, stage, people, girls, boys })), questions: [] };
  s.limited = true;
  return s;
}
function demoSeaPerch() {
  const d = n => { const t = new Date(); t.setDate(t.getDate() - n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  const T = (key, team, track, gov, kit, members, sup, org, ago, paid = true) => ({ key, paid, team, track, date: d(ago), country: 'Egypt', governorate: gov, kit: paid ? kit : '', members: paid ? members : null,
    supervisor: sup, phone: '+20 100 000 0' + key.slice(-3), email: `sample${key.slice(-3)}@example.com`, org, amount: paid ? 22680 : 0 });
  const teams = [
    T('2201', 'Blue Fins', 'High', 'Alexandria', 'Full kit', false, 'Sample supervisor A', 'Sample STEM School', 0),
    T('2202', 'Deep Current', 'High', 'Cairo', 'Kit without battery', true, 'Sample supervisor B', 'Sample Language School', 0),
    T('2203', 'Nile Divers', 'Middle', 'Giza', 'No kit', true, 'Sample supervisor C', 'Sample Experimental School', 1),
    T('2204', 'Coral Code', 'Middle', 'Cairo', 'Drive pack', true, 'Sample supervisor D', 'Sample Prep School', 1),
    T('2205', 'Aqua Owls', 'High', 'Alexandria', 'Full kit', true, 'Sample supervisor E', 'Sample STEM School', 2),
    T('2206', 'Open Waters', 'Open', 'Dakahlia', 'No kit', false, 'Sample supervisor F', 'Sample Robotics Club', 3),
    T('S-1', 'Deep Divers', 'Middle', '', '', null, 'Sample supervisor G', 'Sample Language School', 0, false),
    T('S-2', 'Wave Makers', 'High', '', '', null, 'Sample supervisor H', 'Sample School', 1, false),
    T('S-3', 'Sea Stars', 'Open', '', '', null, 'Sample supervisor I', 'Sample Club', 2, false)
  ];
  teams.forEach(t => { const s = demoShip[t.key]; if (t.kit && t.kit !== 'No kit') { t.shipped = !!s; t.shippedOn = s?.on || ''; t.shipNote = s?.note || ''; } });
  if (demoShip['2205'] === undefined) { demoShip['2205'] = { on: d(0), note: 'Aramex 1234' }; return demoSeaPerch(); }
  const need = teams.filter(t => t.paid && t.kit && t.kit !== 'No kit'), shipped = need.filter(t => t.shipped).length;
  const count = (list, f) => list.reduce((m, t) => { const k = f(t); if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
  const paid = teams.filter(t => t.paid);
  return {
    teams: paid.length, pending: teams.length - paid.length, people: 21, girls: 9, girlsPct: 43, weekNew: paid.length, prevWeekNew: 0,
    byTrack: count(paid, t => t.track), byCountry: { Egypt: 6 }, byGovernorate: count(paid, t => t.governorate),
    kits: count(paid, t => t.kit), kitShipping: { need: need.length, shipped, left: need.length - shipped },
    byDay: count(paid, t => t.date), income: 136080, currency: 'EGP', usdRate: 54, hiddenTests: 0, target: 45, lastYear: 35,
    questions: { today: 2, yesterday: 1, week: 3, total: 3 },
    lists: { teams, questions: [
      { date: d(0), name: 'Sample parent', email: 'parent@example.com', phone: '+20 100 000 0101', subject: 'Kit', message: 'Can we pick up the kit from your office?' },
      { date: d(0), name: 'Sample teacher', email: 'teacher@example.com', phone: '', subject: 'Classes', message: 'Can a team of 5 join the Middle class?' },
      { date: d(1), name: 'Sample student', email: 'student@example.com', phone: '', subject: '', message: 'Is there a fee waiver for public schools?' }] },
    updated: new Date().toISOString()
  };
}
function demoSummary() {
  return {
    'iot-eg': demoIdeas(212, 7),
    'deeptech': demoIdeas(158, 3),
    'seaperch-na': demoSeaPerch(),
    'safe-ai': { teams: 372, people: 1190, girlsPct: 51, weekNew: 40 },
    'iot-ae': { teams: 298, people: 640, girlsPct: 48, weekNew: 35 },
    'nasa': { teams: 246, people: 1006 },
    'fintech': { teams: 7, people: 19 }
  };
}
// A tiny one-page PDF ("MARSAD preview") so the email flow can be tried without the backend.
const DEMO_PDF = btoa('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 58>>stream\nBT /F1 24 Tf 72 760 Td (MARSAD report preview) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');

// Project logos uploaded in Settings: { [projectId]: 'data:image/png;base64,…' }.
export async function getLogos() {
  if (isDemo()) return null;
  return (await call('logos')).logos || {};
}
export async function saveLogo(id, png) {
  if (isDemo()) throw new Error('Connect the backend to save a logo for everyone.');
  return (await call('setLogo', { id, png: png || null })).logos || {};
}
