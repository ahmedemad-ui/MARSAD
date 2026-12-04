// The numbers behind every card, chart and note — worked out once, so the Overview, the Infographic,
// After filtration and the PDFs always say the same thing.
// Each note answers three plain questions, like a line in a sheet: what are we missing · what it means · what to do.
import { statusOf, targetOf, rangeOf } from './status.js';

const DAY = 864e5;
export const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
export const unitOf = p => (p.kind === 'robotics' ? 'paid teams' : 'teams');
export const LEVEL_NAMES = { GP: 'GP (university)', STEM: 'STEM (school)' };

/** Counted teams: robotics = paid (has an order ID); idea competitions = every registered team (no payment). */
export const counted = data => (data.lists?.teams || []).filter(t => t.paid);
/** Approved = passed filtration (any stage after "Registered"). */
export const approvedOf = data => counted(data).filter(t => t.stage && t.stage !== 'Registered');

export function metrics(p, data = {}) {
  const st = statusOf(p), target = targetOf(p), range = rangeOf(p), v = data.teams || 0;
  const closes = st.closes || p.dates?.closes;
  const weekNew = data.weekNew || 0, prev = data.prevWeekNew;
  const weeksLeft = closes ? Math.max(.1, (new Date(closes) - Date.now()) / (7 * DAY)) : null;
  const gap = target ? Math.max(0, target - v) : null;
  const needWeek = weeksLeft && gap != null ? Math.ceil(gap / weeksLeft) : null;
  const perDay = Math.round(weekNew / 7 * 10) / 10;
  const change = prev == null ? null : weekNew - prev;
  const changePct = prev ? Math.round((weekNew - prev) / prev * 100) : null;
  const byLevel = data.byLevel || null;
  const govs = Object.entries(data.byGovernorate || {}).filter(([k]) => k && k !== 'Needs review').sort((a, b) => b[1] - a[1]);
  const approved = data.funnel?.[1]?.n ?? null;
  return { st, target, range, v, last: p.lastYear?.total || null, lastByLevel: p.lastYear?.byLevel || null, closes, weekNew, prev, perDay, change, changePct,
    weeksLeft: weeksLeft == null ? null : Math.ceil(weeksLeft), gap, needWeek, byLevel, govs, unit: unitOf(p),
    people: data.people || null, girls: data.girls ?? null, girlsPct: data.girlsPct ?? null, approved, promised: data.promised || 0,
    passRate: approved != null && v ? pct(approved, v) : null };
}

const n = x => (x ?? 0).toLocaleString('en');

// ---------- notes (what we're missing · what it means · what to do) ----------
export const NOTES = {
  target(m) {
    if (!m.target) return { miss: 'No target set for this project.', means: 'We cannot say if we are ahead or behind.', todo: 'Add the target in Settings.' };
    const left = Math.max(0, m.target - m.v);
    return left
      ? { miss: `${n(left)} ${m.unit} to reach ${m.range ? 'the low end of the target' : 'the target'}${m.range ? ` (${n(m.range.high - m.v)} to the high end)` : ''}.`,
        means: m.last ? (m.v >= m.last ? 'We are already above last year’s final number.' : `Last year ended at ${n(m.last)}. Most teams usually register in the last weeks.`) : 'Most teams usually register in the last weeks.',
        todo: m.promised ? `Follow up the ${n(m.promised)} promised teams in the pipeline, and keep outreach going.` : 'Keep outreach going every week — do not wait for the last-minute rush.' }
      : { miss: 'Nothing — the target is reached.', means: m.range && m.v < m.range.high ? `${n(m.range.high - m.v)} more reach the high end of the range.` : 'We are above target.', todo: 'Keep the quality high and watch duplicates.' };
  },
  level(m, key) {
    const r = m.range?.parts?.[key], v = m.byLevel?.[key] || 0;
    if (!r) return null;
    return v >= r[0]
      ? { miss: v >= r[1] ? 'Nothing — above the range.' : `${n(r[1] - v)} to the high end (${n(r[1])}).`, means: `${LEVEL_NAMES[key]} is on target.`, todo: 'Shift some outreach to the other level if it is behind.' }
      : { miss: `${n(r[0] - v)} ${key} teams to the low end (${n(r[0])}).`, means: `${LEVEL_NAMES[key]} is ${pct(v, r[0])}% of the way.`, todo: key === 'GP' ? 'Reach universities: graduation-project supervisors and student clubs.' : 'Reach schools: STEM schools and science teachers.' };
  },
  perDay(m) {
    return { miss: m.needWeek != null ? `We need about ${n(Math.ceil(m.needWeek / 7))} a day to finish on time.` : 'The closing date is not set, so the needed pace is unknown.',
      means: m.perDay ? `At ${m.perDay} a day we get about ${n(Math.round(m.perDay * 7))} a week.` : 'No teams registered in the last 7 days.',
      todo: m.closes ? 'Compare this with the daily need every morning.' : 'Add the closing date in Settings.' };
  },
  week(m) {
    return { miss: m.needWeek != null && m.weekNew < m.needWeek ? `${n(m.needWeek - m.weekNew)} short of what we need this week.` : 'Nothing this week.',
      means: m.prev == null ? 'First week of numbers.' : `The week before had ${n(m.prev)}.`,
      todo: 'Tap the number to see this week’s teams and thank their supervisors.' };
  },
  speed(m) {
    if (m.change == null) return { miss: 'Only one week of numbers so far.', means: 'The trend shows from next week.', todo: 'Check again next week.' };
    return m.change > 0 ? { miss: 'Nothing — faster than last week.', means: `Up ${n(m.change)}${m.changePct != null ? ` (+${m.changePct}%)` : ''} on the week before.`, todo: 'Keep what worked this week (posts, school visits, calls).' }
      : m.change < 0 ? { miss: `${n(-m.change)} fewer teams than the week before.`, means: 'Registration is slowing down.', todo: 'Push a reminder to schools and universities this week.' }
        : { miss: 'No change on the week before.', means: 'Same pace.', todo: 'A small push now gives a better last-minute rush.' };
  },
  need(m) {
    if (m.needWeek == null) return { miss: m.target ? 'The closing date.' : 'The target and the closing date.', means: 'We cannot work out the weekly need.', todo: 'Add them in Settings.' };
    return m.gap === 0 ? { miss: 'Nothing — target reached.', means: 'Any team from now is above target.', todo: 'Keep the pace for a safe margin.' }
      : { miss: `${n(m.gap)} ${m.unit} in ${n(m.weeksLeft)} week${m.weeksLeft === 1 ? '' : 's'}.`, means: m.weekNew >= m.needWeek ? 'At this week’s pace we make it.' : `We are ${n(m.needWeek - m.weekNew)} a week behind. Targets are often met at the last minute, but do not count on it.`,
        todo: m.weekNew >= m.needWeek ? 'Keep the current outreach.' : 'Plan extra outreach now, not in the last week.' };
  },
  govs(m) {
    const top = m.govs[0], all = m.govs.reduce((s, g) => s + g[1], 0);
    if (!top) return { miss: 'No governorates yet.', means: '—', todo: 'Check the governorate column in the sheet.' };
    return { miss: `${n(m.govs.length)} of 27 governorates so far.`, means: `${top[0]} gives ${pct(top[1], all)}% of the teams.`, todo: 'Plan outreach in the governorates with few or no teams.' };
  },
  levels(m) {
    const g = m.byLevel?.GP || 0, s = m.byLevel?.STEM || 0;
    if (!g && !s) return { miss: 'The school / university column is not read yet.', means: 'We cannot split STEM and GP.', todo: 'Check the column name in Settings.' };
    return { miss: m.range ? `GP ${n(Math.max(0, m.range.parts.GP[0] - g))} · STEM ${n(Math.max(0, m.range.parts.STEM[0] - s))} to the low end.` : '—',
      means: `GP is ${pct(g, g + s)}% of the teams, STEM ${pct(s, g + s)}%.`, todo: g / Math.max(1, m.range?.parts.GP[0] || 1) < s / Math.max(1, m.range?.parts.STEM[0] || 1) ? 'Universities need the next push.' : 'Schools need the next push.' };
  },
  girls(m) {
    if (m.girlsPct == null) return { miss: 'Genders are not filled yet.', means: '—', todo: 'Check the gender columns in the form.' };
    return { miss: m.girlsPct < 50 ? `${50 - m.girlsPct} points to an even split.` : 'Nothing — at least half are girls.', means: `${m.girlsPct}% of ${n(m.people)} members are girls.`, todo: m.girlsPct < 40 ? 'Invite girls’ schools and women-in-tech clubs.' : 'Keep it up.' };
  },
  filtration(m) {
    if (m.approved == null) return { miss: 'The after-filtration sheet is not linked.', means: 'We cannot compare before and after.', todo: 'Add its link in Settings.' };
    return { miss: `${n(m.v - m.approved)} teams did not pass.`, means: `${m.passRate}% of registered teams passed filtration.`, todo: 'Tell the teams that did not pass, and keep them for next year.' };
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
  const block = l => ({ teams: l.length, people: sum(l, 'people') || null, girls: sum(l, 'girls') || null, govs: govs(l), GP: lv(l, 'GP'), STEM: lv(l, 'STEM') });
  return { before: block(all), after: block(ok), all, ok };
}
