// Infographic tab: live dark-theme Data Analysis & visual dashboard inside the app,
// plus crisp white A4 printable styling when exported to PDF via infographicDoc().
import { metrics, NOTES, daysSinceOpen, beforeAfter, pct, LEVEL_NAMES } from '../lib/insight.js';
import { esc, num } from './ui.js';

const C = {
  ink: '#111827', soft: '#6b7280', line: '#e5e7eb', bg: '#f8fafc',
  v: '#7C63FF', v2: '#B8A8FF', gp: '#7C63FF', stem: '#2FC28B',
  girl: '#ec4899', boy: '#3b82f6', warn: '#F2B544', bad: '#F06A6A',
  // "All teams" (not split by GP/STEM) is a neutral, so it never looks like GP or STEM. Set per theme below.
  all: 'var(--ig-all)', all2: 'var(--ig-all2)'
};
// Competition classes: a fixed colour per class name (never by rank), no status colours.
const CLASS_COLORS = ['#7C63FF', '#2FC28B', '#3b82f6', '#ec4899', '#06b6d4', '#a3e635'];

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
.ig .kpi span{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.7px;margin-top:4px}
.ig .grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px}
.ig .ch{border-radius:20px;padding:18px 20px;margin:0 0 16px;page-break-inside:avoid}
.ig .grid2 .ch{margin:0}
.ig .ch h3{margin:0 0 2px;font-size:16px;font-weight:700}
.ig .ch .q{margin:0 0 12px;font-size:12.5px}
.ig .gauges{display:flex;justify-content:space-around;flex-wrap:wrap;gap:14px;padding:6px 0}
.ig .gauge{text-align:center;min-width:118px}
.ig .gauge b{display:block;font-size:12.5px;margin-top:6px}
.ig .gauge small{font-size:11px}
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
.ig .ft{font-size:10.5px;padding-top:10px;margin-top:8px;display:flex;justify-content:space-between}
@media(max-width:760px){.ig .kpis,.ig .grid2,.ig .note{grid-template-columns:1fr}}
`;

export const IG_SCREEN_CSS = BASE_IG + `
.ig{color:var(--ink);--ig-all:#C7CBEA;--ig-all2:rgba(199,203,234,.38)}
.ig .hd{background:rgba(255,255,255,.04);border:1px solid var(--line)}
.ig .kpi,.ig .ch{background:rgba(255,255,255,.028);border:1px solid var(--line)}
.ig .kpi span,.ig .ch .q,.ig .gauge small,.ig .lg,.ig .note b,.ig .ft{color:var(--mute)}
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
.ig .kpi span,.ig .ch .q,.ig .gauge small,.ig .lg,.ig .note b,.ig .ft{color:${C.soft}}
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
const chart = (title, q, body, nt) => `<section class="ch"><h3>${esc(title)}</h3><p class="q">${esc(q)}</p>${body}${note(nt)}</section>`;

// A ring against a target. parts = the coloured pieces that add up to the value (e.g. GP + STEM = all teams),
// so a total never borrows the colour of one of its parts.
function radialGauge(value, max, label, sub, parts) {
  if (!Array.isArray(parts)) parts = [{ v: value, c: parts || C.all }];
  const shown = pct(value, max);
  const r = 34, circ = 2 * Math.PI * r, scale = max ? Math.min(1, max / Math.max(value, 1)) : 0;
  let off = 0;
  const live = parts.filter(x => x.v > 0), gap = live.length > 1 ? 1.5 : 0;
  const arcs = live.map(x => {
    const len = Math.max(0, x.v / Math.max(max, 1) * scale * circ - gap);
    const a = len > 0 ? `<circle cx="44" cy="44" r="${r}" fill="none" style="stroke:${x.c}" stroke-width="8" stroke-dasharray="${len.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 44 44)"/>` : '';
    off += len + gap;
    return a;
  }).join('');
  return `<div class="gauge">
    <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label="${esc(label)}: ${shown}%">
      <circle class="ig-ring" cx="44" cy="44" r="${r}" fill="none" stroke-width="8"/>
      ${arcs}
      <text class="ig-num" x="44" y="49" text-anchor="middle" font-size="15" font-weight="700">${shown}%</text>
    </svg>
    <b>${esc(label)}</b>
    <small>${esc(sub)}</small>
  </div>`;
}

/** Girls and boys in one ring: girls in pink, boys in sky blue, each with its own share. */
function genderGauge(girls, boys, label, sub) {
  const g = girls || 0, b = boys || 0, tot = g + b;
  const gp = pct(g, tot), bp = tot ? Math.round((100 - gp) * 10) / 10 : 0;
  const r = 34, circ = 2 * Math.PI * r, gap = g && b ? 2 : 0;
  const gLen = Math.max(0, gp / 100 * circ - gap), bLen = Math.max(0, bp / 100 * circ - gap);
  const arc = (len, off, col) => len > 0 ? `<circle cx="44" cy="44" r="${r}" fill="none" stroke="${col}" stroke-width="8"
        stroke-dasharray="${len.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 44 44)"/>` : '';
  return `<div class="gauge">
    <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label="${esc(label)}: girls ${gp}%, boys ${bp}%">
      <circle class="ig-ring" cx="44" cy="44" r="${r}" fill="none" stroke-width="8"/>
      ${arc(gLen, gap / 2, C.girl)}
      ${arc(bLen, gp / 100 * circ + gap / 2, C.boy)}
      <circle cx="27" cy="38" r="3" fill="${C.girl}"/><text class="ig-num" x="47" y="42" text-anchor="middle" font-size="12.5" font-weight="700">${gp}%</text>
      <circle cx="27" cy="53" r="3" fill="${C.boy}"/><text class="ig-num" x="47" y="57" text-anchor="middle" font-size="12.5" font-weight="700">${bp}%</text>
    </svg>
    <b>${esc(label)}</b>
    <small>${esc(sub)}</small>
  </div>`;
}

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
    <div class="donut-leg">${parts.map(x => `<div><span><i style="background:${x.c}"></i>${esc(x.l)}</span><b>${num(x.v)} (${pct(x.v, tot)}%)</b></div>`).join('')}</div>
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
function trendSvg(days) {
  const W = 680, H = 170, padL = 16, padR = 16, padT = 12, padB = 40;
  const cw = W - padL - padR, ch = H - padT - padB;
  const n = Math.max(1, days.length);
  const maxDay = Math.max(1, ...days.map(d => d[1]));
  let cum = 0;
  const cums = days.map(d => (cum += d[1]));
  const maxCum = Math.max(1, cum);
  const slot = cw / n, xAt = i => padL + slot * (i + 0.5);
  const bw = Math.max(4, Math.min(40, slot * 0.62));
  const every = n <= 14 ? 1 : Math.ceil(n / 10);              // which days get a date under them
  const label = d => new Date(d + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  const bars = days.map(([d, v], i) => {
    const h = (v / maxDay) * ch;
    const x = xAt(i) - bw / 2, y = padT + ch - h, last = i === n - 1;
    const num_ = n <= 31 || v === maxDay || last ? `<text class="ig-num" x="${xAt(i).toFixed(1)}" y="${(padT + ch + 14).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700">${num(v)}</text>` : '';
    const date = i % every === 0 || last ? `<text class="ig-mut" x="${xAt(i).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9.5"${last ? ' font-weight="700"' : ''}>${last ? 'Today' : esc(label(d))}</text>` : '';
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(v ? 2 : 0, h).toFixed(1)}" rx="3" style="fill:${last ? C.all : C.all2}"/>${num_}${date}`;
  }).join('');

  const H2 = 92, t2 = 18, c2 = H2 - t2 - 10;
  const yC = c => t2 + c2 - (c / maxCum) * c2;
  const pts = cums.map((c, i) => `${xAt(i).toFixed(1)},${yC(c).toFixed(1)}`).join(' ');
  const end = n - 1, endTxt = `<text class="ig-num" x="${Math.min(xAt(end), W - padR - 30).toFixed(1)}" y="${(yC(cums[end] || 0) - 8).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700">${num(cum)} total</text>`;

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible" role="img" aria-label="New teams per day">
    <line class="ig-grid" x1="${padL}" y1="${padT + ch}" x2="${W - padR}" y2="${padT + ch}"/>
    ${bars}
  </svg>
  <p class="lg"><span><i style="background:${C.all2}"></i>Teams registered that day (number under each bar; darker = today)</span><span>Best day: ${num(maxDay)} teams</span></p>
  <svg viewBox="0 0 ${W} ${H2}" width="100%" style="display:block;overflow:visible;margin-top:8px" role="img" aria-label="Running total of teams">
    <line class="ig-grid" x1="${padL}" y1="${t2 + c2}" x2="${W - padR}" y2="${t2 + c2}"/>
    <polyline points="${pts}" fill="none" style="stroke:${C.all}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="${xAt(end).toFixed(1)}" cy="${yC(cums[end] || 0).toFixed(1)}" r="4" style="fill:${C.all}"/>
    ${endTxt}
  </svg>
  <p class="lg"><span><i style="background:${C.all}"></i>Running total since opening (its own scale: 0 to ${num(cum)})</span></p>`;
}

// A class keeps the same colour whatever its rank: colours go by class name in A–Z order; past six, "Other".
function classParts(tr) {
  const names = tr.map(x => x[0]).sort((a, b) => a.localeCompare(b));
  const col = l => CLASS_COLORS[names.indexOf(l)];
  const main = tr.filter(([l]) => names.indexOf(l) < CLASS_COLORS.length), rest = tr.filter(([l]) => names.indexOf(l) >= CLASS_COLORS.length);
  return main.map(([l, v]) => ({ l, v, c: col(l) })).concat(rest.length ? [{ l: 'Other', v: rest.reduce((s, x) => s + x[1], 0), c: C.all2 }] : []);
}

export function infographic(p, data, who = '') {
  const m = metrics(p, data), out = [];
  const when = new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const days = daysSinceOpen(p, data);

  out.push(`<div class="hd"><div><span class="mk">M A R S A D · VISUAL ANALYTICS</span><h2>${esc(p.name)}</h2></div><div class="dt">${esc(m.phase)}<br>${esc(when)}</div></div>`);

  out.push(`<div class="kpis">
    <div class="kpi"><div><b>${num(m.v)}</b><span>${esc(m.unit)}</span></div></div>
    <div class="kpi"><div><b>${m.target ? pct(m.v, m.target) + '%' : '—'}</b><span>Target progress${m.promised ? ` · ${m.coveragePct}% w/ pipeline` : ''}</span></div></div>
    <div class="kpi"><div><b>${num(m.todayNew)}</b><span>Registered today (${m.perDay}/day avg)</span></div></div>
    <div class="kpi"><div><b>${m.girlsPct != null ? `${m.girlsPct}% · ${m.boysPct ?? '—'}%` : (m.people ? num(m.people) : '—')}</b><span>${m.girlsPct != null ? `Girls · Boys (${num(m.gendered ?? m.people)} members)` : 'Members'}</span></div></div>
  </div>`);

  const gauges = [];
  const gpN = m.byLevel?.GP || 0, stN = m.byLevel?.STEM || 0, restN = Math.max(0, m.v - gpN - stN);
  const split = [{ v: gpN, c: C.gp }, { v: stN, c: C.stem }, { v: restN, c: C.all }];
  const range = (a, b) => a === b ? num(a) : `${num(a)}–${num(b)}`;
  if (m.range) {
    const P = m.range.parts;
    gauges.push(radialGauge(m.v, m.range.low, 'All teams vs target', `${num(m.v)} of ${num(m.range.low)} (target ${range(m.range.low, m.range.high)})`, split));
    gauges.push(radialGauge(gpN, P.GP[0], LEVEL_NAMES.GP, `${num(gpN)} of ${num(P.GP[0])} (target ${range(P.GP[0], P.GP[1])})`, C.gp));
    gauges.push(radialGauge(stN, P.STEM[0], LEVEL_NAMES.STEM, `${num(stN)} of ${num(P.STEM[0])} (target ${range(P.STEM[0], P.STEM[1])})`, C.stem));
  } else if (m.target) {
    gauges.push(radialGauge(m.v, m.target, 'Teams vs target', `${num(m.v)} of ${num(m.target)}`, (gpN || stN) ? split : C.all));
    if (m.promised) gauges.push(radialGauge(m.v + m.promised, m.target, 'With promised teams', `${num(m.v)} so far + ${num(m.promised)} promised, of ${num(m.target)}`, [{ v: m.v, c: C.all }, { v: m.promised, c: C.all2 }]));
  }
  if (m.girlsPct != null) gauges.push(genderGauge(m.girls || 0, m.boys != null ? m.boys : Math.max(0, (m.gendered || m.people || 0) - (m.girls || 0)), 'Girls · Boys', `${num(m.girls)} girls · ${m.boys != null ? num(m.boys) : '—'} boys`));

  // Each bar is drawn against ITS OWN target (its own scale), and every row says "now / target" in words.
  const vs = (v, a, b) => `${num(v)} / ${range(a, b)} (${pct(v, a)}%)`;
  const scaleOf = (...x) => Math.max(1, ...x.filter(y => y != null)) * 1.05;
  const marks = (ly) => `<p class="lg"><span><em class="lo"></em>Target low end</span><span><em class="hi"></em>Target high end</span>${ly ? '<span><em class="ly"></em>Last year\'s final count</span>' : ''}</p>`;
  const segLegend = (gpN || stN) ? `<p class="lg"><span><i style="background:${C.gp}"></i>${esc(LEVEL_NAMES.GP)}</span><span><i style="background:${C.stem}"></i>${esc(LEVEL_NAMES.STEM)}</span>${restN ? `<span><i style="background:${C.all}"></i>No track yet (${num(restN)})</span>` : ''}</p>` : '';
  const anyLy = m.last != null || m.lastByLevel?.GP != null || m.lastByLevel?.STEM != null;
  const targetBars = m.range
    ? hbar('All teams', m.v, scaleOf(m.range.high, m.v, m.last), { parts: split, lo: m.range.low, hi: m.range.high, ly: m.last, right: vs(m.v, m.range.low, m.range.high) })
      + hbar(LEVEL_NAMES.GP, gpN, scaleOf(m.range.parts.GP[1], gpN, m.lastByLevel?.GP), { color: C.gp, lo: m.range.parts.GP[0], hi: m.range.parts.GP[1], ly: m.lastByLevel?.GP, right: vs(gpN, m.range.parts.GP[0], m.range.parts.GP[1]) })
      + hbar(LEVEL_NAMES.STEM, stN, scaleOf(m.range.parts.STEM[1], stN, m.lastByLevel?.STEM), { color: C.stem, lo: m.range.parts.STEM[0], hi: m.range.parts.STEM[1], ly: m.lastByLevel?.STEM, right: vs(stN, m.range.parts.STEM[0], m.range.parts.STEM[1]) })
      + segLegend + marks(anyLy)
    : (m.target ? hbar('Teams so far', m.v, scaleOf(m.target, m.v, m.last), { parts: (gpN || stN) ? split : null, hi: m.target, ly: m.last, right: `${num(m.v)} / ${num(m.target)} (${pct(m.v, m.target)}%)` })
      + (m.promised ? hbar('With promised', m.v + m.promised, scaleOf(m.target, m.v + m.promised, m.last), { parts: [{ v: m.v, c: C.all }, { v: m.promised, c: C.all2 }], hi: m.target, right: `${num(m.v + m.promised)} / ${num(m.target)} (${pct(m.v + m.promised, m.target)}%)` }) : '')
      + segLegend + `<p class="lg"><span><em class="hi"></em>Target</span>${m.last != null ? '<span><em class="ly"></em>Last year\'s final count</span>' : ''}${m.promised ? `<span><i style="background:${C.all2}"></i>Promised, not registered yet</span>` : ''}</p>` : '<p class="q">No target configured.</p>');

  out.push(chart('Target Achievement & Outlook', `Rings: % = teams so far ÷ the low end of the target${m.range ? '' : ''}. Bars: each row is measured against its own target, so read a bar against its own lines, not against the other rows${m.weeksLeft != null ? ` · ${num(m.weeksLeft)} weeks left` : ''}.`,
    `<div class="gauges">${gauges.join('')}</div><div style="margin-top:12px">${targetBars}</div>`,
    NOTES.target(m)));

  out.push(chart('Teams per day since opening', `Each day's new teams, and the running total since ${days[0] ? new Date(days[0][0] + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'opening'}. Last 7 days: ${num(m.weekNew)}${m.prev ? ` (the 7 days before: ${num(m.prev)})` : ''}.`,
    trendSvg(days), NOTES.speed(m)));

  const halves = [];
  if (m.byLevel && (m.byLevel.GP || m.byLevel.STEM)) {
    halves.push(chart('Segment Distribution (STEM vs GP)', 'Share of registered teams by track.',
      donutChart([{ l: 'GP (University)', v: m.byLevel.GP || 0, c: C.gp }, { l: 'STEM (School)', v: m.byLevel.STEM || 0, c: C.stem }]), NOTES.levels(m)));
  } else if (Object.keys(data.byTrack || {}).length) {
    const tr = Object.entries(data.byTrack).sort((a, b) => b[1] - a[1]);
    halves.push(chart('Class / Track Breakdown', 'Share across competition classes.',
      donutChart(classParts(tr)), null));
  }
  if (m.girlsPct != null) {
    halves.push(chart('Girls and boys', `${num(m.girls)} girls (${m.girlsPct}%) · ${m.boys != null ? num(m.boys) : '—'} boys (${m.boysPct ?? '—'}%).`,
      donutChart([{ l: 'Girls', v: m.girls || 0, c: C.girl }, { l: 'Boys', v: m.boys || 0, c: C.boy }]), NOTES.girls(m)));
  } else if (p.kind === 'robotics' && data.pending != null) {
    halves.push(chart('Conversion Funnel (Paid vs Pending)', 'Teams with numeric Order ID vs awaiting payment.',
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
    row4.push(chart('Geographic Distribution (Top Governorates)', `${num(m.govs.length)} governorate(s) represented${split ? ' — total, GP and STEM' : ''}.`, bars, NOTES.govs(m)));
  } else if (Object.keys(data.byEmirate || {}).length) {
    const em = Object.entries(data.byEmirate).sort((a, b) => b[1] - a[1]);
    const max = em[0]?.[1] || 1;
    row4.push(chart('Emirates Breakdown', 'Teams by emirate.', em.map(([k, v]) => hbar(k, v, max)).join(''), null));
  }
  if (m.approved != null) {
    const ba = beforeAfter(data), max = Math.max(1, ba.before.teams);
    row4.push(chart('Filtration Funnel', 'Registered vs approved teams passing quality rules.',
      hbar('Registered', ba.before.teams, max, { color: C.all2 }) + hbar('Approved', m.approved, max, { color: C.all, right: `${num(m.approved)} (${pct(m.approved, ba.before.teams)}% of registered)` }),
      NOTES.filtration(m)));
  }
  if (row4.length === 2) out.push(`<div class="grid2">${row4[0]}${row4[1]}</div>`); else out.push(...row4);

  out.push(`<div class="ft"><span>Prepared by ${esc(who || 'MARSAD')}</span><span>MARSAD · GIE Management Analytics · ${esc(when)}</span></div>`);
  return `<div class="ig">${out.join('')}</div>`;
}

export const IG_CSS = IG_SCREEN_CSS;
/** The infographic as a printable light-background page (for PDF export). */
export const infographicDoc = (p, data, who) => `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:10mm}body{margin:0;background:#fff}${IG_PDF_CSS}</style></head><body>${infographic(p, data, who)}</body></html>`;
