// High-registration days and what the data says about why (Ahmed, Dec 12–13).
// A high day = at least the number Ahmed writes for the project in Settings ("High day from"). With no number:
// double the project's own daily average since opening, and at least 3 teams (2 for robotics). Every high day is
// listed. When no day reaches it, the busiest day so far is shown with its reasons anyway. Only facts read from that day's teams are shown;
// anything inferred (a holiday) is labelled "Possible reason". Ahmed, Dec 13: the registration hour does not matter, so it is not used. When the teams of a day
// don't point to one school, supervisor, governorate, track or source, the card says so plainly.

import { placeOrgName } from './orgs.js';

const n = x => (x ?? 0).toLocaleString('en');
const pc = (a, b) => (b ? Math.round(a / b * 100) : 0);
const norm = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
const DAY = 864e5;

// Fixed-date official days off (same date every year). Moving holidays (Eid, Sham El-Nessim) are not listed.
const HOLIDAYS = {
  EG: { '01-07': 'Coptic Christmas (Egypt)', '01-25': 'Revolution Day (Egypt)', '04-25': 'Sinai Liberation Day (Egypt)', '05-01': 'Labour Day', '06-30': 'June 30 holiday (Egypt)', '07-23': 'Revolution Day (Egypt)', '10-06': 'Armed Forces Day (Egypt)' },
  AE: { '01-01': 'New Year\'s Day', '12-01': 'Commemoration Day (UAE)', '12-02': 'National Day (UAE)', '12-03': 'National Day (UAE)' }
};

/** Teams of a day grouped by a key; the biggest group first. */
function groups(list, keyOf, labelOf = keyOf) {
  const m = new Map();
  list.forEach(t => { const k = norm(keyOf(t)); if (!k) return; const g = m.get(k) || { label: String(labelOf(t)).trim(), n: 0 }; g.n++; m.set(k, g); });
  return [...m.values()].sort((a, b) => b.n - a.n);
}


/**
 * @param p project · @param data project data (lists.teams with date, org, supervisor, governorate, level, source)
 * @param days [[yyyy-mm-dd, n], …] since opening (daysSinceOpen) · @param m metrics (opens, closes)
 */
// Ahmed's numbers (Dec 13): a high day from 10 teams for these idea projects, 3 paid teams for robotics.
// The rest have no number yet (double the daily average). A number written in Settings wins.
export const HIGH_DAY = { 'safe-ai': 10, deeptech: 10, 'iot-eg': 10, 'iot-ae': 10, 'seaperch-na': 3, 'seaperch-wa': 3, minesweepers: 3, 'metal-monsters': 3 };
export const highDayOf = p => HIGH_DAY[p.id] || (/seaperch.*west\s*asia/i.test(p.name || '') ? 3 : null);

// Dec 26 (Ahmed): one fixed number (10) is unfair; each competition gets its own, from its own last season.
// The busiest 10% of last season's registration days: a high day = at least the smallest of them.
export function lastYearHigh(p, data) {
  const cum = data?.lastYearLive?.cum?.all;
  // Last season's sheet counts every registration, so robotics (paid teams) keeps its own number.
  if (p.kind === 'robotics' || !Array.isArray(cum) || cum.length < 7) return null;
  const daily = cum.map((v, i) => Math.max(0, (+v || 0) - (i ? +cum[i - 1] || 0 : 0)));
  if (!daily.some(Boolean)) return null;
  const sorted = [...daily].sort((a, b) => b - a), top = Math.max(1, Math.ceil(sorted.length * 0.1));
  return { need: Math.max(p.kind === 'robotics' ? 2 : 3, sorted[top - 1]), top, days: sorted.length };
}

export function highDays(p, data, days, m = {}, setNum = null) {
  const robo = p.kind === 'robotics';
  const floor = robo ? 2 : 3; // never call a 1-team day busy
  // Order: a number written in Settings, then last season's busiest days, then Ahmed's Dec 13 number, then double the average.
  const ly = +setNum > 0 ? null : lastYearHigh(p, data);
  const basis = +setNum > 0 ? 'settings' : ly ? 'lastYear' : highDayOf(p) ? 'fixed' : 'avg';
  if (!(+setNum > 0)) setNum = ly ? ly.need : highDayOf(p);
  const fromSettings = +setNum > 0;
  const total = days.reduce((s, d) => s + d[1], 0);
  const avg = days.length ? total / days.length : 0;
  const need = fromSettings ? Math.round(+setNum) : Math.max(floor, Math.ceil(2 * avg));
  const unitW = robo ? 'paid teams' : 'teams';
  const basisText = basis === 'lastYear' ? `last season's ${ly.top} busiest days (out of ${ly.days}) each had ${need} or more registered teams` : '';
  let teams = (data.lists?.teams || []).filter(t => t.paid !== false && t.date);
  if (p.id === 'iot-ae') teams = teams.map(t => ({ ...t, org: placeOrgName(t)?.name || '' }));
  const inWindow = new Set(days.map(d => d[0]));
  const all = teams.filter(t => inWindow.has(t.date));
  const share = (list, keyOf, label) => { const k = norm(label); const c = list.filter(t => norm(keyOf(t)) === k).length; return pc(c, list.length); };

  const reasonsOf = (date, count) => {
    const day = teams.filter(t => t.date === date), out = [];
    const N = day.length || count;
    // A school / supervisor / governorate / track counts when it brought 3+ teams, or 2 that are a quarter of the day.
    const several = k => k >= 3 || (k >= 2 && (robo || pc(k, N) >= 25));
    // "Usually" = the share on all the other days, so a big day doesn't lift its own baseline.
    const rest = all.filter(t => t.date !== date);
    const usualTxt = (list, keyOf, label, tail = '') => list.length >= 5 ? `; usually ${share(list, keyOf, label)}%${tail}` : '';
    // 1–3. Place first, then the people inside it (Ahmed, Dec 13: "4 from Fayoum, 3 of them registered by Ola").
    // A governorate is named when it brought several teams and it is above its share on the other days, or a
    // supervisor or school inside it explains part of it. Supervisors and schools outside a named governorate follow.
    const at = t => (p.flex ? t.country : t.governorate), govOk = t => at(t) && !/^(needs review|not given)$/i.test(at(t)); // Egypt: governorate · UAE: emirate · NASA: city · FinTech: country
    const supKey = t => t.email || t.supervisor, supLabel = t => t.supervisor || t.email;
    const othersG = rest.filter(govOk), shown = new Set();
    groups(day.filter(govOk), t => at(t)).filter(g => several(g.n)).slice(0, 3).forEach(g => {
      const inG = day.filter(t => govOk(t) && norm(at(t)) === norm(g.label));
      const sups = groups(inG, supKey, supLabel).filter(x => x.n >= 2), orgs = groups(inG, t => t.org).filter(x => x.n >= 2);
      const usual = othersG.length >= 5 ? share(othersG, t => at(t), g.label) : null, above = usual == null || pc(g.n, N) > usual;
      if (!above && !sups.length && !orgs.length) return;
      const inner = [...sups.slice(0, 2).map(x => `${n(x.n)} of them registered by ${x.label}`), ...orgs.slice(0, 2).map(x => `${n(x.n)} of them from ${x.label}`)];
      sups.forEach(x => shown.add('s:' + norm(x.label))); orgs.forEach(x => shown.add('o:' + norm(x.label)));
      // No other days to compare with (or too few teams on them): leave the comparison out, never a blank figure.
      const note = usual == null || !above ? '' : usual === 0 ? ` (${pc(g.n, N)}% of the day; none from ${g.label} on the other days)` : ` (${pc(g.n, N)}% of the day; usually ${usual}% on the other days)`;
      out.push({ kind: 'governorate', short: `${n(g.n)} from ${g.label}${inner.length ? `, ${inner[0]}` : ''}`, text: `${n(g.n)} of the ${n(N)} teams came from ${g.label}${inner.length ? `, ${inner.join(', ')}` : ''}${note}` });
    });
    const sups = groups(day, supKey, supLabel).filter(g => several(g.n) && !shown.has('s:' + norm(g.label)));
    if (sups.length) out.push({ kind: 'supervisor', short: sups.slice(0, 2).map(g => `${n(g.n)} by ${g.label}`).join(' · '), text: sups.slice(0, 3).map(g => `${g.label} registered ${n(g.n)} teams`).join(' · ') });
    const orgs = groups(day, t => t.org).filter(g => several(g.n) && !shown.has('o:' + norm(g.label)));
    if (orgs.length) out.push({ kind: 'school', short: orgs.slice(0, 2).map(g => `${n(g.n)} from ${g.label}`).join(' · '), text: orgs.slice(0, 3).map(g => `${n(g.n)} teams from ${g.label}`).join(' · ') + (orgs.length > 3 ? ` · ${n(orgs.length - 3)} more schools with several teams` : '') });
    // 4. One track far above its usual share (GP / STEM projects).
    const trk = t => t.level || (p.flex ? t.track : '');
    const lv = groups(day.filter(t => trk(t)), t => trk(t));
    if (lv[0] && several(lv[0].n) && pc(lv[0].n, N) >= 70) {
      const others = rest.filter(t => trk(t)), usual = share(others, t => trk(t), lv[0].label);
      if (others.length >= 5 && pc(lv[0].n, N) - usual >= 20) out.push({ kind: 'track', short: `${pc(lv[0].n, N)}% ${lv[0].label} (usually ${usual}%)`, text: `${n(lv[0].n)} of the ${n(N)} teams were ${lv[0].label === 'GP' ? 'GP (university)' : lv[0].label === 'STEM' ? 'STEM (school)' : lv[0].label} (${pc(lv[0].n, N)}%; usually ${usual}% on the other days)` });
    }
    // 5. What the teams answered to "How did you know about us?".
    const src = groups(day.filter(t => t.source), t => t.source);
    if (src[0] && several(src[0].n) && pc(src[0].n, N) >= 40) {
      const others = rest.filter(t => t.source);
      out.push({ kind: 'source', short: `${pc(src[0].n, N)}% knew us from "${src[0].label}"`, text: `${n(src[0].n)} of the ${n(N)} teams said they knew about us from "${src[0].label}" (${pc(src[0].n, N)}%${usualTxt(others, t => t.source, src[0].label, ' on the other days')})` });
    }
    // 7. The day itself.
    const d = new Date(date + 'T00:00');
    if (days[0] && date === days[0][0]) out.push({ kind: 'day', short: 'First day of registration', text: 'It was the first day of registration' });
    if (m.closes) {
      const left = Math.round((new Date(String(m.closes).slice(0, 10) + 'T00:00') - d) / DAY);
      if (left >= 0 && left <= 3) out.push({ kind: 'day', short: left === 0 ? 'Last day of registration' : `${n(left)} day${left === 1 ? '' : 's'} before closing`, text: left === 0 ? 'It was the last day of registration' : `It was ${n(left)} day${left === 1 ? '' : 's'} before registration closed` });
    }
    const md = date.slice(5), hol = HOLIDAYS[/uae|-ae|emirat/i.test(`${p.id} ${p.name}`) ? 'AE' : 'EG'][md];
    if (hol) out.push({ kind: 'day', possible: true, short: hol, text: `It was ${hol}, a day off` });
    return out;
  };

  // Every day that reached the number, biggest first. If none did, the busiest day so far (at least `floor`).
  const sorted = [...days].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const day = ([date, count]) => ({ date, n: count, times: avg ? Math.round(count / avg * 10) / 10 : null, reasons: reasonsOf(date, count) });
  const list = sorted.filter(([, v]) => v >= need).map(day);
  const busiest = !list.length && sorted[0] && sorted[0][1] >= floor ? day(sorted[0]) : null;
  const count = Object.fromEntries(days);
  return { why: date => reasonsOf(date, count[date] || 0), isHigh: date => (count[date] || 0) >= need, list, busiest, avg: Math.round(avg * 10) / 10, need, fromSettings, basis, basisText, hasDetails: teams.some(t => t.org || t.supervisor || t.governorate || (p.flex && t.country)) };
}
