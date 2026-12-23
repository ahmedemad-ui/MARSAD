// A project's status comes from its dates (Settings can override them).
// Live → between opens and closes · Soon → before opens · Closed → after closes · Done → after the event.

import { getSettings } from './store.js';

const fmt = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function statusOf(p, now = new Date()) {
  const s = getSettings(p.id);
  const d = { ...(p.dates || {}), ...(s.dates || {}) };
  if (p.closedNow && !s.dates) return { key: 'closed', label: 'Closed' };
  if (p.liveNow && !s.dates) return { key: 'live', label: 'Live' };
  const t = now.getTime();
  if (d.done && t >= +new Date(d.done)) return { key: 'done', label: 'Done' };
  if (d.closes && t >= +new Date(d.closes)) return { key: 'closed', label: 'Closed' };
  // quietDate (Fanni Mobtaker): Closed like the others until its day, then Live by itself (Ahmed, Dec 23).
  if (p.quietDate && d.opens && t < +new Date(d.opens)) return { key: 'closed', label: 'Closed' };
  if (d.opens && t < +new Date(d.opens)) return { key: 'soon', label: 'Opens ' + fmt(d.opens), opens: d.opens };
  if (d.opens) return { key: 'live', label: 'Live', closes: d.closes };
  return { key: 'unknown', label: 'Set dates' };
}

// Target: the one in Settings, else the agreed one, else last year + 10%.
// A range target (GP 250–300 + STEM 200–250) counts its low end as "the target"; the high end is the stretch.
export function targetOf(p) {
  const s = getSettings(p.id);
  if (s.target) return s.target;
  if (p.target?.total) return p.target.total;
  if (p.target?.range) return rangeOf(p).low;
  if (p.lastYear?.total) return Math.round(p.lastYear.total * 1.1);
  return null;
}

// { low, high, parts: { GP: [250, 300], STEM: [200, 250] } } or null.
export function rangeOf(p) {
  const r = p.target?.range; if (!r) return null;
  const v = Object.values(r);
  return { low: v.reduce((n, x) => n + x[0], 0), high: v.reduce((n, x) => n + x[1], 0), parts: r };
}

// A project whose registration is over but whose numbers are still shown: “Last edition (2026)”, so nobody takes them for this season's.
export function lastEdition(p, s) {
  if (!s?.teams || !['closed', 'done'].includes(statusOf(p).key)) return '';
  const y = Object.keys(s.byDay || {}).filter(k => s.byDay[k]).sort().pop()?.slice(0, 4);
  return `Last edition${y ? ` (${y})` : ''}`;
}

// One order everywhere (Home, the project menu, the overview email; Ahmed, Dec 23): by country; in each country the open
// projects first, then the ones opening soon, then the last editions, then the closed ones; most registrations first.
export const REGIONS = [['EG', 'Egypt'], ['AE', 'UAE & Oman'], ['ARAB', 'Arab region']];
const RANK = { live: 0, soon: 1 };
export function rankOf(p, s) { return RANK[statusOf(p).key] ?? (s?.teams ? 2 : 3); }
export function sortProjects(list, sum = {}) {
  const reg = p => { const i = REGIONS.findIndex(r => r[0] === p.region); return i < 0 ? 9 : i; };
  return [...list].sort((a, b) => reg(a) - reg(b) || rankOf(a, sum[a.id]) - rankOf(b, sum[b.id]) || (sum[b.id]?.teams || 0) - (sum[a.id]?.teams || 0)
    || String(statusOf(a).opens || '').localeCompare(String(statusOf(b).opens || '')) || a.name.localeCompare(b.name));
}
