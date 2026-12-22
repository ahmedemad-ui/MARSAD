// Day series across the clock change.  TZ=Africa/Cairo node tests/days.test.mjs
process.env.TZ = 'Africa/Cairo'; globalThis.localStorage = { getItem: () => null, setItem() {} };
const { daysSinceOpen, bucketDays } = await import('../src/lib/insight.js');
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const start = new Date(); start.setHours(12, 0, 0, 0); start.setDate(start.getDate() - 300); const last = new Date(); last.setHours(23, 0, 0, 0); const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const byDay = {}; for (const d = new Date(start); d <= last; d.setDate(d.getDate() + 1)) byDay[iso(d)] = 1;
const p = { id: 'x', flex: { who: 'teams' } }, days = daysSinceOpen(p, { byDay }), n = Object.keys(byDay).length;
ok(new Set(days.map(d => d[0])).size === days.length && days.length === n, `every date once: ${days.length}`);
const b = bucketDays(p, days); ok(b.unit === 'month' && b.list.reduce((s, x) => s + x[1], 0) === n, 'a long season by month, nothing lost');
ok(bucketDays(p, days.slice(-100)).unit === 'week' && bucketDays(p, days.slice(-30)).unit === 'day' && bucketDays({ id: 'y' }, days).unit === 'day', 'by week, by day; other projects unchanged');
