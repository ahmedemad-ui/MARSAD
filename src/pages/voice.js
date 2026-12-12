// MARSAD Voice — talk to MARSAD in Egyptian Arabic. Built on the GIE Pulse Voice engine (docs/Pulse-Voice-Spec.md):
// Gemini 4 Live pinned (3.8 fallback), one-time token from the backend, noise gate, 0.3 s pre-roll, 0.18 s playback
// cushion, session resumption, sliding context, idle stop after 2 minutes.
// MARSAD rules: formal tone (managers use it), numbers only from the data, asks instead of guessing, nothing is sent
// before a clear "yes", and overview-only people never get More details by voice either.
import { getSummary, getProject, getMe, getReport, makePdf, voiceSession, visibleProjects } from '../lib/api.js';
import { session } from '../lib/auth.js';
import { PROJECTS, byId } from '../data/projects.js';
import { statusOf } from '../lib/status.js';
import { mountGlobe } from './voiceGlobe.js';
import { findPeople, sendEmail, canGoogle, googleReady } from './mail.js';
import { reportDoc, reportMessage, today } from '../lib/report.js';
import { esc } from './ui.js';
import { projectFacts, homeFacts } from '../lib/voiceFacts.js';
import { kitPlanRows } from '../lib/insight.js';

const V_MODELS = ['models/gemini-4-live', 'models/gemini-3.8-live'];
const VO = { open: false, state: 'idle', lines: [], sources: [], playAt: 0, seq: 0, pend: [], data: {}, at: {} };
const $ = s => document.querySelector(s);

/* ======================= what MARSAD knows ======================= */
// How names are SAID (they arrive in English and would be read with an English accent).
const V_WORDS = { ahmed: 'أحمد', ahmad: 'أحمد', emad: 'عماد', mohamed: 'محمد', mohammed: 'محمد', muhammad: 'محمد', tarek: 'طارق', tareq: 'طارق', salah: 'صلاح',
  aboud: 'عبود', abboud: 'عبود', essam: 'عصام', youssef: 'يوسف', yousef: 'يوسف', khater: 'خاطر', fahmy: 'فهمي', sobhy: 'صبحي', sobhi: 'صبحي', ali: 'علي', hamed: 'حامد',
  esraa: 'إسراء', israa: 'إسراء', ziad: 'زياد', sara: 'سارة', omar: 'عمر', mona: 'منى', hassan: 'حسن', karim: 'كريم', mahmoud: 'محمود', mostafa: 'مصطفى',
  ibrahim: 'إبراهيم', khaled: 'خالد', amr: 'عمرو', nour: 'نور', mariam: 'مريم', yasmin: 'ياسمين', hany: 'هاني', sherif: 'شريف', tamer: 'تامر', walid: 'وليد',
  osama: 'أسامة', abdallah: 'عبدالله', ramy: 'رامي', nada: 'ندى', heba: 'هبة', dina: 'دينا', salma: 'سلمى', kader: 'القادر', abd: 'عبد' };
const say = name => { const w = String(name || '').trim().split(/\s+/).filter(Boolean); const out = w.map(x => V_WORDS[x.toLowerCase()]); return out.every(Boolean) ? out.join(' ') : ''; };
const firstName = n => String(n || '').trim().split(/\s+/)[0] || '';
// Only the projects this person may see (super admin: all; Management and Team: the open ones).
const VIS = () => visibleProjects(VO.me || {});
const vById = id => VIS().find(p => p.id === id);
const PROJ_ = () => VIS().map(p => ({ id: p.id, name: p.name, kind: p.kind }));

function vSystem() {
  const me = session() || {}, viewer = !!VO.me?.viewer;
  const nm = say(me.name) || firstName(me.name);
  const open = VIS().filter(p => statusOf(p).key === 'live').map(p => p.name).join(', ');
  return [
    'You are MARSAD Voice, the voice assistant of MARSAD, the management dashboard of GIE (Egypt) for project registrations: robotics competitions (SeaPerch, Minesweeper, Metal Monster) and idea competitions (Deep Tech, AI and IoT, Fanni Mobtaker, Safe AI Cup, and others).',
    `You talk with ${nm || 'a GIE manager'}${me.email ? ` (${me.email})` : ''}. Managers use you, so be formal, polite and calm. No jokes, no slang nicknames, no small talk unless asked.`,
    'LANGUAGE: always Egyptian Arabic (عامية مصرية مهذبة). Never answer in another language. If you hear a short unclear word, treat it as Egyptian Arabic.',
    'TONE: calm and positive, always. Never say behind, late, weak or a scandal. Say a gap as room to grow and the action that grows it. Early in the season compare with last year\'s first days (a total over the first days of registration), not with the full-season target.',
    'LENGTH: one to three short sentences. The answer first; details only if asked. Do not repeat the question.',
    'YOU ARE HEARD, NOT READ: say words only. No emoji, symbols, letters, abbreviations, IDs, email addresses, percent signs or digits as symbols. Say numbers in words: "تسعين في المية", "خمسة وأربعين فريق". Say GIE as "جي آي إي", MARSAD as "مرصد", PMO as "بي إم أو". Project names stay as they are (SeaPerch, Deep Tech).',
    'NAMES: Ahmed Emad = أحمد عماد. Tarek Salah = طارق صلاح. Mohamed Aboud = محمد عبود.',
    'NUMBERS: project_numbers gives every number of every card on every tab of one project (Overview, After filtration' + (viewer ? '' : ', More details') + '), worked out exactly as the screen does, each with a short note on what it means. projects_overview gives the Home page numbers. Say the number exactly as the tool gives it (same rounding); never add or subtract numbers yourself unless asked.',
    'TRUTH: every number must come from a tool. Never invent or estimate. If you are not sure what you heard, which project, which list or who to send to, ask ONE short question instead of guessing. Never act on half-heard words.',
    'BEFORE A TOOL: say a short polite line like "لحظة واحدة أراجع الأرقام" so there is no silence.',
    'NAVIGATION: when the user wants to see something, call open_view so the screen goes there, then answer briefly. Lists are opened one level deeper each time: project → list → (filter by class or governorate).',
    'SENDING: send_report builds a PDF and emails it from the user\'s own Gmail. send_email sends a custom email (without PDF) to any email address or name the user gives. Both first return a confirmation card. Read the summary in one sentence (what, to whom) and ask "أبعت؟". Call again with confirmed=true only after a clear yes (تمام، أيوه، ابعت). If they change anything, call again without confirmed. If they say no (لأ، الغيها، متبعتش), call cancel_card.',
    'The email has a formal text and the user\'s name; never add your own sign-off.',
    'Robotics projects: a team has paid when it has an order ID. Idea projects: approved means the team is in the after-filtration sheet.',
    viewer ? 'THIS USER SEES THE OVERVIEW ONLY: never give names of supervisors, mobiles, emails, money, kits or questions, and never mention that more details exist. Only overview numbers and overview reports.' : 'This user may see everything, including More details (names, mobiles, money, kits, questions).',
    `Projects (id: name): ${PROJ_().map(p => `${p.id}: ${p.name}`).join(' · ')}. Open now: ${open || 'none'}.`,
    'If asked who made MARSAD: "مرصد اتطوّر بواسطة أحمد عماد لـ جي آي إي".',
    `Today is ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.`
  ].join('\n');
}

/* ======================= tools ======================= */

const LISTS = ['paid_teams', 'new_this_week', 'not_paid', 'no_members', 'kits_needed', 'kits_not_shipped', 'kits_shipped', 'questions', 'approved', 'to_check'];
const VIEWER_LISTS = ['paid_teams', 'new_this_week'];
function vDecls() {
  const viewer = !!VO.me?.viewer, lists = viewer ? VIEWER_LISTS : LISTS;
  const projEnum = { type: 'STRING', enum: PROJ_().map(p => p.id), description: 'Project id' };
  return [
    { name: 'projects_overview', description: 'All projects: open or closed, paid teams, target, new this week.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'project_numbers', description: 'Complete numbers of one project across ALL tabs: Overview (teams, target, GP vs STEM, pace, new this week, class, ALL governorates, Needs review, girls and boys count & %, funnel), After-filtration (passed count, GP/STEM passed, duplicates removed, why teams were filtered: non-STEM, school review, not 2027 GP, idea-check flags)' + (viewer ? '.' : ', and More details (income, kits by type & shipping, pipeline/promised, interested, website questions today/week/waiting/replied, not paid, hidden tests).'),
      parameters: { type: 'OBJECT', properties: { project: projEnum }, required: ['project'] } },
    { name: 'project_list', description: 'Who is in a list of one project, with the count and the first names. Optional filter by class or governorate.',
      parameters: { type: 'OBJECT', properties: { project: projEnum, list: { type: 'STRING', enum: lists }, track: { type: 'STRING', description: 'Class / track name, optional' }, governorate: { type: 'STRING', description: 'Governorate, optional' }, kit: { type: 'STRING', description: 'Kit type, optional' } }, required: ['project', 'list'] } },
    { name: 'open_view', description: 'Show something on screen: home, a project, or a list inside a project.',
      parameters: { type: 'OBJECT', properties: { project: { type: 'STRING', enum: ['home'].concat(PROJ_().map(p => p.id)) }, list: { type: 'STRING', enum: lists }, track: { type: 'STRING' }, governorate: { type: 'STRING' } }, required: ['project'] } },
    { name: 'send_report', description: 'Email a report as a PDF from the user\'s Gmail. report: overview (one project), all_projects (overview of all open projects)' + (viewer ? '' : ', more_details (one project), list (one list of one project)') + '. Needs confirmation.',
      parameters: { type: 'OBJECT', properties: {
        report: { type: 'STRING', enum: viewer ? ['overview', 'all_projects'] : ['overview', 'all_projects', 'more_details', 'list'] },
        project: projEnum, list: { type: 'STRING', enum: lists }, track: { type: 'STRING' }, governorate: { type: 'STRING' }, kit: { type: 'STRING' },
        to: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Names or emails as the user said them' },
        cc: { type: 'ARRAY', items: { type: 'STRING' } },
        note: { type: 'STRING', description: 'Optional extra sentence for the email, in English' },
        confirmed: { type: 'BOOLEAN' } }, required: ['report', 'to'] } },
    { name: 'send_email', description: 'Send a custom email from the user\'s own Gmail to any email address or contact name the user specifies. Needs confirmation.',
      parameters: { type: 'OBJECT', properties: {
        to: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Recipient email addresses or names' },
        cc: { type: 'ARRAY', items: { type: 'STRING' } },
        subject: { type: 'STRING', description: 'Email subject' },
        body: { type: 'STRING', description: 'Email body text' },
        confirmed: { type: 'BOOLEAN' } }, required: ['to', 'subject', 'body'] } },
    { name: 'cancel_card', description: 'Cancel the send card on screen when the user says no (لأ، الغيها، متبعتش). Nothing is sent.' }
  ];
}

// cached reads (3 minutes) so answers don't wait for the backend
const TTL = 180000;
async function memo(key, fn) { if (VO.data[key] && Date.now() - VO.at[key] < TTL) return VO.data[key]; const v = await fn(); VO.data[key] = v; VO.at[key] = Date.now(); return v; }
const proj = id => memo('p:' + id, () => getProject(id));
const summary = () => memo('summary', () => getSummary());

const DAY = 864e5;
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, ' ').trim();
const like = (a, b) => !b || norm(a).includes(norm(b)) || norm(b).includes(norm(a));
function pickList(d, a) {
  const teams = d.lists?.teams || [], paid = teams.filter(t => t.paid), kit = paid.filter(t => t.kit && t.kit !== 'No kit' && t.kit !== 'Has a kit');
  const L = {
    paid_teams: ['Paid teams', paid], new_this_week: ['New this week', paid.filter(t => new Date(t.date + 'T00:00') >= Date.now() - 7 * DAY)],
    not_paid: ['Registered, not paid yet', teams.filter(t => !t.paid)], no_members: ['Paid, team names not added yet', paid.filter(t => !t.members)],
    kits_needed: ['Teams that need a kit', kit], kits_not_shipped: ['Kits not shipped yet', kit.filter(t => !t.shipped)], kits_shipped: ['Kits shipped', kit.filter(t => t.shipped)],
    questions: ['Questions from the website', d.lists?.questions || []], approved: ['Approved teams', paid.filter(t => t.stage && t.stage !== 'Registered')], to_check: ['Approved teams to check', d.lists?.review || []]
  }[a.list];
  if (!L) return null;
  let [title, rows] = L;
  if (a.track) { rows = rows.filter(t => like(t.track, a.track)); title += ` · ${a.track}`; }
  if (a.governorate) { rows = rows.filter(t => like(t.governorate, a.governorate)); title += ` · ${a.governorate}`; }
  if (a.kit) { rows = rows.filter(t => like(t.kit, a.kit)); title += ` · ${a.kit}`; }
  return { title, rows };
}
const COLS = {
  team: { key: 'team', label: 'Team' }, supervisor: { key: 'supervisor', label: 'Supervisor' }, phone: { key: 'phone', label: 'Mobile' }, email: { key: 'email', label: 'Email' },
  org: { key: 'org', label: 'School / organisation' }, track: { key: 'track', label: 'Class' }, gov: { key: 'governorate', label: 'Governorate' }, date: { key: 'date', label: 'Registered' },
  kit: { key: 'kit', label: 'Kit' }, shipped: { label: 'Shipped', text: r => r.shipped ? `Yes ${r.shippedOn || ''} ${r.shipNote || ''}`.trim() : 'Not yet' }
};
function colsFor(list) {
  if (VO.me?.viewer) return [COLS.team, COLS.track, COLS.gov, COLS.date];
  if (list === 'questions') return [{ key: 'date', label: 'Date' }, { key: 'name', label: 'Name' }, COLS.email, COLS.phone, { label: 'Message', text: r => [r.subject, r.message].filter(Boolean).join(' — ') }];
  if (list === 'to_check') return [{ key: 'reason', label: 'Why we are not sure' }, { label: 'In the filtration sheet', text: r => Object.values(r.filtration || {}).join(' · ') }];
  if (/^kits/.test(list)) return [COLS.team, COLS.supervisor, COLS.phone, COLS.org, COLS.kit, COLS.shipped];
  return [COLS.team, COLS.supervisor, COLS.phone, COLS.email, COLS.org, COLS.track];
}
const topOf = (map, n = 3) => Object.entries(map || {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ name: k, teams: v }));

const TOOLS = {
  cancel_card: async () => { const p = VO.pending; if (!p || p.card.state !== 'pending') return { status: 'no_open_card' }; p.card.state = 'cancelled'; VO.pending = null; render(); return { status: 'cancelled', note: 'Say in a few words that nothing was sent.' }; },
  // Every number comes from the same functions the screens use (lib/voiceFacts.js), so voice and screen always agree.
  async projects_overview() {
    return homeFacts(VIS(), await summary());
  },
  async project_numbers(a) {
    const p = vById(a.project); if (!p) return { ask: 'Which project?' };
    const d = await proj(a.project); if (!d) return { error: 'This project has no sheet connected yet.' };
    const viewer = !!VO.me?.viewer;
    return projectFacts(p, d, { viewer, plan: viewer ? null : kitPlanRows(p, d) });
  },
  async project_list(a) {
    if (VO.me?.viewer && !VIEWER_LISTS.includes(a.list)) return { error: 'not_available_for_this_user' };
    const p = vById(a.project); if (!p) return { ask: 'Which project?' };
    const d = await proj(a.project); if (!d) return { error: 'This project has no sheet connected yet.' };
    const L = pickList(d, a); if (!L) return { error: 'Unknown list' };
    return { project: p.name, list: L.title, count: L.rows.length, first: L.rows.slice(0, 8).map(r => r.team || r.name).filter(Boolean), note: L.rows.length > 8 ? 'Only the first eight names here; the full list can be shown on screen or sent.' : undefined };
  },
  async open_view(a) {
    if (a.project === 'home' || !vById(a.project)) { location.hash = '/home'; return { shown: 'home' }; }
    const KEY = { paid_teams: ['teams'], new_this_week: ['week'], not_paid: ['pending'], no_members: ['nomembers'], kits_needed: ['kit', 'all'], kits_not_shipped: ['kitleft'], kits_shipped: ['kitsent'], questions: ['questions'], to_check: ['review'] };
    let drill = a.list && KEY[a.list] ? { key: KEY[a.list][0], value: KEY[a.list][1] } : null;
    if (!a.list && a.track) drill = { key: 'track', value: a.track };
    if (!a.list && a.governorate) drill = { key: 'gov', value: a.governorate };
    if (VO.me?.viewer && drill && !['teams', 'week', 'track', 'gov'].includes(drill.key)) drill = null;
    const here = location.hash === '#/p/' + a.project;
    if (drill) { if (here) dispatchEvent(new CustomEvent('marsad:drill', { detail: drill })); else sessionStorage.setItem('marsad.drill', JSON.stringify(drill)); }
    if (!here) location.hash = '/p/' + a.project;
    return { shown: vById(a.project).name + (a.list ? ' → ' + a.list : '') };
  }
};

// send_report: plan → card → "yes" → build the PDF and send.
async function planSend(a) {
  const viewer = !!VO.me?.viewer;
  if (viewer && !['overview', 'all_projects'].includes(a.report)) return { error: 'not_available_for_this_user' };
  if (a.report !== 'all_projects' && !vById(a.project)) return { ask: 'Which project should the report be about?' };
  if (a.report === 'list' && !a.list) return { ask: 'Which list should I send?' };
  if (!canGoogle()) return { error: 'Sending needs the Google sign-in (not available in preview).' };
  const resolve = async (arr = []) => {
    const out = [], unsure = [];
    for (const raw of arr) {
      const q = String(raw || '').trim(); if (!q) continue;
      if (/\S+@\S+\.\S+/.test(q)) { out.push({ name: '', email: q }); continue; }
      const hits = await findPeople(q).catch(() => []);
      if (hits.length === 1 || (hits.length > 1 && norm(hits[0].name) === norm(q))) out.push(hits[0]);
      else if (hits.length > 1) unsure.push({ said: q, options: hits.slice(0, 3).map(h => h.name || h.email) });
      else unsure.push({ said: q, options: [] });
    }
    return { out, unsure };
  };
  const [to, cc] = await Promise.all([resolve(a.to), resolve(a.cc)]);
  const unsure = [...to.unsure, ...cc.unsure];
  if (unsure.length) return { ask: 'Not sure who these are. Ask the user to pick or spell the email.', unsure };
  if (!to.out.length) return { ask: 'Who should receive it?' };
  const p = vById(a.project);
  let title, what, rows = null, count = null;
  if (a.report === 'all_projects') { title = 'Registration overview of our open projects'; what = 'All open projects · overview'; }
  else if (a.report === 'overview') { title = 'Registration overview'; what = `${p.name} · overview`; }
  else if (a.report === 'more_details') { title = 'More details'; what = `${p.name} · More details`; }
  else { const d = await proj(a.project); const L = d && pickList(d, a); if (!L) return { error: 'Unknown list' }; title = L.title; rows = L.rows; count = rows.length; what = `${p.name} · ${L.title} (${count})`; }
  const people = x => x.map(r => r.name ? `${r.name} <${r.email}>` : r.email).join(', ');
  return {
    key: JSON.stringify([a.report, a.project, a.list, a.track, a.governorate, a.kit, to.out.map(x => x.email), cc.out.map(x => x.email)]),
    run: { a, title, rows, count, to: to.out, cc: cc.out, p },
    facts: { report: what, to: to.out.map(r => r.name || r.email), cc: cc.out.map(r => r.name || r.email) },
    card: { title: 'Send by email', rows: [['Report', what + ' · PDF'], ['To', people(to.out)], ...(cc.out.length ? [['Cc', people(cc.out)]] : []), ['From', 'Your Gmail']] }
  };
}
async function planCustomEmail(a) {
  if (!canGoogle()) return { error: 'Sending needs the Google sign-in (not available in preview).' };
  const resolve = async (arr = []) => {
    const out = [], unsure = [];
    for (const raw of arr) {
      const q = String(raw || '').trim(); if (!q) continue;
      if (/\S+@\S+\.\S+/.test(q)) { out.push({ name: '', email: q }); continue; }
      const hits = await findPeople(q).catch(() => []);
      if (hits.length === 1 || (hits.length > 1 && norm(hits[0].name) === norm(q))) out.push(hits[0]);
      else if (hits.length > 1) unsure.push({ said: q, options: hits.slice(0, 3).map(h => h.name || h.email) });
      else unsure.push({ said: q, options: [] });
    }
    return { out, unsure };
  };
  const [to, cc] = await Promise.all([resolve(a.to), resolve(a.cc)]);
  const unsure = [...to.unsure, ...cc.unsure];
  if (unsure.length) return { ask: 'Not sure who these are. Ask the user to spell the email address.', unsure };
  if (!to.out.length) return { ask: 'Who should receive the email?' };
  const people = x => x.map(r => r.name ? `${r.name} <${r.email}>` : r.email).join(', ');
  return {
    key: JSON.stringify(['email', to.out.map(x => x.email), cc.out.map(x => x.email), a.subject, a.body]),
    run: { custom: true, to: to.out, cc: cc.out, subject: a.subject, body: a.body },
    facts: { to: to.out.map(r => r.name || r.email), cc: cc.out.map(r => r.name || r.email), subject: a.subject },
    card: { title: 'Send email', rows: [['To', people(to.out)], ...(cc.out.length ? [['Cc', people(cc.out)]] : []), ['Subject', a.subject], ['From', 'Your Gmail']] }
  };
}
async function execSend(r) {
  if (r.custom) {
    await sendEmail({ to: r.to.map(x => x.email), cc: r.cc.map(x => x.email), subject: r.subject, text: r.body });
    return { sent: true, to: r.to.map(x => x.name || x.email) };
  }
  const { a, title, rows, count, to, cc, p } = r, name = session()?.name || '';
  let file;
  if (a.report === 'all_projects') { const s = await summary(); file = await getReport(VIS().filter(x => statusOf(x).key === 'live' || s[x.id]?.teams).map(x => x.id), 'overview'); }
  else if (a.report === 'overview') file = await getReport([a.project], 'overview');
  else if (a.report === 'more_details') file = await getReport([a.project], 'details');
  else file = await makePdf(`${p.name} - ${title}`, reportDoc({ project: p.name, title, facts: [{ v: count, l: 'in this list' }], columns: colsFor(a.list), rows, by: session()?.email }));
  let text = reportMessage({ title, project: a.report === 'all_projects' ? '' : p.name, count, unit: 'rows', name, to });
  if (a.note) text = text.replace('\n\nI would be glad', `\n\n${a.note}\n\nI would be glad`);
  await sendEmail({ to: to.map(x => x.email), cc: cc.map(x => x.email), subject: `${a.report === 'all_projects' ? 'GIE projects' : p.name} — ${title} · ${today()}`, text, file });
  return { sent: true, to: to.map(x => x.name || x.email) };
}

async function vRun(name, args) {
  if (TOOLS[name]) return TOOLS[name](args || {});
  if (name !== 'send_report' && name !== 'send_email') return { error: 'unknown_tool' };
  const plan = name === 'send_email' ? await planCustomEmail(args || {}) : await planSend(args || {});
  if (plan.error || plan.ask) return plan;
  const p = VO.pending;
  if (args.confirmed === true && p && p.key === plan.key && p.card.state === 'pending' && Date.now() - p.at < 10 * 60000) {
    // On the web, Gmail access opens a Google window, and browsers (iPhone above all) only open it from a tap.
    if (!googleReady()) { p.card.tap = true; render(); return { status: 'tap_send', note: 'Nothing sent yet. Ask them in one short sentence to tap Send on the card once, so Google lets MARSAD use their Gmail.' }; }
    return execPending();
  }
  if (p && p.card.state === 'pending') p.card.state = 'replaced';
  const card = Object.assign({ who: 'card', id: 'vc' + (++VO.seq), state: 'pending' }, plan.card);
  VO.lines.push(card); VO.pending = { key: plan.key, run: plan.run, card, at: Date.now() }; render();
  return { status: 'needs_confirmation', summary: plan.facts, note: 'A confirmation card is on screen. Say in one short Egyptian Arabic sentence what will be sent and to whom, and ask "أبعت؟". Call again with confirmed=true only after a clear yes.' };
}
async function execPending() {
  const p = VO.pending; if (!p) return { error: 'nothing_pending' };
  p.card.state = 'running'; render();
  try { const r = await execSend(p.run); p.card.state = 'done'; VO.pending = null; render(); return r; }
  catch (e) { p.card.state = 'failed'; p.card.err = e.message; VO.pending = null; render(); return { error: e.message }; }
}

/* ======================= audio in (mic) ======================= */
function prime() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!VO.inCtx || VO.inCtx.state === 'closed') VO.inCtx = new Ctx();
  if (VO.inCtx.state === 'suspended') VO.inCtx.resume().catch(() => {});
  outOn(); if (VO.outCtx.state === 'suspended') VO.outCtx.resume().catch(() => {});
}
function micOn() {
  if (VO.micP) return VO.micP; // one request at a time — never a second permission dialog
  VO.micP = (async () => {
    if (window.marsadShell?.mic) { const ok = await window.marsadShell.mic(); if (!ok) throw new Error('mic_denied'); }
    if (!VO.stream || !VO.stream.active) VO.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    prime();
    const ctx = VO.inCtx; if (ctx.state !== 'running') await ctx.resume().catch(() => {});
    const src = ctx.createMediaStreamSource(VO.stream), proc = ctx.createScriptProcessor(1024, 1, 1), ratio = ctx.sampleRate / 16000;
    let carry = new Float32Array(0), gateOpen = false, hot = 0, lastLoud = 0; const ring = [];
    VO.heard = 0; VO.floor = VO.floor || 0.004;
    // Noise gate: only real speech goes out. The floor learns the room; while MARSAD speaks the bar is higher so its own
    // voice from the speaker doesn't cut it off. The last ~0.3 s is kept and sent when the gate opens (first word kept).
    proc.onaudioprocess = e => {
      const inp = e.inputBuffer.getChannelData(0);
      let sum = 0; for (let i = 0; i < inp.length; i++) sum += inp[i] * inp[i];
      const lvl = Math.sqrt(sum / inp.length);
      if (lvl > 0.0005) VO.heard = Date.now();
      VO.level = VO.muted ? 0 : lvl; if (VO.level > 0.03) VO.lastAct = Date.now();
      const x = new Float32Array(carry.length + inp.length); x.set(carry); x.set(inp, carry.length);
      const n = Math.floor(x.length / ratio), pcm = new Int16Array(n);
      for (let i = 0; i < n; i++) { const a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio)); let t = 0; for (let j = a; j < b; j++) t += x[j]; const v = Math.max(-1, Math.min(1, t / (b - a))); pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff; }
      carry = x.slice(Math.floor(n * ratio));
      if (!n || VO.muted) { ring.length = 0; gateOpen = false; return; }
      const speaking = VO.sources.length > 0;
      if (lvl < VO.floor) VO.floor = VO.floor * 0.85 + lvl * 0.15; else if (!speaking && lvl < VO.floor * 4) VO.floor *= 1.004;
      VO.floor = Math.min(Math.max(VO.floor, 0.0015), 0.03);
      const bar = speaking ? Math.max(0.06, VO.floor * 8) : Math.max(0.01, VO.floor * 3.5), now = Date.now();
      if (lvl > bar) { hot++; lastLoud = now; } else { hot = 0; if (gateOpen && lvl > bar * 0.7) lastLoud = now; }
      if (!gateOpen && hot >= 3) { gateOpen = true; ring.forEach(c => micOut(c)); ring.length = 0; }
      if (gateOpen && now - lastLoud > 550) gateOpen = false;
      if (gateOpen) { micOut(pcm); VO.pendVoice = VO.pendVoice || !VO.ready; } else { ring.push(pcm); while (ring.length > 15) ring.shift(); micOut(new Int16Array(n)); }
    };
    src.connect(proc); const silent = ctx.createGain(); silent.gain.value = 0; proc.connect(silent); silent.connect(ctx.destination);
    VO.proc = proc; VO.src = src;
  })();
  VO.micP.catch(() => {}).finally(() => { VO.micP = null; });
  return VO.micP;
}
// Sends a mic chunk, or keeps it (up to ~4 s) while the call is connecting or reconnecting.
function micOut(pcm) {
  if (VO.ready && VO.ws?.readyState === 1) return send({ realtimeInput: { audio: { data: b64(pcm.buffer), mimeType: 'audio/pcm;rate=16000' } } });
  VO.pend.push(pcm); if (VO.pend.length > 190) VO.pend.shift();
}
function flushPend() { const p = VO.pend; VO.pend = []; const had = VO.pendVoice; VO.pendVoice = false; VO.saidEarly = had; if (had) p.forEach(c => send({ realtimeInput: { audio: { data: b64(c.buffer), mimeType: 'audio/pcm;rate=16000' } } })); }
function stopMic() {
  try { if (VO.proc) { VO.proc.onaudioprocess = null; VO.proc.disconnect(); } VO.src?.disconnect(); } catch { /* ignore */ }
  VO.stream?.getTracks().forEach(t => t.stop()); VO.inCtx?.close().catch(() => {});
  VO.stream = VO.inCtx = VO.proc = VO.src = null; VO.level = 0;
}
function b64(buf) { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }

/* ======================= audio out (24 kHz) ======================= */
function outOn() {
  if (VO.outCtx && VO.outCtx.state !== 'closed') return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  try { VO.outCtx = new Ctx({ sampleRate: 24000 }); } catch { VO.outCtx = new Ctx(); }
  VO.outGain = VO.outCtx.createGain(); VO.outGain.connect(VO.outCtx.destination);
}
function play(data, mime) {
  outOn();
  const rate = Number((/rate=(\d+)/.exec(mime || '') || [])[1]) || 24000, bin = atob(data), n = bin.length >> 1; if (!n) return;
  const f = new Float32Array(n);
  for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 0x8000) v -= 0x10000; f[i] = v / 0x8000; }
  const ctx = VO.outCtx; if (ctx.state === 'suspended') ctx.resume();
  const buf = ctx.createBuffer(1, n, rate); buf.copyToChannel(f, 0);
  const s = ctx.createBufferSource(); s.buffer = buf; s.connect(VO.outGain);
  const lead = VO.playAt > ctx.currentTime + 0.01 ? 0 : 0.18; // a fresh reply starts 0.18 s ahead: no break-up on a slow network
  const t = Math.max(ctx.currentTime + lead, VO.playAt); s.start(t); VO.playAt = t + buf.duration; VO.sources.push(s);
  s.onended = () => { VO.sources = VO.sources.filter(x => x !== s); if (!VO.sources.length && VO.state === 'speaking') { VO.lastAct = Date.now(); state('listening'); } };
  VO.lastAct = Date.now(); if (VO.state !== 'speaking') state('speaking');
}
function stopOut() { VO.sources.forEach(s => { try { s.onended = null; s.stop(); } catch { /* done */ } }); VO.sources = []; VO.playAt = 0; }

/* ======================= Gemini Live session ======================= */
const send = o => { if (VO.ws?.readyState === 1) VO.ws.send(JSON.stringify(o)); };
const sendText = t => send({ clientContent: { turns: [{ role: 'user', parts: [{ text: t }] }], turnComplete: true } });
async function token(pre) {
  if (pre) { try { return await pre; } catch { /* fresh one below */ } }
  try { return await voiceSession(); } catch (e) {
    if (/voice_daily_limit|voice_not_configured|not_allowed/.test(String(e?.message))) throw e;
    await new Promise(r => setTimeout(r, 700)); return voiceSession(); // Apps Script sometimes times out: once more
  }
}
async function connect(handle) {
  const pre = VO.pre; VO.pre = null;
  let sess = await token(pre && Date.now() - pre.at < 90000 ? pre.p : null);
  // The backend says which Live model this key can use (its own key/project may differ from Pulse's); then the pinned ones.
  const first = VO.model || sess.model, list = first ? [first, ...V_MODELS.filter(m => m !== first)] : V_MODELS.slice();
  let last;
  for (let i = 0; i < list.length; i++) {
    try { await socket(sess, list[i], handle); VO.model = list[i]; return; } catch (e) {
      last = e; if (/voice_timeout/.test(String(e?.message)) && i === 0) list.splice(1, 0, list[0]);
      handle = null; if (i + 1 < list.length) sess = await token(null); // a token works once
    }
  }
  throw last || new Error('voice_closed');
}
function socket(sess, model, handle) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ws = new WebSocket(sess.url + '?access_token=' + encodeURIComponent(sess.token));
    VO.ws = ws; VO.ready = false;
    const fail = why => { if (!settled) { settled = true; reject(new Error(why || 'voice_closed')); } };
    const timer = setTimeout(() => { fail('voice_timeout'); try { ws.close(); } catch { /* ignore */ } }, 12000);
    ws.onopen = () => send({ setup: {
      model,
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: sess.voice || 'Charon' } } } },
      systemInstruction: { parts: [{ text: vSystem() }] },
      tools: [{ functionDeclarations: vDecls() }],
      inputAudioTranscription: {}, outputAudioTranscription: {},
      realtimeInputConfig: { automaticActivityDetection: { startOfSpeechSensitivity: 'START_SENSITIVITY_HIGH', endOfSpeechSensitivity: 'END_SENSITIVITY_LOW', prefixPaddingMs: 300, silenceDurationMs: 650 } },
      contextWindowCompression: { slidingWindow: {} },
      sessionResumption: handle ? { handle } : {}
    } });
    ws.onmessage = ev => {
      (typeof ev.data === 'string' ? Promise.resolve(ev.data) : ev.data.text()).then(txt => {
        let m; try { m = JSON.parse(txt); } catch { return; }
        if (m.setupComplete) { VO.ready = true; clearTimeout(timer); if (!settled) { settled = true; resolve(); } flushPend(); return; }
        if (m.sessionResumptionUpdate) { const u = m.sessionResumptionUpdate; if (u.resumable !== false && u.newHandle) VO.handle = u.newHandle; return; }
        if (m.goAway) return;
        onMsg(m);
      });
    };
    ws.onerror = () => {};
    ws.onclose = e => {
      clearTimeout(timer);
      const was = VO.ready; VO.ready = false; if (VO.ws === ws) VO.ws = null;
      if (!settled) return fail(e.reason || 'voice_closed_' + e.code);
      if (was && VO.open) resume();
    };
  });
}
// Google ends Live connections every ~10 minutes (or the network blinks): reconnect quietly, same conversation.
async function resume() {
  if (VO.resuming) return; VO.resuming = true;
  for (let i = 0; i < (VO.handle ? 2 : 1); i++) { try { await connect(VO.handle || null); VO.resuming = false; VO.lastAct = Date.now(); return; } catch { /* again */ } }
  VO.resuming = false; end(); state('ended');
}
function onMsg(m) {
  const sc = m.serverContent;
  if (sc) {
    if (sc.interrupted) stopOut();
    if (sc.inputTranscription?.text) line('me', sc.inputTranscription.text);
    (sc.modelTurn?.parts || []).forEach(p => { if (p.inlineData && /audio/.test(p.inlineData.mimeType || '')) play(p.inlineData.data, p.inlineData.mimeType); });
    if (sc.outputTranscription?.text) line('ai', sc.outputTranscription.text);
    if (sc.turnComplete) { VO.cur = {}; if (!VO.toolBusy && !VO.sources.length && VO.state !== 'listening') state('listening'); }
    VO.lastAct = Date.now();
  }
  if (m.toolCall) tools(m.toolCall.functionCalls || []);
}
async function tools(calls) {
  VO.toolBusy = true; state('thinking'); VO.lastAct = Date.now();
  const out = [];
  for (const c of calls) {
    let res; try { res = await vRun(c.name, c.args || {}); } catch (e) { res = { error: String(e?.message || e) }; }
    if (!res || typeof res !== 'object' || Array.isArray(res)) res = { result: res };
    out.push({ id: c.id, name: c.name, response: res });
  }
  VO.lastAct = Date.now(); VO.toolBusy = false;
  send({ toolResponse: { functionResponses: out } });
}

async function start() {
  if (VO.state === 'connecting') return;
  try { prime(); } catch { /* again below */ }
  state('connecting'); VO.handle = null; VO.pend = []; VO.pendVoice = false; VO.saidEarly = false;
  try {
    VO.me = await getMe().catch(() => ({ viewer: true }));
    summary().catch(() => {}); // numbers ready before the first question
    const pid = (location.hash.match(/^#\/p\/([\w-]+)/) || [])[1]; if (pid) proj(pid).catch(() => {});
    // The mic is not required: if it fails, the session still works by typing (and the reason shows in the panel).
    const mic = VO.stream ? Promise.resolve() : micOn().then(() => null, e => e);
    await connect();
    const micErr = await mic;
    if (micErr) { VO.micP = null; VO.muted = true; }
    VO.lastAct = Date.now(); clearInterval(VO.idleT);
    // quiet for 2 minutes → pause (saves the free quota); one tap brings it back
    VO.idleT = setInterval(() => { if (VO.ready && !VO.sources.length && Date.now() - VO.lastAct > 120000) { end(); state('ended'); } }, 5000);
    state('listening', micErr ? errText(micErr) + ' تقدر تكتب سؤالك تحت.' : undefined); $('#vBtn')?.classList.add('live');
    setTimeout(() => { if (VO.ready && !VO.muted && VO.stream && !VO.heard) state(VO.state, 'المايك متوصل بس مفيش صوت داخل منه. راجع صلاحية المايك لمرصد من إعدادات الجهاز.'); }, 4000);
    if (VO.saidEarly) VO.greeted = true;
    else if (!VO.greeted) { VO.greeted = true; const n = say(session()?.name) || firstName(session()?.name); sendText(`[The user just opened MARSAD Voice${pid ? ' on the ' + (vById(pid)?.name || '') + ' page' : ''}. Greet ${n || 'them'} politely in a few formal Egyptian Arabic words and ask how you can help. No numbers yet.]`); }
  } catch (e) { end(); state('error', errText(e)); }
}
function end() {
  clearInterval(VO.idleT); VO.idleT = 0;
  const ws = VO.ws; VO.ws = null; VO.ready = false;
  if (ws) { try { ws.onclose = null; ws.close(1000); } catch { /* closed */ } }
  stopOut(); stopMic(); $('#vBtn')?.classList.remove('live');
}
function errText(e) {
  const m = String(e?.message || e);
  if (/mic_denied|NotAllowed|Permission/i.test(m)) return 'مرصد محتاج إذن المايك. افتح إعدادات الخصوصية واسمح للمايك، وبعدين جرّب تاني.';
  if (/voice_not_configured/.test(m)) return 'المساعد الصوتي لسه مش متفعّل على السيرفر.';
  if (/voice_daily_limit/.test(m)) return 'وصلت للحد اليومي للمساعد الصوتي. يرجع بكرة.';
  if (/NotFound|no.*device/i.test(m)) return 'مفيش مايك متوصل بالجهاز.';
  return 'مقدرتش أتوصل دلوقتي. جرّب تاني بعد شوية.' + (m && m !== 'undefined' ? ' (' + m.slice(0, 60) + ')' : '');
}

/* ======================= panel ======================= */
const LABEL = { idle: 'Tap to talk', connecting: 'Connecting…', listening: 'Listening', thinking: 'One moment…', speaking: 'Speaking', ended: 'Paused — tap to continue', error: 'Not connected' };
function state(s, note) { VO.state = s; if (note !== undefined) VO.note = note; render(); }
function line(who, text) {
  const cur = VO.cur || (VO.cur = {});
  if (cur[who]) cur[who].text += text; else { cur[who] = { who, text }; VO.lines.push(cur[who]); if (who === 'me') delete cur.ai; else delete cur.me; }
  VO.lines = VO.lines.slice(-60); render();
}
function render() {
  const dock = $('#vDock'); if (!dock) return;
  dock.querySelector('.v-state').textContent = LABEL[VO.state] || '';
  dock.querySelector('.v-note').textContent = VO.note || ''; dock.querySelector('.v-note').hidden = !VO.note;
  dock.dataset.state = VO.state;
  const log = dock.querySelector('.v-log');
  log.innerHTML = VO.lines.map(l => l.who === 'card' ? `<div class="v-card" data-s="${l.state}"><b>${esc(l.title)}</b>${l.rows.map(([k, v]) => `<div><span>${esc(k)}</span>${esc(v)}</div>`).join('')}
      ${l.state === 'pending' ? `${l.tap ? '<p class="v-res">Tap Send once so Google lets MARSAD use your Gmail.</p>' : ''}<p class="v-act"><button class="primary sm" type="button" data-vyes="${l.id}">Send</button><button class="ghost sm" type="button" data-vno="${l.id}">Cancel</button></p>`
        : `<p class="v-res">${{ running: 'Sending…', done: 'Sent from your Gmail', failed: 'Not sent: ' + esc(l.err || ''), cancelled: 'Cancelled', replaced: 'Changed' }[l.state] || ''}</p>`}</div>`
    : `<p class="v-l ${l.who}">${esc(l.text)}</p>`).join('') || '<p class="v-hint">مثلاً: «كام فريق دفع في سي بيرتش؟» · «وريني الفرق اللي لسه مستنية كيت» · «ابعت الأوفرفيو لطارق صلاح»</p>';
  log.scrollTop = log.scrollHeight;
  dock.querySelector('#vMute').textContent = VO.muted ? 'Unmute' : 'Mute';
  dock.querySelector('#vMute').hidden = !['listening', 'speaking', 'thinking'].includes(VO.state);
}
function openPanel() {
  VO.open = true; const dock = $('#vDock'); dock.hidden = false; requestAnimationFrame(() => dock.classList.add('in'));
  $('#vBtn').classList.add('on'); render();
  if (!['listening', 'speaking', 'thinking', 'connecting'].includes(VO.state)) start();
}
// Typed question: same session and tools as the voice; works without a mic.
async function typed(t) {
  if (!VO.ready) { if (VO.state !== 'connecting') await start(); else await new Promise(r => setTimeout(r, 1500)); if (!VO.ready) return; }
  VO.cur = {}; line('me', t); VO.cur = {}; VO.lastAct = Date.now();
  state('thinking'); sendText(t);
}
function closePanel() {
  VO.open = false; end(); $('#vBtn')?.classList.remove('on', 'live');
  const dock = $('#vDock'); dock?.classList.remove('in'); setTimeout(() => { if (!VO.open && dock) dock.hidden = true; }, 220);
  if (VO.pending?.card.state === 'pending') { VO.pending.card.state = 'cancelled'; VO.pending = null; }
  VO.greeted = false; state('idle');
}

/** Puts the voice button on the page (home and project pages). Returns a remover. */
// The super admin switched view (Super admin / Management / Team): stop, so the next session uses the new view's limits.
addEventListener('marsad:view', () => { VO.me = null; VO.data = {}; VO.at = {}; if (VO.state !== 'idle' && VO.state !== 'ended') { try { end(); state('ended'); } catch { /* not running */ } } });

export function mountVoice() {
  if ($('#vBtn')) return () => {};
  document.body.insertAdjacentHTML('beforeend', `<button id="vBtn" class="v-btn v-globe" type="button" aria-label="Talk to MARSAD"><canvas aria-hidden="true"></canvas><span class="v-tip">Talk to MARSAD</span></button>
    <aside id="vDock" class="v-dock" hidden aria-label="MARSAD Voice" dir="rtl"><header><div><b>MARSAD Voice</b><span class="v-state" aria-live="polite"></span></div><div><button class="ghost sm" id="vMute" type="button" hidden>Mute</button><button class="ghost sm" id="vX" type="button">Close</button></div></header>
    <p class="v-note" hidden></p><div class="v-log" aria-live="polite"></div><form class="v-type" id="vForm" autocomplete="off"><input id="vText" type="text" dir="auto" placeholder="أو اكتب سؤالك هنا" aria-label="Type a message"><button class="primary sm" type="submit">Send</button></form></aside>`);
  const btn = $('#vBtn'), dock = $('#vDock'), stopGlobe = mountGlobe(btn);
  // the token is asked for as soon as the pointer comes near (saves ~1 s when you click)
  btn.addEventListener('pointerenter', () => { if (VO.pre || VO.ready) return; const p = voiceSession(); VO.pre = { p, at: Date.now() }; p.catch(() => { if (VO.pre?.p === p) VO.pre = null; }); });
  btn.onclick = () => (VO.open ? (['ended', 'error', 'idle'].includes(VO.state) ? start() : closePanel()) : openPanel());
  dock.addEventListener('click', e => {
    if (e.target.closest('#vX')) return closePanel();
    if (e.target.closest('#vMute')) { VO.muted = !VO.muted; return render(); }
    if (e.target.closest('[data-vyes]') && VO.pending) { execPending().then(r => sendText(`[The user pressed Send on the card. Result: ${JSON.stringify(r)}. Tell them in one short sentence.]`)); return; }
    if (e.target.closest('[data-vno]') && VO.pending) { VO.pending.card.state = 'cancelled'; VO.pending = null; render(); sendText('[The user pressed Cancel on the card. Acknowledge in a few words.]'); return; }
    if (['ended', 'error'].includes(VO.state) && e.target.closest('.v-state')) start();
  });
  $('#vForm').addEventListener('submit', e => { e.preventDefault(); const i = $('#vText'), t = i.value.trim(); if (t) { i.value = ''; typed(t); } });
  $('#vText').addEventListener('keydown', e => e.stopPropagation());
  // The round button floats over the page. It shows only where nothing of the page is under it
  // (e.g. the empty space at the end of each page) or while the voice panel is open, so it never covers content.
  const covered = () => {
    const x0 = btn.offsetLeft, y0 = btn.offsetTop, w = btn.offsetWidth, h = btn.offsetHeight; // ignores the slide-away transform
    const pts = [[.5, .5], [.15, .15], [.85, .15], [.15, .85], [.85, .85]];
    return pts.some(([fx, fy]) => {
      const hit = document.elementsFromPoint(x0 + w * fx, y0 + h * fy).find(el => !btn.contains(el) && !dock.contains(el));
      return hit && hit !== document.body && hit !== document.documentElement && !hit.matches('main.page, #app');
    });
  };
  let raf = 0;
  const check = () => { raf = 0; btn.classList.toggle('v-hide', !VO.open && covered()); };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  const tick = setInterval(onScroll, 700); // pages and cards render after load
  onScroll();
  return () => { clearInterval(tick); removeEventListener('resize', onScroll); removeEventListener('scroll', onScroll); closePanel(); stopGlobe(); btn.remove(); dock.remove(); };
}
