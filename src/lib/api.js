// Talks to the Apps Script backend. Every call carries the Google ID token;
// the backend checks it is a company account, and what this person may see, before it returns any data.
import { CONFIG } from '../config.js';
import { idToken } from './auth.js';
import { PROJECTS } from '../data/projects.js';
import { statusOf } from './status.js';

// Projects this person may see: all for the super admin, the open ones for everyone else.
export function visibleProjects(m) {
  if (m?.admin) return PROJECTS;
  const open = m?.open?.length ? m.open : PROJECTS.filter(p => statusOf(p).key === 'live').map(p => p.id);
  return PROJECTS.filter(p => open.includes(p.id));
}
export const VIEW_NAMES = { admin: 'Super admin', management: 'Management', team: 'Team' };

export const isDemo = () => !CONFIG.API_URL;

async function call(action, body = {}) {
  // text/plain avoids the CORS pre-flight Apps Script cannot answer.
  const res = await fetch(CONFIG.API_URL, {
    redirect: 'follow',
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, idToken: await idToken(), viewAs: viewAs() || undefined, ...body })
  });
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
  return me;
}
export const resetMe = () => { me = null; };
export function setViewAs(v) {
  try { v && v !== 'admin' ? localStorage.setItem(VKEY, v) : localStorage.removeItem(VKEY); } catch { /* this session only */ }
  me = null;
  dispatchEvent(new Event('marsad:view'));
}

export async function getSummary() {
  if (isDemo()) { const m = await getMe(), all = demoSummary(); if (m.admin) return all; const ok = visibleProjects(m).map(p => p.id); return Object.fromEntries(Object.entries(all).filter(([k]) => ok.includes(k))); }
  return (await call('summary')).projects;
}

export async function getProject(id) {
  if (isDemo()) { const p = demoSummary()[id] || null; return p && (await getMe()).viewer ? limit(p) : p; }
  return (await call('project', { id })).project;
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
  if (isDemo()) return { name: `MARSAD ${part} (preview).pdf`, base64: DEMO_PDF };
  return call('report', { ids, part });
}

// Any report built on screen (a list, a drill-down) → PDF, made by Google on the backend.
export async function makePdf(name, html) {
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

// ---------------- demo data (shown with a "Demo numbers" tag) ----------------
const demoShip = {};
function limit(p) {
  const s = JSON.parse(JSON.stringify(p));
  ['income', 'currency', 'kits', 'kitShipping', 'questions', 'byCountry'].forEach(k => delete s[k]);
  s.lists = { teams: s.lists.teams.map(({ key, paid, team, track, date, governorate }) => ({ key, paid, team, track, date, governorate })), questions: [] };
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
    T('2203', 'Nile Divers', 'Middle', 'Giza', 'Has a kit', true, 'Sample supervisor C', 'Sample Experimental School', 1),
    T('2204', 'Coral Code', 'Middle', 'Cairo', 'Drive pack', true, 'Sample supervisor D', 'Sample Prep School', 1),
    T('2205', 'Aqua Owls', 'High', 'Alexandria', 'Full kit', true, 'Sample supervisor E', 'Sample STEM School', 2),
    T('2206', 'Open Waters', 'Open', 'Dakahlia', 'Has a kit', false, 'Sample supervisor F', 'Sample Robotics Club', 3),
    T('S-1', 'Deep Divers', 'Middle', '', '', null, 'Sample supervisor G', 'Sample Language School', 0, false),
    T('S-2', 'Wave Makers', 'High', '', '', null, 'Sample supervisor H', 'Sample School', 1, false),
    T('S-3', 'Sea Stars', 'Open', '', '', null, 'Sample supervisor I', 'Sample Club', 2, false)
  ];
  teams.forEach(t => { const s = demoShip[t.key]; if (t.kit && t.kit !== 'Has a kit') { t.shipped = !!s; t.shippedOn = s?.on || ''; t.shipNote = s?.note || ''; } });
  if (demoShip['2205'] === undefined) { demoShip['2205'] = { on: d(0), note: 'Aramex 1234' }; return demoSeaPerch(); }
  const need = teams.filter(t => t.paid && t.kit && t.kit !== 'Has a kit'), shipped = need.filter(t => t.shipped).length;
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
    'iot-eg': { teams: 412, people: 1284, girlsPct: 46, byTrack: { 'Graduation Projects': 238, STEM: 174 }, weekNew: 63 },
    'deeptech': { teams: 158, people: 511, girlsPct: 41, byTrack: { 'Graduation Projects': 96, STEM: 62 }, weekNew: 22 },
    'seaperch-na': demoSeaPerch(),
    'safe-ai': { teams: 372, people: 1190, girlsPct: 51, weekNew: 40 },
    'iot-ae': { teams: 298, people: 640, girlsPct: 48, weekNew: 35 },
    'nasa': { teams: 246, people: 1006 },
    'fintech': { teams: 7, people: 19 }
  };
}
// A tiny one-page PDF ("MARSAD preview") so the email flow can be tried without the backend.
const DEMO_PDF = btoa('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 58>>stream\nBT /F1 24 Tf 72 760 Td (MARSAD report preview) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
