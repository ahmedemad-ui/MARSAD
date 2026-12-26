// The numbers behind every card, chart and note — worked out once, so the Overview, the Infographic,
// After filtration and the PDFs always say the same thing.
// Each note answers three plain questions, like a line in a sheet: what are we missing · what it means · what to do.
import { statusOf, targetOf, rangeOf } from './status.js';
import { getSettings } from './store.js';

const DAY = 864e5;
// Whole-number percentages (Ahmed, Dec 12). Never shows 100% before the target is really reached.
export const pct = (a, b) => { if (!b) return 0; const r = Math.round(a / b * 100); return r >= 100 && a < b ? 99 : r; };
/** Whole-number shares of a total that always add up to exactly 100 (largest remainder). */
export function split100(values) {
  const tot = values.reduce((s, v) => s + (v || 0), 0);
  if (!tot) return values.map(() => 0);
  const raw = values.map(v => (v || 0) / tot * 100), out = raw.map(Math.floor);
  let left = 100 - out.reduce((s, v) => s + v, 0);
  raw.map((v, i) => [v - out[i], i]).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
  return out;
}
/** Girls and boys shares as whole numbers that add up to 100. */
export const genderPcts = (g, b) => { const [gp, bp] = split100([g || 0, b || 0]); return g + b ? { girlsPct: gp, boysPct: bp } : { girlsPct: null, boysPct: null }; };
export const unitOf = p => (p.kind === 'robotics' ? 'paid teams' : p.flex?.who || 'teams');
// “High Schools lead”, “MVP leads”.
export const leads = name => (/[^s]s$/i.test(name) ? 'lead' : 'leads');
export const LEVEL_NAMES = { GP: 'GP (university)', STEM: 'STEM (school)', Startups: 'Startups' };
export const todayIso = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** Counted teams: robotics = paid (numeric order ID); idea competitions = every registered team (no payment). */
export const counted = data => (data.lists?.teams || []).filter(t => t.paid);
/** Approved = passed filtration (any stage after "Registered"). */
export const approvedOf = data => counted(data).filter(t => t.stage && t.stage !== 'Registered');

/** A flexible project whose registration is over: nothing is "today" or "speeding up" any more. */
export const endedSeason = p => !!p.flex && ['closed', 'done'].includes(statusOf(p).key);
export const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
/** A track of the project with no team yet still shows, with 0. */
export const withAllTracks = (p, map) => (p.flex?.group === 'track' ? Object.fromEntries([...new Set([...(p.tracks || []), ...Object.keys(map || {})])].map(k => [k, map?.[k] || 0]).sort((a, b) => b[1] - a[1])) : byStageOrder(map));
export const placesOf = map => Object.entries(map || {}).sort((a, b) => (/^(not given|outside)/i.test(a[0]) - /^(not given|outside)/i.test(b[0])) || b[1] - a[1]);
export const realPlaces = map => placesOf(map).filter(x => !/^(not given|outside)/i.test(x[0]));
export const STARTUP_STAGES = ['Idea', 'Prototype', 'MVP', 'Seed', 'Growth'];
export const byStageOrder = map => Object.fromEntries([...STARTUP_STAGES.filter(k => map?.[k]), ...Object.keys(map || {}).filter(k => !STARTUP_STAGES.includes(k))].map(k => [k, map[k]]));

/** Per-day series from registration opening date up to today (falls back to earliest registration day or 21 days). */
export function daysSinceOpen(p, data = {}, maxDays = 400) {
  const s = getSettings(p.id), opens = s.dates?.opens || p.dates?.opens;
  const keys = Object.keys(data.byDay || {}).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
  let end = new Date(); end.setHours(0, 0, 0, 0);
  if (endedSeason(p) && keys.length) end = new Date(keys[keys.length - 1] + 'T00:00'); // closed: the chart stops at the last registration
  // Somebody registered before the opening day that was written (NASA): the chart starts with them, so its total is the project's total.
  const first = (p.flex || p.autoSheet) && keys[0] && opens && keys[0] < opens ? keys[0] : opens;
  let start = first ? new Date(first + 'T00:00') : (keys[0] ? new Date(keys[0] + 'T00:00') : new Date(end - 20 * DAY));
  if (isNaN(start.getTime()) || start > end) start = new Date(end - 20 * DAY);
  const minStart = new Date(end - (maxDays - 1) * DAY);
  if (start < minStart) start = minStart;
  const out = [];
  // Day by day on the calendar, not by adding 24 hours: when the clock changes, 24 hours later can be the same date again.
  for (let i = 0, d = new Date(start); d.getTime() <= end.getTime() + 12 * 36e5; i++, d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.push([k, data.byDay?.[k] || 0]);
  }
  return out;
}

/** A long season is drawn by week or by month, so the bars stay readable: after 35 days (flexible projects) or 90 days (the others).
 *  → { unit: 'day' | 'week' | 'month', list: [[first day, teams, last day], …] } */
export function bucketDays(p, days) {
  if (days.length <= (p.flex ? 35 : 90)) return { unit: 'day', list: days };
  const unit = days.length <= 126 ? 'week' : 'month', list = [];
  days.forEach(([k, v], i) => {
    const fresh = unit === 'week' ? i % 7 === 0 : i === 0 || k.slice(0, 7) !== days[i - 1][0].slice(0, 7);
    if (fresh) list.push([k, v, k]); else { const b = list[list.length - 1]; b[1] += v; b[2] = k; }
  });
  return { unit, list };
}
const fmtD = iso => new Date(iso + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** This season against last season ON THE SAME DAY since registration opened (day 1 = opening day).
 *  Last season is read from its own tab by the backend, cleaned the same way, before filtering. */
export function sameDay(p, data = {}) {
  const ly = data.lastYearLive, cum = ly?.cum;
  if (!cum?.all?.length) return null;
  const days = daysSinceOpen(p, data, 400), day = Math.max(1, days.length);
  const at = (arr, d) => (d < 1 ? 0 : arr[Math.min(d, arr.length) - 1] || 0);
  const lvl = k => ({ all: at(cum.all, k), GP: at(cum.GP, k), STEM: at(cum.STEM, k) });
  const now = lvl(day), wkStart = lvl(day - 7);
  const thisWeek = days.slice(-7).reduce((s, d) => s + d[1], 0);
  let peak = { n: 0, end: 0 };
  for (let i = 0; i < cum.all.length; i++) { const w = cum.all[i] - (i >= 7 ? cum.all[i - 7] : 0); if (w > peak.n) peak = { n: w, end: i + 1 }; }
  const dayDate = d => { const t = new Date(ly.opened + 'T00:00'); t.setDate(t.getDate() + d - 1); return fmtD(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`); };
  return { day, days, at: now, week: { all: now.all - wkStart.all, GP: now.GP - wkStart.GP, STEM: now.STEM - wkStart.STEM }, thisWeek,
    total: ly.total, byLevel: ly.byLevel, seasonDays: ly.days, opened: ly.opened, closed: ly.closed, openedText: fmtD(ly.opened), closedText: fmtD(ly.closed),
    after: ly.total - now.all, afterPct: pct(ly.total - now.all, ly.total), peak: { n: peak.n, from: Math.max(1, peak.end - 6), to: peak.end, fromText: dayDate(Math.max(1, peak.end - 6)), toText: dayDate(peak.end) },
    cum, laterRows: ly.laterRows || 0 };
}

/** Girls and boys among members whose gender is filled. Older backends sent girls only: boys are then
 *  worked out from the girls' share (girls ÷ gendered), never from all members. */
export function genderOf(d = {}) {
  const g = d.girls ?? null;
  let b = d.boys ?? null;
  if (b == null && g != null && d.girlsPct) b = Math.max(0, Math.round(g * 100 / d.girlsPct) - g);
  if (b == null && g != null && d.girlsPct === 0 && d.people) b = d.people;
  const known = g != null && b != null ? g + b : null;
  return { boys: b, gendered: known, ...(known ? genderPcts(g, b) : { boysPct: null }),
    genderMissing: known != null && d.people ? Math.max(0, d.people - known) : 0 };
}

/** On pages that list all projects, “AI & IoT” alone could be Egypt's or the UAE's. */
export const homeName = p => (p.id === 'iot-eg' ? p.name : p.short);

/** The tracks of a project, shown the way Egypt AI & IoT shows GP and STEM (Ahmed, Dec 23: Egypt is the model for every project).
 *  Always the same three calm colours, in this order: violet, green, blue. `of(team)` says if a team is in the track. */
/** NASA: how many people each team has ({ '1 person': 111, … }); the biggest sizes together. */
export function teamSizes(teams = []) {
  const o = {}, top = Math.max(0, ...teams.map(t => t.people || 0)), cap = Math.min(top, 6);
  for (let i = 1; i <= cap; i++) o[`${i}${i === 6 && top > 6 ? '+' : ''} ${i === 1 ? 'person' : 'people'}`] = 0;
  teams.forEach(t => { if (t.people > 0) { const i = Math.min(t.people, cap); o[`${i}${i === 6 && top > 6 ? '+' : ''} ${i === 1 ? 'person' : 'people'}`]++; } });
  return o;
}
export const TRACK_COLORS = { gp: '#7C63FF', stm: '#2FC28B', blu: '#3D9BE9' };
export function tracksOf(p) {
  const by = (key, label, short, cls, one) => ({ key, label, short, cls, one, color: TRACK_COLORS[cls], target: p.target?.byTrack?.[key] || null, of: t => t.track === key });
  if (p.id === 'iot-ae') return [by('High Schools', 'High Schools', 'Schools', 'stm', 'school'), by('Grad Projects', 'Grad Projects', 'GP', 'gp', 'university'), by('Startups', 'Startups', 'Startups', 'blu', 'startup')];
  if (p.flex?.group === 'stage') return [
    { key: 'MVP or later', label: 'MVP or later', short: 'MVP or later', cls: 'gp', color: TRACK_COLORS.gp, target: null, of: t => /mvp|seed|growth/i.test(t.track || '') },
    { key: 'Idea or prototype', label: 'Idea or prototype', short: 'Idea or prototype', cls: 'stm', color: TRACK_COLORS.stm, target: null, of: t => /idea|proto/i.test(t.track || '') }];
  if (p.kind === 'robotics' && p.tracks?.length) return p.tracks.slice(0, 3).map((k, i) => by(k, k, k, ['gp', 'stm', 'blu'][i], 'team'));
  return [];
}
/** One row per place with its teams, and how many of them are in each track. */
export function placeRows(p, list, tracks = tracksOf(p)) {
  const by = {}; list.forEach(t => { const g = t.country || 'Not given', o = (by[g] ||= { n: 0, k: tracks.map(() => 0) }); o.n++; tracks.forEach((x, i) => { if (x.of(t)) o.k[i]++; }); });
  const last = g => /^(not given|outside)/i.test(g);
  return Object.entries(by).sort((a, b) => last(a[0]) - last(b[0]) || b[1].n - a[1].n || a[0].localeCompare(b[0]));
}
/** A long season is read one month at a time, day by day, like Egypt's days. */
export function monthsOf(days) {
  const m = []; days.forEach(d => { const k = d[0].slice(0, 7); if (m[m.length - 1]?.key !== k) m.push({ key: k, n: 0, days: [] }); const x = m[m.length - 1]; x.n += d[1]; x.days.push(d); });
  return m;
}
/** The month shown first: this month while registration is open and has teams, else the one with the most teams. */
export const firstMonth = (p, months) => { const l = months[months.length - 1]; return (!endedSeason(p) && l?.n ? l : months.reduce((b, x) => (x.n > b.n ? x : b), months[0] || { n: -1 })).key; };

export function metrics(p, data = {}) {
  const st = statusOf(p), target = targetOf(p), range = rangeOf(p), v = data.teams || 0;
  const s = getSettings(p.id), opens = s.dates?.opens || p.dates?.opens, closes = st.closes || p.dates?.closes;
  let weekNew = data.weekNew || 0, prev = data.prevWeekNew, fullDays = false;
  // Every card of a page compares the same days: the last 7 full days with the 7 before (today is still counting). Egypt AI & IoT and Deep Tech keep their own cards.
  if (!range && !endedSeason(p)) { const f = daysSinceOpen(p, data).slice(0, -1); if (f.length >= 14) { const t = a => a.reduce((x, d) => x + d[1], 0); weekNew = t(f.slice(-7)); prev = t(f.slice(-14, -7)); fullDays = true; } }
  const todayNew = data.byDay?.[todayIso()] || 0;
  const activeDays = Object.values(data.byDay || {}).filter(x => x > 0).length;
  const daysOpen = opens ? Math.max(1, Math.ceil((Date.now() - new Date(opens + 'T00:00')) / DAY)) : Math.max(1, activeDays || 7);
  const weeksLeft = closes ? Math.max(0, Math.ceil((new Date(closes) - Date.now()) / (7 * DAY))) : null;
  const totalSpan = opens && closes ? Math.max(1, new Date(closes) - new Date(opens)) : null;
  const elapsedPct = totalSpan ? Math.min(100, Math.max(0, Math.round((Date.now() - new Date(opens)) / totalSpan * 100))) : null;
  const dayNo = opens ? Math.max(1, Math.ceil((Date.now() - new Date(opens + 'T00:00')) / DAY)) : null, dayAll = totalSpan ? Math.max(1, Math.round(totalSpan / DAY)) : null;
  const phase = endedSeason(p) ? 'Registration closed' : elapsedPct == null ? 'Registration open' : `${elapsedPct < 30 ? 'Early' : elapsedPct < 70 ? 'Middle' : 'Final'} stage · day ${Math.min(dayNo, dayAll)} of ${dayAll}`;
  const gap = target ? Math.max(0, target - v) : null;
  const promised = data.promised || 0;
  const coveragePct = target ? pct(v + promised, target) : null;
  const perDay = Math.round(v / daysOpen * 10) / 10;
  const change = prev == null ? null : weekNew - prev;
  const changePct = prev ? Math.round((weekNew - prev) / prev * 100) : null;
  const byLevel = data.byLevel || null;
  const govs = Object.entries(data.byGovernorate || {}).filter(([k]) => k && k !== 'Needs review').sort((a, b) => b[1] - a[1]);
  const approved = data.funnel?.[1]?.n ?? data.autoFiltration?.counts?.passed ?? null;
  const ly = data.lastYearLive || null;
  return { st, target, range, v, last: ly ? ly.total : (p.lastYear?.total || null), lastByLevel: ly ? ly.byLevel : (p.lastYear?.byLevel || null), sd: sameDay(p, data), opens, closes,
    todayNew, activeDays, daysOpen, weekNew, prev, fullDays, perDay, change, changePct, elapsedPct, phase,
    weeksLeft, gap, promised, coveragePct, byLevel, govs, unit: unitOf(p),
    people: data.people || null, girls: data.girls ?? null, girlsPct: data.girlsPct ?? null, ...genderOf(data), approved,
    passRate: approved != null && v ? pct(approved, v) : null };
}

const n = x => (x ?? 0).toLocaleString('en');

// ---------- notes (what we're missing · what it means · what to do) ----------
export const NOTES = {
  target(m) {
    if (!m.target) return { miss: 'No target set for this project.', means: 'With a target, MARSAD can show the progress here.', todo: 'Add the target in Settings.' };
    const left = Math.max(0, m.target - m.v);
    return left
      ? { miss: `${n(left)} ${m.unit} still needed to reach ${m.range ? `the minimum target (${n(m.range.low)} ${m.unit})` : `the target (${n(m.target)} ${m.unit})`}${m.range ? `, and ${n(m.range.high - m.v)} more ${m.unit} to reach the maximum target (${n(m.range.high)} ${m.unit})` : ''}.`,
        means: m.sd ? `Last year, the first ${n(m.sd.day)} days of registration brought ${n(m.sd.at.all)} teams in total. Its busiest 7 days were ${m.sd.peak.fromText} to ${m.sd.peak.toText} (${n(m.sd.peak.n)} teams).` : pct(m.v, m.target) >= 80 ? `${pct(m.v, m.target)}% of the target is already here.` : `Most ${m.unit} usually register in the last weeks, so early numbers look small.`,
        todo: m.promised ? `Follow up with the ${n(m.promised)} promised teams in the pipeline, and keep outreach going.` : 'Keep outreach going every week — do not wait for the last-minute rush.' }
      : { miss: 'Nothing — the target is reached.', means: m.range && m.v < m.range.high ? `${n(m.range.high - m.v)} more ${m.unit} to reach the maximum target (${n(m.range.high)} ${m.unit}).` : 'Above the target.', todo: 'Keep the quality high and watch duplicates.' };
  },
  level(m, key) {
    const r = m.range?.parts?.[key], v = m.byLevel?.[key] || 0;
    if (!r) return null;
    return v >= r[0]
      ? { miss: v >= r[1] ? 'Nothing — above the maximum target.' : `${n(r[1] - v)} more teams to reach the maximum target (${n(r[1])} teams).`, means: `${LEVEL_NAMES[key]} has reached its minimum target.`, todo: 'The other track may need more outreach.' }
      : { miss: `${n(r[0] - v)} more ${key} teams needed to reach the minimum target (${n(r[0])} teams).`, means: `${LEVEL_NAMES[key]} has ${pct(v, r[0])}% of its minimum target so far (${n(v)} of ${n(r[0])} teams).`, todo: key === 'GP' ? 'Reach universities: graduation-project supervisors and student clubs.' : 'Reach schools: STEM schools and science teachers.' };
  },
  perDay(m) {
    return { miss: m.todayNew ? 'Nothing today — registrations are flowing in.' : 'No new registrations recorded today yet.',
      means: `${n(m.todayNew)} teams today · an average of ${m.perDay} teams a day over the ${n(m.daysOpen)} days since registration opened.`,
      todo: 'Share today’s registration link with pending supervisors and active school partners.' };
  },
  speed(m) {
    if (m.unit === 'paid teams' && !m.v) return { miss: 'No team has paid yet.', means: 'Most teams pay in the last weeks before registration closes.', todo: 'Call the teams that registered and have not paid yet.' };
    if (m.daysOpen < 14) return { miss: `Registration opened ${n(m.daysOpen)} day${m.daysOpen === 1 ? '' : 's'} ago — too soon for a week-on-week view.`, means: 'The day-by-day bars above are the fair comparison for now; student competitions usually surge near the deadline.', todo: 'Keep outreach steady and check again once two full weeks have passed.' };
    if (m.change == null) return { miss: 'Not enough full weeks yet to compare.', means: 'Early weeks are usually quiet; most teams register in the later weeks.', todo: m.promised ? 'Follow up with the promised teams.' : 'Keep outreach steady and check again next week.' };
    const small = Math.abs(m.change) <= 2 || (m.changePct != null && Math.abs(m.changePct) < 10);
    if (small) return { miss: 'About the same pace as the 7 days before.', means: m.change ? `${m.change > 0 ? '+' : '−'}${n(Math.abs(m.change))} ${Math.abs(m.change) === 1 ? 'team' : 'teams'} compared with the 7 days before, too small to call a trend.` : 'The same number as the 7 days before.', todo: 'Keep outreach steady; look again next week.' };
    return m.change > 0 ? { miss: 'Nothing — more teams than the 7 days before.', means: `${n(m.change)} more teams${m.changePct ? ` (+${m.changePct}%)` : ''} than the 7 days before.`, todo: 'Keep this week’s outreach going.' }
      : m.change < 0 ? { miss: `The 7 days before brought ${n(-m.change)} more teams.`, means: 'Quieter weeks are usual before the final weeks of registration.', todo: m.unit === 'paid teams' ? 'Send a reminder to the interested schools and to the teams that have not paid yet.' : 'Send a reminder to the schools and universities that showed interest.' }
        : { miss: 'The same number of teams as the 7 days before.', means: `${n(m.weekNew)} teams in each of the two weeks.`, todo: m.promised ? 'Follow up with the promised teams.' : 'Keep outreach steady.' };
  },
  pipelineCoverage(m) {
    if (!m.target) return { miss: 'No target set for this project.', means: 'Set a target in Settings to see how much of it is covered.', todo: 'Add the target in Settings.' };
    return m.gap === 0 ? { miss: 'Target reached.', means: `${n(m.v - m.target)} ${m.unit} above the target.`, todo: 'Keep the quality checks going and prepare logistics and kits early.' }
      : { miss: `${n(m.gap)} ${m.unit} remaining to target${m.weeksLeft != null ? ` (${n(m.weeksLeft)} week${m.weeksLeft === 1 ? '' : 's'} to close)` : ''}.`,
        means: `${m.coveragePct}% of the target if all promised teams register: ${n(m.v)} registered + ${n(m.promised)} promised.`,
        todo: m.promised ? `Follow up with the ${n(m.promised)} promised teams first, then reach new schools and universities.` : 'Ask schools, universities and training centers to commit teams.' };
  },
  govs(m) {
    const known = m.govs.filter(g => g[0] && g[0] !== 'Needs review'), unk = m.govs.filter(g => !g[0] || g[0] === 'Needs review').reduce((s, g) => s + g[1], 0);
    const top = known[0], sum = m.govs.reduce((s, g) => s + g[1], 0), all = Math.max(sum, m.v || 0), unclear = Math.max(unk, all - sum + unk);
    if (!top) return { miss: 'No governorates yet.', means: '—', todo: 'Check the governorate column in the sheet.' };
    // Same base as the chart title (all teams), so the two numbers never disagree.
    return { miss: `Teams came from ${n(known.length)} of Egypt's 27 governorates so far.`, means: `${top[0]} gives ${pct(top[1], all)}% of all teams${unclear ? ` (${n(unclear)} teams have no clear governorate yet)` : ''}.`, todo: 'Plan outreach in the governorates with few or no teams.' };
  },
  levels(m) {
    const g = m.byLevel?.GP || 0, s = m.byLevel?.STEM || 0;
    if (!g && !s) return { miss: 'The school / university column is not read yet.', means: 'We cannot split STEM and GP.', todo: 'Check the column name in Settings.' };
    return { miss: m.range ? `To reach the target: ${n(Math.max(0, m.range.parts.GP[0] - g))} more GP (university) teams and ${n(Math.max(0, m.range.parts.STEM[0] - s))} more STEM (school) teams.` : '—',
      means: `GP is ${pct(g, g + s)}% of the teams, STEM ${pct(s, g + s)}%.`, todo: g / Math.max(1, m.range?.parts.GP[0] || 1) < s / Math.max(1, m.range?.parts.STEM[0] || 1) ? 'Universities need the next push.' : 'Schools need the next push.' };
  },
  girls(m) {
    if (m.girlsPct == null) return { miss: 'Genders are not filled yet.', means: '—', todo: 'Check the gender columns in the form.' };
    const gap = Math.abs((m.girlsPct ?? 0) - (m.boysPct ?? 0));
    return { miss: m.genderMissing ? `${n(m.genderMissing)} members have no gender in the form.` : (gap <= 10 ? 'Nothing — girls and boys are close to even.' : `Girls and boys differ by ${gap} percentage points.`),
      means: m.girls && m.boys ? ((lo, hi, a, b) => { const r = Math.round(lo / hi * 10); return r >= 10 ? 'About as many girls as boys.' : `About ${Math.max(1, r)} ${r <= 1 ? a.slice(0, -1) : a} for every 10 ${b}.`; })(Math.min(m.girls, m.boys), Math.max(m.girls, m.boys), m.girls < m.boys ? 'girls' : 'boys', m.girls < m.boys ? 'boys' : 'girls') : `Girls ${m.girlsPct}% (${n(m.girls)}) · Boys ${m.boysPct ?? '—'}% (${m.boys != null ? n(m.boys) : '—'}).`,
      todo: m.girlsPct < 40 ? 'Reach girls’ schools and women-in-tech groups.' : m.boysPct != null && m.boysPct < 40 ? 'Reach boys’ schools and tech clubs.' : 'Keep the balance in the next outreach.' };
  },

  vsLast(m) {
    const sd = m.sd; if (!sd) return null;
    const d = m.v - sd.at.all;
    return { miss: d >= 0 ? `No gap with last year: ${n(m.v)} teams in our first ${n(sd.day)} days of registration, ${n(d)} teams more than the ${n(sd.at.all)} teams of last year's first ${n(sd.day)} days.` : `${n(m.v)} teams in our first ${n(sd.day)} days of registration vs ${n(sd.at.all)} teams in last year's first ${n(sd.day)} days: ${n(-d)} teams to catch up.`,
      means: `Last year's first ${n(sd.day)} days brought ${n(sd.at.all)} ${sd.at.all === 1 ? 'team' : 'teams'} and most teams registered later, so keep the weekly outreach going to reach the target.`,
      todo: 'Keep contacting schools and universities every week; last year most teams registered in the late weeks.' };
  },
  filtration(m) {
    if (m.approved == null) return { miss: 'The after-filtration sheet is not linked.', means: 'We cannot compare before and after.', todo: 'Add its link in Settings.' };
    return { miss: `${n(m.v - m.approved)} ${m.v - m.approved === 1 ? 'team did not pass or is' : 'teams did not pass or are'} still under review.`, means: `${m.passRate}% of registered teams passed filtration.`, todo: 'Tell the teams that did not pass, and keep them for next year.' };
  }
};

/** Per-day counts for the last `days` days, oldest first: [[yyyy-mm-dd, n], …]. */
export function lastDays(byDay, days = 21) {
  const out = [], end = new Date(); end.setHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) { const d = new Date(end - i * DAY); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; out.push([k, byDay?.[k] || 0]); }
  return out;
}

/** Before vs after filtration, the same blocks as registration. */
export function beforeAfter(data) {
  const all = counted(data), ok = approvedOf(data);
  const sum = (l, k) => l.reduce((s, t) => s + (t[k] || 0), 0);
  const govs = l => new Set(l.map(t => t.governorate).filter(g => g && g !== 'Needs review')).size;
  const lv = (l, k) => l.filter(t => t.level === k).length;
  const boysOf = l => (l.some(t => t.boys != null) ? sum(l, 'boys') : Math.max(0, sum(l, 'people') - sum(l, 'girls')));
  const block = l => ({ teams: l.length, people: sum(l, 'people') || null, girls: sum(l, 'girls') || null, boys: boysOf(l) || null, govs: govs(l), countries: new Set(l.map(t => t.country).filter(c => c && !/^(not given|outside)/i.test(c))).size, GP: lv(l, 'GP'), STEM: lv(l, 'STEM') });
  return { before: block(all), after: block(ok), all, ok };
}

// "Are we speeding up?" — one plain answer, then the days with their numbers.
// Today is still being counted, so it is shown but never used in the comparison.
export function speedOf(days, unit = 'teams') {
  const paid = /paid/.test(unit);
  if (!days.some(d => d[1])) return { key: 'early', label: paid ? 'No paid team yet' : 'No teams yet', line: paid ? 'No team has paid since opening. The bars fill in as teams pay.' : 'No team has registered since opening. The bars fill in as teams come.' };
  const full = days.slice(0, -1), w = Math.min(7, Math.floor(full.length / 2));
  if (w < 1) return { key: 'early', label: 'Too early to tell', line: `Registration opened ${days.length === 1 ? 'today' : 'yesterday'}. We need two full days to compare.` };
  const sum = a => a.reduce((t, d) => t + d[1], 0);
  const recent = sum(full.slice(-w)), before = sum(full.slice(-2 * w, -w));
  const span = w === 1 ? ['Yesterday', 'the day before'] : [`Last ${w} full days`, `the ${w} days before`];
  const vs = `${span[0]}: ${n(recent)} ${recent === 1 ? 'team' : 'teams'} · ${span[1]}: ${n(before)}. Today is not counted until it ends.`;
  const pctTxt = before ? ` (${recent > before ? '+' : '−'}${Math.round(Math.abs(recent - before) / before * 100)}%)` : '';
  // A change under 10% (or of one or two teams) is normal day-to-day noise, not a trend.
  if (recent === before || (before && (Math.abs(recent - before) / before < 0.1 || Math.abs(recent - before) <= 2))) return { key: 'flat', label: 'About the same pace' + (recent === before ? '' : pctTxt), line: vs };
  return recent > before ? { key: 'up', label: 'Yes, speeding up' + pctTxt, line: vs } : { key: 'down', label: `${n(recent)} new ${recent === 1 ? unit.replace(/s$/, '') : unit} in the last ${w === 1 ? 'full day' : `${w} full days`}`, line: vs };
}

/** The same Overview numbers, counted on approved teams only (After filtration tab). */
export function afterData(data = {}) {
  const ok = approvedOf(data);
  const countMap = fn => ok.reduce((m, t) => { const k = fn(t); if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
  const sum = k => ok.reduce((s, t) => s + (t[k] || 0), 0);
  // Teams from an older backend have no "boys": then fall back to members − girls.
  const hasBoys = ok.some(t => t.boys != null);
  const ppl = sum('people'), g = sum('girls'), b = hasBoys ? sum('boys') : Math.max(0, ppl - g);
  const wkAgo = Date.now() - 7 * DAY, twoWks = Date.now() - 14 * DAY;
  const tms = t => new Date((t.date || '') + 'T00:00').getTime();
  return {
    ...data,
    lastYearLive: null, // last year has no filtering record: it is compared before filtering only
    teams: ok.length,
    byLevel: data.byLevel ? countMap(t => t.level) : null,
    byTrack: countMap(t => t.track),
    byGovernorate: countMap(t => t.governorate),
    byCountry: data.byCountry ? countMap(t => t.country) : data.byCountry,
    byEmirate: data.byEmirate ? countMap(t => t.governorate || t.track) : null,
    byDay: countMap(t => t.date),
    weekNew: ok.filter(t => tms(t) >= wkAgo).length,
    prevWeekNew: ok.filter(t => tms(t) >= twoWks && tms(t) < wkAgo).length,
    people: ppl || null,
    girls: g + b ? g : null,
    boys: g + b ? b : null,
    ...genderPcts(g, b),
    lists: { ...data.lists, teams: ok }
  };
}

// "This week's focus": the top three actions, most urgent first, from the live numbers only
// (no closing dates — they keep changing — and no comparison with last year).
const fmt = x => (x ?? 0).toLocaleString('en');
export function decisionsOf(live) {
  const out = [], pl = (x, a, b) => fmt(x) + ' ' + (x === 1 ? a : b);
  for (const r of live) {
    const { p, s } = r, short = homeName(p), id = p.id;
    if (!r.linked) { out.push({ id, short, score: 40, text: 'Connect its registration sheet so its numbers show here.' }); continue; }
    const q = s.questions || {};
    if (q.waiting) out.push({ id, short, score: 90 + q.waiting, text: `Answer ${pl(q.waiting, 'waiting website message', 'waiting website messages')}.` });
    if (p.kind === 'robotics' && s.pending) out.push({ id, short, score: 70 + s.pending, text: `Call or message the ${pl(s.pending, 'team that registered but has', 'teams that registered but have')} not paid yet, and remind them to pay.` });
    if (s.ideaToCheck) out.push({ id, short, score: 65 + s.ideaToCheck, text: `Open the filtration sheet and decide on ${pl(s.ideaToCheck, 'team idea', 'team ideas')} marked “MARSAD check” (MARSAD is not sure the idea fits the topic): keep the row or delete it.` });
    if (s.toCheck) out.push({ id, short, score: 60 + s.toCheck, text: `Check ${pl(s.toCheck, 'team', 'teams')} by hand in More details → Data checks.` });
    const range = p.target?.range;
    // A track with under 25% of its minimum target gets one line. The wording stays calm and positive for management:
    // never "behind" or "late", and early in the season no judging against the full-season target. It compares
    // with last year's first days (a total over the first N days), then names the track with the most room to grow.
    if (range && s.byLevel) {
      const WHO = { GP: ['university graduation-project (GP)', 'universities and student activity clubs'], STEM: ['school (STEM)', 'STEM schools and their teachers'] };
      const room = Object.entries(range).map(([lv, [lo]]) => ({ lv, lo, n: s.byLevel[lv] || 0 })).filter(x => x.lo && x.n < x.lo * 0.25)
        .map(x => ({ ...x, p: Math.round(x.n / x.lo * 100) })).sort((a, b) => a.p - b.p || a.lv.localeCompare(b.lv));
      const name = x => (WHO[x.lv] || [`${x.lv}`])[0], whom = x => (WHO[x.lv] || [, `${x.lv} teams`])[1];
      const cap = t => t.charAt(0).toUpperCase() + t.slice(1), sd = r.sd, tot = r.v || 0;
      const pace = sd ? `${fmt(tot)} teams in the first ${fmt(sd.day)} days of registration, vs ${fmt(sd.at.all)} teams in last year's first ${fmt(sd.day)} days. ` : `${fmt(tot)} teams registered so far. `;
      const share = x => x.n ? `${cap(name(x))} teams are ${fmt(x.n)} of the ${fmt(tot)}` : `No ${name(x)} teams among the ${fmt(tot)} yet`;
      if (room.length === 1) { const x = room[0];
        out.push({ id, short, score: 55, text: `${pace}${share(x)}, so this week reach ${whom(x)} to bring more ${x.lv} teams.` });
      } else if (room.length > 1) { const [a, b] = room;
        out.push({ id, short, score: 56, text: `${pace}${share(a)}, so this week reach ${whom(a)} first, then ${whom(b)}.` });
      }
    }
    if (s.prevWeekNew >= 5 && (s.weekNew || 0) < s.prevWeekNew * 0.6) out.push({ id, short, score: 50, text: `${fmt(s.weekNew || 0)} new teams in the last 7 days, after ${fmt(s.prevWeekNew)} teams in the 7 days before: a good week to send a reminder to schools and universities.` });
    if (s.girlsPct != null && s.people >= 20 && (s.girlsPct < 35 || s.girlsPct > 65)) {
      const low = s.girlsPct < 35 ? 'girls' : 'boys', share = low === 'girls' ? s.girlsPct : 100 - s.girlsPct;
      out.push({ id, short, score: 30, text: `${low === 'girls' ? 'Girls' : 'Boys'} are ${share}% of members: a chance to invite more ${low} in this week's outreach.` });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}

// "This week's focus" for the management view (Ahmed, Dec 26): no to-dos. One line per open project: where it
// stands and what the team is working on, and above all this year against last year, so success shows on the
// first page. The comparison is always the total over the first N days since registration opened, each year.
// Strongest results first; projects with no last-season sheet show their progress only. Never "behind" or "late".
export function highlightsOf(live) {
  const out = [], pl = (x, a, b) => fmt(x) + ' ' + (x === 1 ? a : b);
  for (const r of live) {
    const { p, s } = r, short = homeName(p), id = p.id;
    if (!r.linked) continue;
    const robo = p.kind === 'robotics', U = robo ? ['paid team', 'paid teams'] : ['team', 'teams'], tot = r.v || 0;
    const work = s.ideaToCheck ? `the team is reviewing ${pl(s.ideaToCheck, 'idea', 'ideas')} in filtration`
      : robo && s.pending ? `the team is following up on payment with ${pl(s.pending, 'team', 'teams')} that registered`
      : s.toCheck ? `the team is checking ${pl(s.toCheck, 'team', 'teams')} in the filtration sheet`
      : s.weekNew ? `${pl(s.weekNew, 'new ' + U[0], 'new ' + U[1])} joined in the last 7 days` : 'registration is open';
    const sd = r.sd;
    // Last season's sheet counts every registration, so robotics (paid teams this year) shows progress only.
    if (sd && !robo && sd.day >= 1) {
      const ly = sd.at.all, d = sd.day, days = d === 1 ? 'first day' : `first ${fmt(d)} days`;
      const diff = tot - ly, up = ly ? Math.round(diff / ly * 100) : null;
      const lead = diff > 0 && ly >= 10 && up >= 10 ? ` (+${fmt(up)}%)` : ''; // a % over a very small base reads as noise
      const text = diff >= 0
        ? `${pl(tot, U[0], U[1])} in the ${days} of registration, vs ${pl(ly, U[0], U[1])} in last year's ${days}${lead}; ${work}.`
        : `${pl(tot, U[0], U[1])} in the ${days} of registration; last year's ${days} brought ${pl(ly, U[0], U[1])}, and ${work}.`;
      out.push({ id, short, text, score: 200 + Math.max(-100, Math.min(diff, 5000)) / 50 }); // more extra teams = a stronger result
    } else {
      out.push({ id, short, text: `${pl(tot, U[0], U[1])} ${robo ? 'so far' : 'registered so far'}; ${work}.`, score: 100 + Math.min(tot, 999) / 10 });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}

/** Governorate rows (total, GP, STEM), biggest first; teams with no clear governorate come last as 'Needs review'. */
export function govRows(list = [], limit = 30) {
  const by = {}, unk = { n: 0, GP: 0, STEM: 0 };
  for (const t of list) { const g = t.governorate; const o = (!g || g === 'Needs review') ? unk : (by[g] ||= { n: 0, GP: 0, STEM: 0 }); o.n++; if (t.level === 'GP' || t.level === 'STEM') o[t.level]++; }
  const rowsG = Object.entries(by).sort((a, b) => b[1].n - a[1].n).slice(0, limit);
  if (unk.n) rowsG.push(['Needs review', unk]);
  return rowsG;
}

/** Kit plan rows (one per team, or per approved team), with what was saved in MARSAD — Data → KitPlan. */
export function kitPlanRows(p, data = {}) {
  const paid = () => counted(data);
  // Kits go to teams that passed filtration: robotics presets that say so, and every idea project with a filtration sheet.
  const base = p.kitsForApproved || (p.kind === 'ideas' && data.matching) ? paid().filter(t => t.stage && t.stage !== 'Registered') : paid();
  const saved = Object.fromEntries((data.kitPlan || []).map(r => [String(r['Team key']), r]));
  return base.map(t => { const r = saved[t.key] || {};
    return { key: t.key, team: t.team, supervisor: t.supervisor, phone: t.phone, email: t.email, kit: r['Kit type'] || (t.kit && t.kit !== 'No kit' && t.kit !== 'Has a kit' ? t.kit : ''),
      needed: r.Needed ?? '', missing: r.Missing ?? '', contact: r['Contact needed'] === true || r['Contact needed'] === 'TRUE', done: r.Done === true || r.Done === 'TRUE', note: r.Note || '', by: r.By || '', on: r.On || '',
      shipped: r.Shipped === true || r.Shipped === 'TRUE', shippedOn: r['Shipped on'] || '', org: t.org, level: t.track }; });
}
