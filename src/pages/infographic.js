// Infographic tab: live dark-theme Data Analysis & visual dashboard inside the app,
// plus crisp white A4 printable styling when exported to PDF via infographicDoc().
import { metrics, NOTES, daysSinceOpen, beforeAfter, pct, split100, LEVEL_NAMES } from '../lib/insight.js';
import { esc, num } from './ui.js';
import { lyLines, lyLinesText, narrowScreen } from './lyChart.js';
import { highDays } from '../lib/highDays.js';
import { getSettings } from '../lib/store.js';

const C = {
  ink: '#111827', soft: '#6b7280', line: '#e5e7eb', bg: '#f8fafc',
  v: '#7C63FF', v2: '#B8A8FF', gp: '#7C63FF', stem: '#2FC28B',
  girl: '#ec4899', boy: '#3b82f6', warn: '#F2B544', bad: '#F06A6A', hi: 'var(--ig-hi)', // hi = the dashed high-day line (PDF: slate)
  // "All teams" (not split by GP/STEM) is a neutral, so it never looks like GP or STEM. Set per theme below.
  all: 'var(--ig-all)', all2: 'var(--ig-all2)'
};
// Competition classes: a fixed colour per class name (never by rank), no status colours; past four, "Other".
const CLASS_COLORS = ['#7C63FF', '#f47230', '#00b894', '#d28e05']; // checked for colour blindness, light and dark; no pink or blue, so it never looks like girls / boys

const BASE_IG = `
.ig{font-family:Manrope,Arial,Helvetica,sans-serif;font-size:13px;line-height:1.45}
.ig *{box-sizing:border-box}
.ig .hd{display:flex;justify-content:space-between;align-items:center;border-radius:18px;padding:18px 22px;margin-bottom:16px}
.ig .hd .mk{font-size:10px;letter-spacing:4px;opacity:.7;display:block}
.ig .hd h2{margin:3px 0 0;font-size:22px;font-weight:700;letter-spacing:.2px}
.ig .hd .dt{text-align:right;font-size:11px;opacity:.85}
.ig .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}
.ig .kpi{border-radius:16px;padding:14px 16px;display:flex;align-items:center;gap:10px}
.ig .kpi b{display:block;font-size:24px;font-weight:700;line-height:1.1}
.ig .kpi span{display:block;font-size:12px;line-height:1.35;margin-top:4px}
.ig .kpis.k3{grid-template-columns:repeat(3,1fr)}
.ig .grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px}
.ig .ch{border-radius:20px;padding:18px 20px;margin:0 0 16px;page-break-inside:avoid}
.ig .grid2 .ch{margin:0}
.ig .ch h3{margin:0 0 2px;font-size:16px;font-weight:700}
.ig .ch .q{margin:0 0 12px;font-size:12.5px}
.ig .row{display:grid;grid-template-columns:138px 1fr auto;gap:10px;align-items:center;margin:7px 0}
.ig .row .k{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ig .row .n{text-align:right;font-weight:700;font-size:12px;white-space:nowrap;min-width:84px}
.ig .row .n small{font-weight:400;opacity:.7;margin-left:4px}
.ig .trk{position:relative;height:12px;border-radius:99px}
.ig .trk i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:var(--ig-all)}
.ig .trk i.seg{border-radius:0}.ig .trk i.seg.first{border-radius:99px 0 0 99px}.ig .trk i.seg.end{border-radius:0 99px 99px 0}.ig .trk i.seg.first.end{border-radius:99px}
.ig .lg em{display:inline-block;width:2px;height:12px;margin:0 6px 0 2px;vertical-align:middle}
.ig .trk em{position:absolute;top:-3px;bottom:-3px;width:2px}
.ig .trk em.lo,.ig .lg em.lo{background:${C.warn}}.ig .trk em.ly,.ig .lg em.ly{background:#94a3b8}
.ig .lg{font-size:11px;margin:8px 0 0;display:flex;flex-wrap:wrap;gap:14px}
.ig .lg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;vertical-align:middle}
.ig .donut-wrap{display:flex;align-items:center;gap:18px}
.ig .donut-leg{flex:1;display:grid;gap:7px;font-size:12px}
.ig .donut-leg div{display:flex;justify-content:space-between;align-items:center;padding-bottom:4px}
.ig .donut-leg i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}
.ig .note{width:100%;max-width:none;margin-top:14px;padding-top:12px;font-size:12px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.ig .note div{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)}
.ig .note b{font-size:11px;text-transform:uppercase;letter-spacing:.06em}
.ig .kx{font-size:11.5px;margin:0 0 6px;line-height:1.5}
.ig details.ex{margin:2px 0 10px}
.ig details.ex>summary{cursor:pointer;list-style:none;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:6px;padding:4px 0;user-select:none}
.ig details.ex>summary::-webkit-details-marker{display:none}
.ig details.ex>summary::before{content:'';width:0;height:0;border-left:6px solid currentColor;border-top:4.5px solid transparent;border-bottom:4.5px solid transparent;transition:transform .15s}
.ig details.ex[open]>summary::before{transform:rotate(90deg)}
.ig details.ex .note{margin-top:8px;padding-top:8px}
.ig .kxd{margin:-6px 0 14px}
.ig .tgr{padding:12px 0 10px;border-bottom:1px solid rgba(127,127,160,.22)}
.ig .tgh{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:14.5px;margin-bottom:8px}
.ig .tgr .trk{position:relative;border-radius:99px;overflow:hidden}
.ig .tgr .trk i{position:absolute;inset:0 auto 0 0;border-radius:99px}
.ig .tg1{height:14px}.ig .tg2{height:8px;margin-top:6px}.ig .tg2 i{background:#7c84a8}
.ig .tgl{margin:4px 0 0;font-size:12px;line-height:1.45}.ig .tgl.tsm{margin-top:6px;font-size:11.5px}.ig .tgl.lead{margin:0 0 2px}
.ig .sub{margin:0 0 10px 148px;font-size:11.5px}
.ig .lyl i{border-radius:2px}
.ig .ft{font-size:10.5px;padding-top:10px;margin-top:8px;display:flex;justify-content:space-between}
@media(max-width:760px){.ig .kpis,.ig .kpis.k3,.ig .grid2,.ig .note{grid-template-columns:1fr}.ig .sub{margin-left:0}}
`;

export const IG_SCREEN_CSS = BASE_IG + `
.ig{color:var(--ink);--ig-all:#C7CBEA;--ig-all2:rgba(199,203,234,.38);--ig-hi:#D6CCFF}
.ig .lg{font-size:12.5px}
@media(min-width:900px){.ig .lg{font-size:13.5px}.ig .lg i{width:11px;height:11px}}
.ig .hd{background:rgba(255,255,255,.04);border:1px solid var(--line)}
.ig .kpi,.ig .ch{background:rgba(255,255,255,.028);border:1px solid var(--line)}
.ig .kpi span,.ig .ch .q,.ig .gauge small,.ig .lg,.ig .note b,.ig .ft,.ig .kx,.ig .sub,.ig details.ex>summary,.ig .tgl{color:var(--mute)}
.ig .tgl.now{color:var(--ink)}
.ig .trk{background:rgba(255,255,255,.08)}
.ig .trk em.hi,.ig .lg em.hi{background:#fff}
.ig .donut-leg div,.ig .note,.ig .ft{border-color:var(--line)}
.ig .donut-leg div{border-bottom:1px dashed var(--line)}
.ig .note{border-top:1px dashed var(--line)}
.ig .ft{border-top:1px solid var(--line)}
.ig svg text.ig-num{fill:#EEF0FF}
.ig svg text.ig-mut{fill:#A3A8CF}
.ig svg circle.ig-ring{stroke:rgba(255,255,255,.1)}
.ig svg line.ig-grid{stroke:rgba(255,255,255,.12)}
`;

export const IG_PDF_CSS = BASE_IG + `
.ig{color:${C.ink};background:#fff;font-size:12px;--ig-all:#475569;--ig-all2:#cbd5e1}
.ig .hd{background:linear-gradient(135deg,#0f172a,#1e1b4b);color:#fff}
.ig .kpi{background:${C.bg};border:1px solid ${C.line}}
.ig .ch{background:#fff;border:1px solid ${C.line}}
.ig .kpi span,.ig .ch .q,.ig .gauge small,.ig .lg,.ig .note b,.ig .ft,.ig .kx,.ig .sub,.ig .tgl{color:${C.soft}}
.ig .tgl.now{color:${C.ink}}
.ig details.ex>summary{display:none}
.ig .trk{background:#eef2f7}
.ig .trk em.hi,.ig .lg em.hi{background:${C.ink}}
.ig .donut-leg div{border-bottom:1px dashed ${C.line}}
.ig .note{border-top:1px dashed ${C.line}}
.ig .note div{background:${C.bg};border-color:${C.line}}
.ig .ft{border-top:1px solid ${C.line}}
.ig svg text.ig-num{fill:${C.ink}}
.ig svg text.ig-mut{fill:${C.soft}}
.ig svg circle.ig-ring{stroke:#e5e7eb}
.ig svg line.ig-grid{stroke:${C.line}}
`;

const note = x => x ? `<div class="note"><div><b>Missing</b><span>${esc(x.miss)}</span></div><div><b>Meaning</b><span>${esc(x.means)}</span></div><div><b>Action</b><span>${esc(x.todo)}</span></div></div>` : '';
// The explanation and the next step stay folded until the arrow is tapped (always open in the emailed PDF).
const fold = (inner, label = 'Explanation') => `<details class="ex"><summary>${esc(label)}</summary>${inner}</details>`;
const chart = (title, q, body, nt) => `<section class="ch"><h3>${esc(title)}</h3>${fold(`<p class="q">${esc(q)}</p>${note(nt)}`, nt ? 'Explanation and next step' : 'Explanation')}${body}</section>`;

function donutChart(parts) {
  const tot = parts.reduce((s, x) => s + x.v, 0) || 1;
  const r = 36, circ = 2 * Math.PI * r;
  let offset = 0;
  const segs = parts.filter(x => x.v > 0).map(x => {
    const len = (x.v / tot) * circ;
    const s = `<circle cx="48" cy="48" r="${r}" fill="none" style="stroke:${x.c}" stroke-width="14" stroke-dasharray="${len.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 48 48)"/>`;
    offset += len;
    return s;
  }).join('');
  return `<div class="donut-wrap">
    <svg width="96" height="96" viewBox="0 0 96 96">
      <circle class="ig-ring" cx="48" cy="48" r="${r}" fill="none" stroke-width="14"/>
      ${segs}
      <text class="ig-num" x="48" y="53" text-anchor="middle" font-size="13" font-weight="700">${num(tot)}</text>
    </svg>
    <div class="donut-leg">${(sh => parts.map((x, i) => `<div><span><i style="background:${x.c}"></i>${esc(x.l)}</span><b>${sh[i]}% <small>(${num(x.v)} of ${num(tot)})</small></b></div>`).join(''))(split100(parts.map(x => x.v)))}</div>
  </div>`;
}

function hbar(label, v, max, { color = C.all, parts, lo, hi, ly, right } = {}) {
  const w = x => Math.min(100, x / Math.max(1, max) * 100);
  let fill;
  if (parts) {
    let left = 0;
    const live = parts.filter(x => x.v > 0);
    fill = live.map((x, i) => { const a = w(left), b = w(left + x.v); left += x.v;
      return `<i class="seg${i === 0 ? ' first' : ''}${i === live.length - 1 ? ' end' : ''}" style="left:${a}%;width:${Math.max(0, b - a - (i < live.length - 1 ? 0.4 : 0))}%;background:${x.c}"></i>`; }).join('');
  } else fill = `<i style="width:${w(v)}%;background:${color}"></i>`;
  return `<div class="row"><span class="k">${esc(label)}</span><div class="trk">${fill}${lo != null ? `<em class="lo" style="left:${w(lo)}%"></em>` : ''}${hi != null ? `<em class="hi" style="left:${w(hi)}%"></em>` : ''}${ly != null ? `<em class="ly" style="left:${w(ly)}%"></em>` : ''}</div><span class="n">${right ?? num(v)}</span></div>`;
}

// Two charts, one scale each (never two scales on one chart): the day's new teams as bars with their numbers,
// then the running total as a line under it, on the same days.
function trendSvg(days, word = 'teams', hi = null) {
  const total = days.reduce((a, d) => a + d[1], 0);
  if (!total) return `<p class="q">No ${word} yet since opening. The bars appear with the first one.</p>`;
  const nar = narrowScreen(), f = nar ? 1.3 : 1;
  const W = nar ? 500 : 680, H = nar ? 180 : 170, padL = 16, padR = 16, padT = 12, padB = nar ? 48 : 40;
  const cw = W - padL - padR, ch = H - padT - padB;
  const n = Math.max(1, days.length);
  const maxDay = Math.max(1, ...days.map(d => d[1]));
  const top = Math.max(maxDay, hi ? hi.need : 0); // room for the high-day line even when no day reached it
  let cum = 0;
  const cums = days.map(d => (cum += d[1]));
  const maxCum = Math.max(1, cum);
  const slot = cw / n, xAt = i => padL + slot * (i + 0.5);
  const bw = Math.max(4, Math.min(40, slot * 0.62));
  const every = nar ? (n <= 8 ? 1 : Math.ceil(n / 6)) : n <= 14 ? 1 : Math.ceil(n / 10); // which days get a date under them
  const label = d => new Date(d + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  const bars = days.map(([d, v], i) => {
    const h = (v / top) * ch;
    const x = xAt(i) - bw / 2, y = padT + ch - h, last = i === n - 1;
    const num_ = n <= (nar ? 14 : 31) || v === maxDay || last ? `<text class="ig-num" x="${xAt(i).toFixed(1)}" y="${(padT + ch + 14 * f).toFixed(1)}" text-anchor="middle" font-size="${11.5 * f}" font-weight="700">${num(v)}</text>` : '';
    const date = i % every === 0 || last ? `<text class="ig-mut" x="${xAt(i).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="${9.5 * f}"${last ? ' font-weight="700"' : ''}>${last ? 'Today' : esc(label(d))}</text>` : '';
    // The whole column is tappable (small bars are hard to hit); it opens that day's teams and why.
    return `<g class="ig-day" data-drill="day" data-v="${d}" role="button" aria-label="${esc(label(d))}: ${num(v)} ${word}"><rect x="${(xAt(i) - slot / 2).toFixed(1)}" y="${padT}" width="${slot.toFixed(1)}" height="${(ch + 2).toFixed(1)}" fill="transparent"/><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(v ? 2 : 0, h).toFixed(1)}" rx="3" style="fill:${last ? C.v2 : C.v}"/></g>${num_}${date}`;
  }).join('');

  const H2 = 92, t2 = 18, c2 = H2 - t2 - 10;
  const yC = c => t2 + c2 - (c / maxCum) * c2;
  const pts = cums.map((c, i) => `${xAt(i).toFixed(1)},${yC(c).toFixed(1)}`).join(' ');
  const end = n - 1, endTxt = `<text class="ig-num" x="${Math.min(xAt(end), W - padR - 30).toFixed(1)}" y="${(yC(cums[end] || 0) - 8).toFixed(1)}" text-anchor="middle" font-size="${10.5 * f}" font-weight="700">${num(cum)} total</text>`;

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible" role="img" aria-label="New teams per day">
    <line class="ig-grid" x1="${padL}" y1="${padT + ch}" x2="${W - padR}" y2="${padT + ch}"/>
    ${bars}
    ${hi ? (yL => `<line x1="${padL}" y1="${yL}" x2="${W - padR - 18}" y2="${yL}" style="stroke:${C.hi}" stroke-width="1.5" stroke-dasharray="5 4" pointer-events="none"/><text x="${W - padR}" y="${(+yL + 3.5).toFixed(1)}" text-anchor="end" font-size="${10.5 * f}" font-weight="700" style="fill:${C.hi}">${num(hi.need)}</text>`)((padT + ch - (hi.need / top) * ch).toFixed(1)) : ''}
  </svg>
  <p class="lg"><span><i style="background:${C.v}"></i>${word[0].toUpperCase() + word.slice(1)} that day (number under each bar)</span><span><i style="background:${C.v2}"></i>Today (still counting)</span>${hi ? `<span><i style="height:0;border-top:2px dashed ${C.hi};vertical-align:3px"></i>Above the dashed line = a high day: ${num(hi.need)} or more ${word} that day</span>` : ''}<span>Best day: ${num(maxDay)} ${maxDay === 1 ? word.replace(/s$/, '') : word}</span></p>
  <svg viewBox="0 0 ${W} ${H2}" width="100%" style="display:block;overflow:visible;margin-top:8px" role="img" aria-label="Running total of teams">
    <line class="ig-grid" x1="${padL}" y1="${t2 + c2}" x2="${W - padR}" y2="${t2 + c2}"/>
    <polyline points="${pts}" fill="none" style="stroke:${C.all}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="${xAt(end).toFixed(1)}" cy="${yC(cums[end] || 0).toFixed(1)}" r="4" style="fill:${C.all}"/>
    ${endTxt}
  </svg>
  <p class="lg ig-tap">Tap a day to see its ${word} and what they have in common.</p>
  <p class="lg"><span><i style="background:${C.all}"></i>Running total since opening (its own scale: 0 to ${num(cum)} ${word})</span></p>`;
}

// A class keeps the same colour whatever its rank: colours go by class name in A–Z order; past four, "Other".
function classParts(tr) {
  const names = tr.map(x => x[0]).sort((a, b) => a.localeCompare(b));
  const col = l => CLASS_COLORS[names.indexOf(l)];
  const main = tr.filter(([l]) => names.indexOf(l) < CLASS_COLORS.length), rest = tr.filter(([l]) => names.indexOf(l) >= CLASS_COLORS.length);
  return main.map(([l, v]) => ({ l, v, c: col(l) })).concat(rest.length ? [{ l: 'Other', v: rest.reduce((s, x) => s + x[1], 0), c: C.all2 }] : []);
}

export function infographic(p, data, who = '') {
  // Last year's final count is never shown (it was compared with the first days of this season): only first-N-days comparisons.
  const m = { ...metrics(p, data), last: null, lastByLevel: null }, out = [];
  const when = new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const days = daysSinceOpen(p, data);

  out.push(`<div class="hd"><div><span class="mk">M A R S A D · VISUAL ANALYTICS</span><h2>${esc(p.name)}</h2></div><div class="dt">${esc(m.phase)}<br>${esc(when)}</div></div>`);

  const sd = m.sd, dly = sd ? m.v - sd.at.all : 0;
  out.push(`<div class="kpis${sd ? ' k3' : ''}">
    <div class="kpi"><div><b>${num(m.v)}</b><span>${sd ? `${esc(m.unit)} registered so far` : `${esc(m.unit)}${m.last != null ? ` · last year ${num(m.last)}` : ''}`}</span></div></div>
    <div class="kpi"><div><b>${m.target ? pct(m.v, m.target) + '%' : '—'}</b><span>${m.target ? `of the ${m.range ? 'minimum ' : ''}target (${num(m.target)} ${esc(m.unit)})${m.v < m.target ? ` · ${num(m.target - m.v)} ${esc(m.unit)} still needed` : ''}` : 'No target set'}</span></div></div>
    ${sd ? '' : `<div class="kpi"><div><b>${num(m.weekNew)}</b><span>New in the last 7 days · ${m.daysOpen != null && m.daysOpen < 14 ? `opened ${num(m.daysOpen)} day${m.daysOpen === 1 ? '' : 's'} ago` : `${num(m.prev || 0)} the 7 days before`}</span></div></div>`}
    ${sd ? `<div class="kpi"><div><b>${dly >= 0 ? '+' : '−'}${num(Math.abs(dly))}</b><span>${num(m.v)} ${esc(m.unit)} in the first ${num(sd.day)} days · last year's first ${num(sd.day)} days: ${num(sd.at.all)} ${esc(m.unit)}</span></div></div>`
      : `<div class="kpi"><div><b>${m.girlsPct != null ? `${m.girlsPct}%` : (m.people ? num(m.people) : '—')}</b><span>${m.girlsPct != null ? `Girls (${num(m.girls)} of ${num(m.gendered ?? m.people)} members)` : 'Members'}</span></div></div>`}
  </div>
  ${fold(`<p class="kx">Teams = unique teams registered, with test rows and repeated teams removed. % of target = teams ÷ ${m.range ? 'the minimum target' : 'the target'}${m.target ? ` (${num(m.target)} teams)` : ''}. ${sd ? `Days 1–${num(sd.day)} = every day since registration opened, today included. Last year is compared over its own first ${num(sd.day)} days of registration (the total of those days).` : 'Last 7 days = the last 7 days, today included.'}</p>`, 'How these numbers are counted').replace('class="ex"', 'class="ex kxd"')}`);

  const gpN = m.byLevel?.GP || 0, stN = m.byLevel?.STEM || 0, restN = Math.max(0, m.v - gpN - stN);
  const split = [{ v: gpN, c: C.gp }, { v: stN, c: C.stem }, { v: restN, c: C.all }];
  const range = (a, b) => a === b ? num(a) : `${num(a)}–${num(b)}`;

  // Each bar is drawn against ITS OWN target (its own scale), and every row says "now / target" in words.
  const vs = (v, a, b) => `${num(v)} / ${range(a, b)} (${pct(v, a)}%)`;
  const scaleOf = (...x) => Math.max(1, ...x.filter(y => y != null)) * 1.05;
  const marks = (ly) => `<p class="lg"><span><em class="lo"></em>Minimum target</span><span><em class="hi"></em>Maximum target</span>${ly ? '<span><em class="ly"></em>Last year\'s final count</span>' : ''}</p>`;
  const segLegend = (gpN || stN) ? `<p class="lg"><span><i style="background:${C.gp}"></i>${esc(LEVEL_NAMES.GP)}</span><span><i style="background:${C.stem}"></i>${esc(LEVEL_NAMES.STEM)}</span>${restN ? `<span><i style="background:${C.all}"></i>No track yet (${num(restN)})</span>` : ''}</p>` : '';
  const anyLy = m.last != null || m.lastByLevel?.GP != null || m.lastByLevel?.STEM != null;
  // One scale for every row (a shorter bar always means fewer teams); each row's lines are its own target.
  const S = m.range ? scaleOf(m.range.high, m.v, m.last) : 1;
  const targetBars = m.range
    ? hbar('All teams', m.v, S, { parts: split, lo: m.range.low, hi: m.range.high, ly: m.last, right: vs(m.v, m.range.low, m.range.high) })
      + hbar(LEVEL_NAMES.GP, gpN, S, { color: C.gp, lo: m.range.parts.GP[0], hi: m.range.parts.GP[1], ly: m.lastByLevel?.GP, right: vs(gpN, m.range.parts.GP[0], m.range.parts.GP[1]) })
      + hbar(LEVEL_NAMES.STEM, stN, S, { color: C.stem, lo: m.range.parts.STEM[0], hi: m.range.parts.STEM[1], ly: m.lastByLevel?.STEM, right: vs(stN, m.range.parts.STEM[0], m.range.parts.STEM[1]) })
      + segLegend + marks(anyLy)
    : (m.target ? hbar('Teams so far', m.v, scaleOf(m.target, m.v, m.last), { parts: (gpN || stN) ? split : null, hi: m.target, ly: m.last, right: `${num(m.v)} / ${num(m.target)} (${pct(m.v, m.target)}%)` })
      + (m.promised ? hbar('With promised', m.v + m.promised, scaleOf(m.target, m.v + m.promised, m.last), { parts: [{ v: m.v, c: C.all }, { v: m.promised, c: C.all2 }], hi: m.target, right: `${num(m.v + m.promised)} / ${num(m.target)} (${pct(m.v + m.promised, m.target)}%)` }) : '')
      + segLegend + `<p class="lg"><span><em class="hi"></em>Target</span>${m.last != null ? '<span><em class="ly"></em>Last year\'s final count</span>' : ''}${m.promised ? `<span><i style="background:${C.all2}"></i>Promised, not registered yet</span>` : ''}</p>` : '<p class="q">No target configured.</p>');

  const tgtLow = m.range ? m.range.low : m.target;
  if (sd && m.range) {
    // Each bar fills toward ITS OWN low target; the high end is written, not drawn; the grey mark is last year's first N days.
    const u = esc(m.unit), dd = num(sd.day);
    // Two bars per row on one scale (a full bar = that row's minimum target): this year's first N days, then last year's first N days.
    const row = (label, v, lo, hi, ly, color) => {
      const w = x => Math.max(1.5, Math.min(100, x / Math.max(1, lo) * 100));
      return `<div class="tgr"><div class="tgh"><b>${esc(label)}</b></div>
        <div class="trk tg1"><i style="width:${w(v)}%;background:${color}"></i></div><p class="tgl now">This year (first ${dd} days): <b>${num(v)} ${u} · ${pct(v, lo)}% of target</b></p>
        <div class="trk tg2"><i style="width:${w(ly)}%"></i></div><p class="tgl">Last year (first ${dd} days): <b>${num(ly)} ${u} · ${pct(ly, lo)}% of target</b></p>
        <p class="tgl tsm">Target ${num(lo)}–${num(hi)} ${u} · ${v < lo ? `${num(lo - v)} ${u} still needed` : 'target reached'}</p></div>`;
    };
    const P = m.range.parts;
    out.push(chart('How close are we to the target?',
      `A full bar = that row's target (its lower number). % of target = teams ÷ that number. The coloured bar is this year's teams in the first ${dd} days of registration; the grey bar under it is last year's teams in its own first ${dd} days, on the same scale.`,
      `<p class="tgl lead">Teams registered in the first ${dd} days of registration, this year and last year. A full bar = the target (its lower number).</p>`
        + row('All teams', m.v, m.range.low, m.range.high, sd.at.all, C.all) + row(LEVEL_NAMES.GP, gpN, P.GP[0], P.GP[1], sd.at.GP, C.gp) + row(LEVEL_NAMES.STEM, stN, P.STEM[0], P.STEM[1], sd.at.STEM, C.stem)
        + `<p class="tgl">Last year had the same target, and we exceeded it.</p>`,
      NOTES.target(m)));
  } else out.push(chart(tgtLow ? `${pct(m.v, tgtLow)}% of the target so far` : 'Teams against target', `% = teams so far ÷ ${m.range ? 'the minimum target' : 'the target'}. All bars share one scale; the lines on each row are that row's own target${m.weeksLeft != null ? ` · ${num(m.weeksLeft)} weeks left` : ''}.`,
    targetBars,
    NOTES.target(m)));

  const tw = p.kind === 'robotics' ? 'paid teams' : 'teams';
  // Same calendar days as the bars under the title, so the title and the bars always add up the same way.
  // In the first week the only fair window is "since opening"; a 7-days-before figure needs two full weeks.
  const sumD = a => a.reduce((s, d) => s + d[1], 0);
  const last7 = sumD(days.slice(-7)), prev7 = days.length >= 14 ? sumD(days.slice(-14, -7)) : null;
  const openTxt = days[0] ? new Date(days[0][0] + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'opening';
  const firstWeek = days.length <= 7;
  out.push(chart(firstWeek ? `${num(last7)} new ${tw} in the first ${num(days.length)} day${days.length === 1 ? '' : 's'} of registration`
      : prev7 != null ? `${num(last7)} new ${tw} in the last 7 days, after ${num(prev7)} in the 7 days before` : `${num(last7)} new ${tw} in the last 7 days`,
    `Each day's new ${tw}, and the running total since ${openTxt}. ${firstWeek ? `Days 1–${num(days.length)} of registration: ${num(last7)} ${tw}` : `Last 7 days, today included: ${num(last7)}${prev7 != null ? ` (the 7 days before: ${num(prev7)})` : ''}`}.`,
    trendSvg(days, tw, (hd => hd.fromSettings ? hd : null)(highDays(p, data, days, m, getSettings(p.id).highDay))), NOTES.speed(m)));

  const halves = [];
  if (!(m.byLevel && (m.byLevel.GP || m.byLevel.STEM)) && Object.keys(data.byTrack || {}).length) {
    const tr = Object.entries(data.byTrack).sort((a, b) => b[1] - a[1]);
    halves.push(chart(tr[1] && tr[1][1] === tr[0][1] ? `${tr[0][0]} and ${tr[1][0]} are the biggest classes` : `${tr[0][0]} is the biggest class`, 'Share of teams across competition classes.',
      donutChart(classParts(tr)), null));
  }
  if (m.girlsPct != null) {
    halves.push(chart(`Members by gender: ${num(m.gendered ?? m.people)} members`, `${num(m.girls)} girls and ${m.boys != null ? num(m.boys) : '—'} boys, of ${num(m.gendered ?? m.people)} members with gender filled.`,
      donutChart([{ l: 'Girls', v: m.girls || 0, c: C.girl }, { l: 'Boys', v: m.boys || 0, c: C.boy }]), NOTES.girls(m)));
  } else if (p.kind === 'robotics' && data.pending != null) {
    halves.push(chart(`${pct(m.v, m.v + data.pending)}% of registered teams have paid`, 'Paid teams (numeric Order ID) and teams still waiting to pay.',
      donutChart([{ l: 'Paid teams', v: m.v, c: C.all }, { l: 'Pending payment', v: data.pending, c: C.warn }]), null));
  }
  if (halves.length === 2) out.push(`<div class="grid2">${halves[0]}${halves[1]}</div>`); else out.push(...halves);

  const row4 = [];
  if (m.govs.length) {
    const g = m.govs.slice(0, 8), max = g[0][1];
    // Total + GP + STEM per governorate when the teams carry a level (one stacked bar per row).
    const lv = {};
    for (const t of data.lists?.teams || []) if (t.paid !== false && (t.level === 'GP' || t.level === 'STEM') && t.governorate) (lv[t.governorate] ||= { GP: 0, STEM: 0 })[t.level]++;
    const split = Object.keys(lv).length > 0;
    const bars = split
      ? g.map(([k, v]) => { const o = lv[k] || { GP: 0, STEM: 0 }, w = x => Math.min(100, x / Math.max(1, max) * 100);
          return `<div class="row"><span class="k">${esc(k)}</span><div class="trk"><i style="width:${w(o.GP + o.STEM)}%;background:${C.stem}"></i><i style="width:${w(o.GP)}%;background:${C.gp}"></i></div><span class="n">${num(v)} <small>teams · GP ${num(o.GP)} · STEM ${num(o.STEM)}</small></span></div>`; }).join('')
        + `<p class="lg"><span><i style="background:${C.gp}"></i>GP (university)</span><span><i style="background:${C.stem}"></i>STEM (school)</span></p>`
      : g.map(([k, v]) => hbar(k, v, max)).join('');
    row4.push(chart(g[1] && g[1][1] === g[0][1] ? `${g[0][0]} and ${g[1][0]} lead with ${pct(g[0][1], m.v)}% of teams each` : `${g[0][0]} leads with ${pct(g[0][1], m.v)}% of teams`, `Top governorates · ${num(m.govs.length)} governorate${m.govs.length === 1 ? '' : 's'} so far${split ? ' — total, GP and STEM' : ''}${m.v - m.govs.reduce((t, x) => t + x[1], 0) > 0 ? ` · ${num(m.v - m.govs.reduce((t, x) => t + x[1], 0))} teams with no clear governorate are left out of the bars` : ''}.`, bars, NOTES.govs(m)));
  } else if (Object.keys(data.byEmirate || {}).length) {
    const em = Object.entries(data.byEmirate).sort((a, b) => b[1] - a[1]);
    const max = em[0]?.[1] || 1;
    row4.push(chart(`${em[0][0]} leads the emirates`, 'Teams by emirate.', em.map(([k, v]) => hbar(k, v, max)).join(''), null));
  }
  if (m.approved != null) {
    const ba = beforeAfter(data), max = Math.max(1, ba.before.teams);
    row4.push(chart(`${pct(m.approved, ba.before.teams)}% of registered teams passed filtration`, 'Registered teams and the teams approved after filtration.',
      hbar('Registered', ba.before.teams, max, { color: C.all2 }) + hbar('Approved', m.approved, max, { color: C.all, right: `${num(m.approved)} (${pct(m.approved, ba.before.teams)}% of registered)` }),
      NOTES.filtration(m)));
  }
  out.push(...row4); // full width: half-width rows squeezed the bars to a few pixels

  out.push(`<div class="ft"><span>Prepared by ${esc(who || 'MARSAD')}</span><span>MARSAD · GIE Management Analytics · ${esc(when)}</span></div>`);
  return `<div class="ig">${out.join('')}</div>`;
}

export const IG_CSS = IG_SCREEN_CSS + '.ig .ig-day{cursor:pointer}.ig .ig-day:hover rect+rect{opacity:.8}.ig .ig-day:focus{outline:none}';
/** The infographic as a printable light-background page (for PDF export). */
// PDF makers do not all read CSS variables inside SVG, so the PDF gets the real colours.
export const infographicDoc = (p, data, who) => `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:10mm}body{margin:0;background:#fff}${IG_PDF_CSS}.ig-tap{display:none}</style></head><body>${infographic(p, data, who).replaceAll('var(--ig-all2)', '#cbd5e1').replaceAll('var(--ig-all)', '#475569').replaceAll('var(--ig-hi)', '#64748B').replaceAll('<details class="ex', '<details open class="ex')}</body></html>`;
