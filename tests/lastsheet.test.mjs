// Last season in a workbook of its own (Settings → "Last-year sheet link"): a tab per level, counted from its first day.  Made-up teams.
import { P, setting, newBook, Sheet } from './rules.setup.mjs';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const GH = ['Date|hidden-2', 'Time|hidden-3', 'University/Institution|text-1', 'Team Name|text-2', 'Supervisor Email Address|email-7', 'Member 1: Email Address|email-2'];
const HH = ['Date|hidden-1', 'Time|hidden-2', 'School Name|text-1', 'Team Name|text-4', 'Supervisor Email Address|email-7', 'Member 1: Email Address|email-2'];
const d = (dd, mm, yy) => `${String(dd).padStart(2, '0')}/${String(mm).padStart(2, '0')}/${yy}`;
const ly = newBook('Deep Tech 2026 Database');
ly.s.push(new Sheet('Contact Us Responses', [['Date|h', 'Name|n'], [d(1, 1, 2026), 'Someone']]),
  new Sheet('Graduation Projects Submissions', [GH, [d(4, 1, 2026), '8:00 am', 'Uni A', 'Wings', 'a@ex.com', 'a1@ex.com'], [d(4, 1, 2026), '9:00 am', 'Uni B', 'Factory', 'b@ex.com', 'b1@ex.com'], [d(20, 1, 2026), '9:00 am', 'Uni C', 'Late', 'c@ex.com', 'c1@ex.com']]),
  new Sheet('High Schools Submission', [HH, [d(1, 1, 2026), '10:00 pm', 'STEM School', 'Green', 's@ex.com', 's1@ex.com'], [d(5, 1, 2026), '5:00 pm', 'Lang School', 'Fraud', 't@ex.com', 't1@ex.com']]));
const reg = newBook('Deep Tech 2027'); reg.s.push(new Sheet('Contact Us Responses', []), new Sheet('Graduation Projects', [GH.slice(0, 4), [d(24, 12, 2026), '9:00 pm', 'Uni X', 'Now']]), new Sheet('Startups', []), new Sheet('High Schools', []));
setting('deeptech', { regSheet: reg.getUrl(), lastSheet: ly.getUrl() });
const p = P('deeptech'), L = p && p.lastYearLive;
ok(L && L.total === 5 && L.byLevel.GP === 3 && L.byLevel.STEM === 2, 'both levels read, Contact Us skipped: ' + JSON.stringify(L && L.byLevel));
ok(L && L.opened === '2026-01-01' && L.cum.all[0] === 1 && L.cum.all[3] === 3 && L.cum.all[4] === 4, 'counted from the first registration day: ' + JSON.stringify(L && L.cum.all.slice(0, 6)));
ok(p.lastYear === 5, "last year's total comes from the sheet");
setting('deeptech', { lastSheet: '' }); const q = P('deeptech'); ok(q && !q.lastYearLive, 'no link: no last year (the old tab is not in this workbook)');
