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
