// Infographic tab: the project's numbers as one printed sheet — what you see is exactly what gets emailed.
// Plain HTML + CSS shapes only (no canvas, no SVG), so the same page prints the same on every machine.
// Every chart answers one question, has its numbers on it, and a note under it: missing · means · to do.
import { metrics, NOTES, lastDays, beforeAfter, pct, LEVEL_NAMES } from '../lib/insight.js';
import { esc, num } from './ui.js';

const C = { ink: '#14161a', soft: '#5d6470', line: '#e3e5ea', v: '#5B3FD9', v2: '#B9A9FF', gp: '#5B3FD9', stem: '#17A579', girl: '#E0569B', boy: '#3E7BE6', warn: '#D98B0B', bg: '#f6f5fd' };

export const IG_CSS = `
.ig{font-family:Arial,Helvetica,sans-serif;color:${C.ink};background:#fff;font-size:12px;line-height:1.4}
.ig *{box-sizing:border-box}
.ig .hd{display:table;width:100%;background:${C.ink};color:#fff;border-radius:10px;padding:16px 18px;margin-bottom:14px}
.ig .hd>div{display:table-cell;vertical-align:middle}
.ig .hd .mk{font-size:10px;letter-spacing:4px;opacity:.7}.ig .hd h2{margin:2px 0 0;font-size:22px;font-weight:300;letter-spacing:.5px}
.ig .hd .dt{text-align:right;font-size:10px;opacity:.7}
.ig .facts{display:table;width:100%;border-spacing:8px 0;margin:0 -8px 12px}
.ig .fact{display:table-cell;background:${C.bg};border-radius:8px;padding:10px 12px;width:25%}
.ig .fact b{display:block;font-size:24px;font-weight:700;line-height:1.1}.ig .fact span{color:${C.soft};font-size:10px;text-transform:uppercase;letter-spacing:1px}
.ig .ch{border:1px solid ${C.line};border-radius:10px;padding:12px 14px 10px;margin:0 0 12px;page-break-inside:avoid}
.ig .ch h3{margin:0 0 2px;font-size:14px}.ig .ch .q{color:${C.soft};margin:0 0 10px;font-size:11px}
.ig .row{display:table;width:100%;margin:5px 0}.ig .row>*{display:table-cell;vertical-align:middle}
.ig .row .k{width:150px;padding-right:8px;font-size:11px}.ig .row .n{width:70px;text-align:right;font-weight:700;padding-left:8px;white-space:nowrap}
.ig .trk{position:relative;height:16px;background:#eef0f4;border-radius:4px}
.ig .trk i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:${C.v}}
.ig .trk em{position:absolute;top:-3px;bottom:-3px;width:2px;background:${C.ink}}
.ig .trk em.lo{background:${C.warn}}.ig .trk em.hi{background:${C.ink}}.ig .trk em.ly{background:#9aa0aa;width:2px}
.ig .lg{font-size:10px;color:${C.soft};margin-top:6px}.ig .lg s{display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 4px -1px 10px;text-decoration:none}
.ig .cols{display:table;width:100%;height:110px;table-layout:fixed;border-bottom:1px solid ${C.line}}
.ig .cols>div{display:table-cell;vertical-align:bottom;text-align:center;padding:0 1px}
.ig .cols b{display:block;font-size:9px;color:${C.ink};margin-bottom:2px}.ig .cols i{display:block;background:${C.v2};border-radius:3px 3px 0 0;min-height:1px}
.ig .cols .td i{background:${C.v}}
.ig .ax{display:table;width:100%;font-size:9px;color:${C.soft}}.ig .ax span{display:table-cell}.ig .ax span+span{text-align:right}
.ig .stack{display:table;width:100%;height:26px;border-radius:6px;overflow:hidden;table-layout:fixed}
.ig .stack>div{display:table-cell;vertical-align:middle;color:#fff;font-weight:700;font-size:11px;padding:0 8px;white-space:nowrap}
.ig .two{display:table;width:100%;border-spacing:10px 0;margin:0 -10px}.ig .two>div{display:table-cell;width:50%;vertical-align:top}
.ig .note{display:table;width:100%;margin-top:10px;border-top:1px dashed ${C.line};padding-top:6px;font-size:10.5px}
.ig .note>div{display:table-row}.ig .note b,.ig .note span{display:table-cell;padding:2px 0}.ig .note b{width:120px;color:${C.soft};font-weight:600}
.ig .ft{color:${C.soft};font-size:9px;border-top:1px solid ${C.line};padding-top:6px;margin-top:4px}
`;

const note = x => x ? `<div class="note"><div><b>What we’re missing</b><span>${esc(x.miss)}</span></div><div><b>What it means</b><span>${esc(x.means)}</span></div><div><b>What to do</b><span>${esc(x.todo)}</span></div></div>` : '';
const chart = (title, q, body, nt) => `<section class="ch"><h3>${esc(title)}</h3><p class="q">${esc(q)}</p>${body}${note(nt)}</section>`;

// One horizontal bar with optional markers (low / high end of the target, last year).
function hbar(label, v, max, { color = C.v, lo, hi, ly, right } = {}) {
  const w = x => Math.min(100, x / Math.max(1, max) * 100);
  return `<div class="row"><span class="k">${esc(label)}</span><span><div class="trk"><i style="width:${w(v)}%;background:${color}"></i>${lo != null ? `<em class="lo" style="left:${w(lo)}%"></em>` : ''}${hi != null ? `<em class="hi" style="left:${w(hi)}%"></em>` : ''}${ly != null ? `<em class="ly" style="left:${w(ly)}%"></em>` : ''}</div></span><span class="n">${right ?? num(v)}</span></div>`;
}
const stack = parts => { const tot = parts.reduce((s, x) => s + x.v, 0) || 1; return `<div class="stack">${parts.filter(x => x.v).map(x => `<div style="width:${x.v / tot * 100}%;background:${x.c}">${esc(x.l)} ${pct(x.v, tot)}%</div>`).join('')}</div>`; };

/** The whole sheet. `who`: the person's email for the footer. */
export function infographic(p, data, who = '') {
  const m = metrics(p, data), out = [];
  const when = new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  out.push(`<div class="hd"><div><span class="mk">M A R S A D</span><h2>${esc(p.name)}</h2></div><div class="dt">Registration infographic<br>${esc(when)}</div></div>`);
  out.push(`<div class="facts"><div class="fact"><b>${num(m.v)}</b><span>${esc(m.unit)}</span></div><div class="fact"><b>${m.target ? pct(m.v, m.target) + '%' : '—'}</b><span>of target${m.range ? ' (low end)' : ''}</span></div><div class="fact"><b>${m.people ? num(m.people) : '—'}</b><span>members</span></div><div class="fact"><b>${m.girlsPct != null ? m.girlsPct + '%' : '—'}</b><span>girls</span></div></div>`);

  // Target — GP and STEM together in one chart when the project has the two levels.
  if (m.range) {
    const max = Math.max(m.range.high, m.v, m.last || 0) * 1.05, gp = m.byLevel?.GP || 0, st = m.byLevel?.STEM || 0, P = m.range.parts;
    const lmax = Math.max(P.GP[1], P.STEM[1], gp, st) * 1.05;
    out.push(chart('Are we on target?', 'Total, GP and STEM against this year’s range. Orange = low end, black = high end, grey = last year.',
      hbar('Total', m.v, max, { lo: m.range.low, hi: m.range.high, ly: m.last, right: `${num(m.v)} / ${num(m.range.low)}–${num(m.range.high)}` })
      + hbar(LEVEL_NAMES.GP, gp, lmax, { color: C.gp, lo: P.GP[0], hi: P.GP[1], ly: m.lastByLevel?.GP, right: `${num(gp)} / ${P.GP[0]}–${P.GP[1]}` })
      + hbar(LEVEL_NAMES.STEM, st, lmax, { color: C.stem, lo: P.STEM[0], hi: P.STEM[1], ly: m.lastByLevel?.STEM, right: `${num(st)} / ${P.STEM[0]}–${P.STEM[1]}` }),
      NOTES.target(m)));
  } else if (m.target) {
    const max = Math.max(m.target, m.v, m.last || 0) * 1.05;
    out.push(chart('Are we on target?', `${m.unit[0].toUpperCase() + m.unit.slice(1)} against this year’s target. Black = target, grey = last year.`,
      hbar('This year', m.v, max, { hi: m.target, ly: m.last, right: `${num(m.v)} / ${num(m.target)}` }) + (m.promised ? hbar('With promised teams', m.v + m.promised, max, { color: C.v2, hi: m.target, right: num(m.v + m.promised) }) : ''), NOTES.target(m)));
  }

  // Pace: per day, last 3 weeks.
  const days = lastDays(data.byDay, 21), top = Math.max(1, ...days.map(d => d[1]));
  out.push(chart('How many teams register per day?', `Last 3 weeks. This week: ${num(m.weekNew)} (${m.perDay} a day)${m.prev != null ? ` · week before: ${num(m.prev)}` : ''}.`,
    `<div class="cols">${days.map(([k, v], i) => `<div class="${i >= 14 ? 'td' : ''}">${v ? `<b>${v}</b>` : ''}<i style="height:${v / top * 88}px"></i></div>`).join('')}</div>
     <div class="ax"><span>${new Date(days[0][0] + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><span>Today · dark = this week</span></div>`, NOTES.speed(m)));

  // STEM vs GP split, and girls — side by side.
  const halves = [];
  if (m.byLevel && (m.byLevel.GP || m.byLevel.STEM)) halves.push(chart('Who is registering: STEM or GP?', 'Share of teams by level.', stack([{ l: 'GP', v: m.byLevel.GP || 0, c: C.gp }, { l: 'STEM', v: m.byLevel.STEM || 0, c: C.stem }]) + `<p class="lg">GP ${num(m.byLevel.GP || 0)} · STEM ${num(m.byLevel.STEM || 0)}</p>`, NOTES.levels(m)));
  if (m.girlsPct != null) halves.push(chart('How many girls joined?', `${num(m.girls)} girls of ${num(m.people)} members.`, stack([{ l: 'Girls', v: m.girls || 0, c: C.girl }, { l: 'Boys', v: Math.max(0, (m.people || 0) - (m.girls || 0)), c: C.boy }]), NOTES.girls(m)));
  if (halves.length === 2) out.push(`<div class="two"><div>${halves[0]}</div><div>${halves[1]}</div></div>`); else out.push(...halves);

  // Governorates.
  if (m.govs.length) {
    const g = m.govs.slice(0, 8), max = g[0][1];
    out.push(chart('Where do teams come from?', `Top ${g.length} governorates of ${m.govs.length}.`, g.map(([k, v]) => hbar(k, v, max)).join(''), NOTES.govs(m)));
  }

  // After filtration.
  if (m.approved != null) {
    const ba = beforeAfter(data), max = Math.max(1, ba.before.teams);
    out.push(chart('How many passed filtration?', 'Registered teams, then teams in the after-filtration sheet.',
      hbar('Registered', ba.before.teams, max, { color: C.v2 }) + hbar('Passed', ba.after.teams, max, { right: `${num(ba.after.teams)} · ${pct(ba.after.teams, ba.before.teams)}%` })
      + (ba.before.GP || ba.before.STEM ? hbar('GP passed', ba.after.GP, max, { color: C.gp, right: `${num(ba.after.GP)} of ${num(ba.before.GP)}` }) + hbar('STEM passed', ba.after.STEM, max, { color: C.stem, right: `${num(ba.after.STEM)} of ${num(ba.before.STEM)}` }) : ''),
      NOTES.filtration(m)));
  }
  out.push(`<p class="ft">Prepared by ${esc(who || 'MARSAD')} · Generated by MARSAD, GIE · ${esc(when)}</p>`);
  return `<div class="ig">${out.join('')}</div>`;
}

/** The infographic as a printable page (for the PDF). */
export const infographicDoc = (p, data, who) => `<html><head><meta charset="utf-8"><style>@page{size:A4;margin:12mm}body{margin:0}${IG_CSS}</style></head><body>${infographic(p, data, who)}</body></html>`;
