// High-registration days and what the data says about why (Ahmed, Dec 12–13).
// A high day = at least double the project's own daily average since opening, and at least a floor:
// 10 teams for the big idea projects, 3 for robotics. Only facts read from that day's teams are shown;
// anything inferred (a holiday) is labelled "Possible reason". Ahmed, Dec 13: the registration hour does not matter, so it is not used. When the teams of a day
// don't point to one school, supervisor, governorate, track or source, the card says so plainly.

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
export function highDays(p, data, days, m = {}) {
  const robo = p.kind === 'robotics';
  const floor = robo ? 3 : 10, many = robo ? 2 : 3;
  const total = days.reduce((s, d) => s + d[1], 0);
  const avg = days.length ? total / days.length : 0;
  const need = Math.max(floor, Math.ceil(2 * avg));
  const teams = (data.lists?.teams || []).filter(t => t.paid !== false && t.date);
  const inWindow = new Set(days.map(d => d[0]));
  const all = teams.filter(t => inWindow.has(t.date));
  const share = (list, keyOf, label) => { const k = norm(label); const c = list.filter(t => norm(keyOf(t)) === k).length; return pc(c, list.length); };

  const reasonsOf = (date, count) => {
    const day = teams.filter(t => t.date === date), out = [];
    const N = day.length || count;
    // "Usually" = the share on all the other days, so a big day doesn't lift its own baseline.
    const rest = all.filter(t => t.date !== date);
    const usualTxt = (list, keyOf, label, tail = '') => list.length ? `; usually ${share(list, keyOf, label)}%${tail}` : '';
    // 1. One school or university sent several teams.
    const orgs = groups(day, t => t.org).filter(g => g.n >= many);
    if (orgs.length) out.push({ kind: 'school', text: orgs.slice(0, 3).map(g => `${n(g.n)} teams from ${g.label}`).join(' · ') + (orgs.length > 3 ? ` · ${n(orgs.length - 3)} more schools with ${many}+ teams` : '') });
    // 2. The same teacher or supervisor registered several teams.
    const sups = groups(day, t => t.email || t.supervisor, t => t.supervisor || t.email).filter(g => g.n >= many);
    if (sups.length) out.push({ kind: 'supervisor', text: sups.slice(0, 3).map(g => `${g.label} registered ${n(g.n)} teams`).join(' · ') });
    // 3. Most teams came from one governorate (more than half, and above its usual share).
    const govs = groups(day.filter(t => t.governorate && t.governorate !== 'Needs review'), t => t.governorate);
    if (govs[0] && govs[0].n >= many && govs[0].n * 2 > N) {
      const others = rest.filter(t => t.governorate && t.governorate !== 'Needs review');
      if (!others.length || pc(govs[0].n, N) > share(others, t => t.governorate, govs[0].label))
        out.push({ kind: 'governorate', text: `${n(govs[0].n)} of the ${n(N)} teams came from ${govs[0].label} (${pc(govs[0].n, N)}%${usualTxt(others, t => t.governorate, govs[0].label, ' on the other days')})` });
    }
    // 4. One track far above its usual share (GP / STEM projects).
    const lv = groups(day.filter(t => t.level), t => t.level);
    if (lv[0] && lv[0].n >= many && pc(lv[0].n, N) >= 70) {
      const others = rest.filter(t => t.level), usual = share(others, t => t.level, lv[0].label);
      if (others.length && pc(lv[0].n, N) - usual >= 20) out.push({ kind: 'track', text: `${n(lv[0].n)} of the ${n(N)} teams were ${lv[0].label === 'GP' ? 'GP (university)' : lv[0].label === 'STEM' ? 'STEM (school)' : lv[0].label} (${pc(lv[0].n, N)}%; usually ${usual}% on the other days)` });
    }
    // 5. What the teams answered to "How did you know about us?".
    const src = groups(day.filter(t => t.source), t => t.source);
    if (src[0] && src[0].n >= many && pc(src[0].n, N) >= 40) {
      const others = rest.filter(t => t.source);
      out.push({ kind: 'source', text: `${n(src[0].n)} of the ${n(N)} teams said they knew about us from "${src[0].label}" (${pc(src[0].n, N)}%${usualTxt(others, t => t.source, src[0].label, ' on the other days')})` });
    }
    // 7. The day itself.
    const d = new Date(date + 'T00:00');
    if (days[0] && date === days[0][0]) out.push({ kind: 'day', text: 'It was the first day of registration' });
    if (m.closes) {
      const left = Math.round((new Date(String(m.closes).slice(0, 10) + 'T00:00') - d) / DAY);
      if (left >= 0 && left <= 3) out.push({ kind: 'day', text: left === 0 ? 'It was the last day of registration' : `It was ${n(left)} day${left === 1 ? '' : 's'} before registration closed` });
    }
    const md = date.slice(5), hol = HOLIDAYS[/uae|-ae|emirat/i.test(`${p.id} ${p.name}`) ? 'AE' : 'EG'][md];
    if (hol) out.push({ kind: 'day', possible: true, text: `It was ${hol}, a day off` });
    return out;
  };

  const list = days.filter(([, v]) => v >= need).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .map(([date, count]) => ({ date, n: count, times: avg ? Math.round(count / avg * 10) / 10 : null, reasons: reasonsOf(date, count) }));
  return { list, avg: Math.round(avg * 10) / 10, need, floor, hasDetails: teams.some(t => t.org || t.supervisor || t.governorate) };
}
