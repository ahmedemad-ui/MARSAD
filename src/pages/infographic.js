// Infographic tab: visual-first Data Analysis dashboard inside the app,
// plus crisp white A4 printable styling when exported to PDF via infographicDoc().
import { teamSizes, tracksOf, placeRows, monthsOf, firstMonth, TRACK_COLORS, bucketDays, endedSeason, withAllTracks, placesOf, realPlaces, cap, metrics, NOTES, daysSinceOpen, beforeAfter, pct, leads, split100, LEVEL_NAMES } from '../lib/insight.js';
import { esc, num } from './ui.js';
import { narrowScreen } from './lyChart.js';
import { highDays } from '../lib/highDays.js';
import { getSettings } from '../lib/store.js';
import { orgRanking, orgTakeaway, placeOrgRanking, placeOrgTakeaway } from '../lib/orgs.js';

const C = {
  ink: '#111827', soft: '#6b7280', line: '#e5e7eb', bg: '#f8fafc',
  v: '#7C63FF', v2: '#B8A8FF', gp: '#7C63FF', stem: '#2FC28B',
  girl: '#ec4899', boy: '#3b82f6', warn: '#F2B544', bad: '#F06A6A', hi: 'var(--ig-hi)',
  all: 'var(--ig-all)', all2: 'var(--ig-all2)'
};
const CLASS_COLORS = ['#7C63FF', '#f47230', '#00b894', '#d28e05'];
// Every project uses Egypt's calm colours: violet, green, blue, always in the order of tracksOf(). Never more than three in a chart.
const mix = (list, l = 0) => list.map((x, i) => ({ l: x[0], v: x[1], c: [TRACK_COLORS.gp, TRACK_COLORS.stm, TRACK_COLORS.blu][i + l] }));

const BASE_IG = `
.ig{font-family:Manrope,Arial,Helvetica,sans-serif;font-size:13px;line-height:1.45}
.ig *{box-sizing:border-box}
.ig .hd{display:flex;justify-content:space-between;align-items:center;gap:12px;border-radius:18px;padding:16px 20px;margin-bottom:16px}
.ig .hd-l{display:flex;align-items:center;gap:10px}
.ig .hd .mk{font-size:10px;letter-spacing:4px;opacity:.7;display:block}
.ig .hd h2{margin:3px 0 0;font-size:22px;font-weight:700;letter-spacing:.2px}
.ig .hd .dt{text-align:right;font-size:11px;opacity:.85}
.ig .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}
.ig .kpis.k2{grid-template-columns:repeat(2,1fr)}
.ig .kpis.k3{grid-template-columns:repeat(3,1fr)}
.ig .kpi{border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;justify-content:space-between;gap:8px}
.ig .kpi-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
.ig .kpi-lbl{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em}
.ig .kpi b.kv{display:block;font-size:24px;font-weight:700;line-height:1.08}
.ig .kpi small.ks{display:block;font-size:11.5px;line-height:1.3;margin-top:2px}
.ig .kpi-ring{display:flex;align-items:center;gap:12px}
.ig .mbar{height:8px;border-radius:99px;overflow:hidden;display:flex;gap:2px}
.ig .mbar i{display:block;height:100%;border-radius:99px}
.ig .mleg{display:flex;justify-content:space-between;gap:8px;font-size:11px;margin-top:4px}
.ig .cmp-bars{display:grid;gap:5px;margin-top:2px}
.ig .cmp-r{display:grid;grid-template-columns:74px 1fr auto;gap:8px;align-items:center;font-size:11px}
.ig .cmp-t{height:8px;border-radius:99px;overflow:hidden}
.ig .cmp-t i{display:block;height:100%;border-radius:99px}
.ig .grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px}
.ig .ch{border-radius:20px;padding:18px 20px;margin:0 0 16px;page-break-inside:avoid;position:relative;display:flex;flex-direction:column}
.ig .grid2 .ch{margin:0}
.ig .ch-h{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:12px}
.ig .ch h3{margin:0;font-size:16px;font-weight:700;line-height:1.3}
.ig .ch-b{flex:1}
.ig .ig-take{margin:12px 0 0;padding-top:10px;font-size:12.5px;line-height:1.45}
.ig .ig-take b{margin-right:6px;font-size:11px;text-transform:uppercase;letter-spacing:.05em}
.ig .ig-info{position:relative;flex:none}
.ig .ig-info>summary{list-style:none;cursor:pointer;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font:italic 600 12px Georgia,serif;user-select:none}
.ig .ig-info>summary::-webkit-details-marker{display:none}
.ig .ig-pop{position:absolute;right:0;top:30px;z-index:20;width:min(340px,80vw);border-radius:14px;padding:12px 14px;font-size:12px;line-height:1.45;box-shadow:0 14px 32px rgba(0,0,0,.45)}
.ig .ig-pop p{margin:0}.ig .ig-pop p+p{margin-top:6px}
.ig .ig-pop .note{margin-top:8px;padding-top:8px;grid-template-columns:1fr;gap:6px}
.ig .ig-pop .note div{padding:7px 9px}
.ig .row{display:grid;grid-template-columns:138px 1fr auto;gap:10px;align-items:center;margin:7px 0}
.ig .row .k{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ig .row .n{text-align:right;font-weight:700;font-size:12px;white-space:nowrap;min-width:68px}
.ig .row .n small{font-weight:400;opacity:.7;margin-left:4px}
.ig .row.org{grid-template-columns:minmax(0,1.45fr) minmax(56px,1fr) auto}
.ig .row.org.drill{cursor:pointer;border-radius:8px;padding:3px 6px;margin:2px -6px}
.ig .row.org.drill:hover{background:rgba(142,116,255,.12)}
.ig .row.org .k small{opacity:.72;font-weight:400}
.ig .row.org .n{min-width:34px}
.ig .ig-more{margin-top:8px;display:inline-flex;align-items:center;gap:6px;background:none;border:0;padding:4px 0;font-size:12px;font-weight:600;cursor:pointer}
.ig .ig-more:hover{text-decoration:underline}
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
.ig .note{width:100%;max-width:none;margin-top:10px;padding-top:10px;font-size:12px;display:grid;grid-template-columns:1fr;gap:8px}
.ig .note div{display:flex;flex-direction:column;gap:3px;padding:8px 10px;border-radius:10px}
.ig .note b{font-size:10.5px;text-transform:uppercase;letter-spacing:.06em}
.ig .tgr{padding:10px 0;border-bottom:1px solid rgba(127,127,160,.2)}
.ig .tgr:last-of-type{border-bottom:0;padding-bottom:2px}
.ig .tgh{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;font-size:13.5px;margin-bottom:6px}
.ig .tgh span{font-size:11.5px}
.ig .tgr .row{grid-template-columns:120px 1fr auto;margin:5px 0}
.ig .tgr .trk{height:11px;overflow:hidden}
.ig .tgr .tg2{height:8px}
.ig .tgr .tg2 i{background:#7c84a8}
.ig .fil-vis{display:flex;align-items:center;gap:18px}
.ig .fil-bars{flex:1;min-width:0}
.ig .ft{font-size:10.5px;padding-top:10px;margin-top:8px;display:flex;justify-content:space-between}
.ig .ig-cols{display:grid;gap:14px;align-items:end;min-height:158px;margin-top:4px}.ig .ig-cols>div{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;text-align:center}.ig .ig-cols b{font-size:14px}.ig .ig-cols i{display:block;width:min(46px,80%);border-radius:5px 5px 0 0}
.ig .ig-mons{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.ig .ig-mons button{border-radius:99px;padding:4px 10px;font:500 11.5px Manrope,Arial,sans-serif;border:1px solid #cbd5e1;background:none;color:inherit}.ig .ig-mons b{margin-left:3px}.ig .ig-mons button.on{background:#7C63FF;border-color:#7C63FF;color:#fff}
.ig .grid2 .fil-vis{gap:14px}.ig .grid2 .fil-bars{flex:1;min-width:0}.ig .grid2 .fil-bars .row{grid-template-columns:72px minmax(40px,1fr) auto;gap:8px}.ig .grid2 .fil-bars .n{min-width:0}.ig .kpi-cols{display:flex;justify-content:space-between;align-items:flex-end;gap:12px}.ig .mcols{display:flex;align-items:flex-end;gap:4px;height:34px}.ig .mcols i{width:9px;border-radius:2px 2px 0 0}
@media(max-width:760px){.ig .kpis,.ig .kpis.k2,.ig .kpis.k3,.ig .grid2{grid-template-columns:1fr}.ig .row{grid-template-columns:112px 1fr auto}.ig .tgr .row{grid-template-columns:96px 1fr auto}.ig .fil-vis{flex-direction:column;align-items:stretch}}
`;

export const IG_SCREEN_CSS = BASE_IG + `
.ig{color:var(--ink);--ig-all:#C7CBEA;--ig-all2:rgba(199,203,234,.38);--ig-hi:#D6CCFF}
.ig .lg{font-size:12.5px}
@media(min-width:900px){.ig .lg{font-size:13px}.ig .lg i{width:10px;height:10px}}
.ig .hd{background:rgba(255,255,255,.04);border:1px solid var(--line)}
.ig .kpi,.ig .ch{background:rgba(255,255,255,.028);border:1px solid var(--line)}
.ig .kpi-lbl,.ig small.ks,.ig .mleg,.ig .cmp-r,.ig .lg,.ig .note b,.ig .ft,.ig .tgh span,.ig .ig-take{color:var(--mute)}
.ig .ig-take b{color:var(--v2)}
.ig .ig-more{color:var(--v2)}
.ig .ig-info>summary{border:1px solid var(--line);color:var(--mute);background:rgba(255,255,255,.03)}
.ig .ig-info[open]>summary,.ig .ig-info>summary:hover{border-color:var(--v);color:var(--ink)}
.ig .ig-pop{background:#12153A;border:1px solid rgba(142,116,255,.45);color:var(--ink)}
.ig .note div{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)}
.ig .trk,.ig .cmp-t,.ig .mbar{background:rgba(255,255,255,.08)}
.ig .trk em.hi,.ig .lg em.hi{background:#fff}
.ig .donut-leg div,.ig .note,.ig .ft,.ig .ig-take{border-color:var(--line)}
.ig .donut-leg div{border-bottom:1px dashed var(--line)}
.ig .ig-mons button{border-color:var(--line);color:var(--mute);cursor:pointer}.ig .ig-mons button b{color:var(--ink)}.ig .ig-mons button.on{background:rgba(142,116,255,.2);border-color:var(--v);color:var(--ink)}.ig .ig-mons button:disabled{opacity:.4;cursor:default}
.ig .note{border-top:1px dashed var(--line)}
.ig .ig-take{border-top:1px solid var(--line)}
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
.ig .kpi-lbl,.ig small.ks,.ig .mleg,.ig .cmp-r,.ig .lg,.ig .note b,.ig .ft,.ig .tgh span,.ig .ig-take{color:${C.soft}}
.ig .ig-take b{color:#4338ca}
.ig .ig-info,.ig .ig-more,.ig .ig-tap.lg{display:none}
.ig .trk,.ig .cmp-t,.ig .mbar{background:#eef2f7}
.ig .trk em.hi,.ig .lg em.hi{background:${C.ink}}
.ig .donut-leg div{border-bottom:1px dashed ${C.line}}
.ig .ig-take{border-top:1px solid ${C.line}}
.ig .ft{border-top:1px solid ${C.line}}
.ig svg text.ig-num{fill:${C.ink}}
.ig svg text.ig-mut{fill:${C.soft}}
.ig svg circle.ig-ring{stroke:#e5e7eb}
.ig svg line.ig-grid{stroke:${C.line}}
`;

const noteHtml = x => x ? `<div class="note"><div><b>The gap</b><span>${esc(x.miss)}</span></div><div><b>What it means</b><span>${esc(x.means)}</span></div><div><b>Next step</b><span>${esc(x.todo)}</span></div></div>` : '';
const infoBtn = (desc, nt) => (desc || nt) ? `<details class="ig-info"><summary aria-label="How this is counted">i</summary><div class="ig-pop">${desc ? `<p>${esc(desc)}</p>` : ''}${noteHtml(nt)}</div></details>` : '';
const chart = (q, desc, body, take, nt = null) => `<section class="ch">
  <div class="ch-h"><h3>${esc(q)}</h3>${infoBtn(desc, nt)}</div>
  <div class="ch-b">${body}</div>
  ${take ? `<p class="ig-take"><b>Takeaway</b>${esc(take)}</p>` : ''}
</section>`;

function ringSvg(percent, color = C.v, size = 56, label = null) {
  const r = size * 0.38, cx = size / 2, circ = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, percent || 0));
  const len = (p / 100) * circ;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex:none">
    <circle class="ig-ring" cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke-width="${Math.max(5, Math.round(size * 0.12))}"/>
    <circle cx="${cx}" cy="${cx}" r="${r}" fill="none" style="stroke:${color}" stroke-width="${Math.max(5, Math.round(size * 0.12))}" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${cx} ${cx})"/>
    <text class="ig-num" x="${cx}" y="${cx + 4}" text-anchor="middle" font-size="${Math.round(size * 0.24)}" font-weight="700">${label ?? `${p}%`}</text>
  </svg>`;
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
    <div class="donut-leg">${(sh => parts.map((x, i) => `<div><span><i style="background:${x.c}"></i>${esc(x.l)}</span><b>${sh[i]}% <small>(${num(x.v)} of ${num(tot)})</small></b></div>`).join(''))(split100(parts.map(x => x.v)))}</div>
  </div>`;
}

// Two parts of one number: the violet part is what is done.
const split2 = (a, b, la, lb) => `<div class="mbar"><i style="width:${pct(a, Math.max(1, a + b))}%;background:${C.v}"></i><i style="width:${100 - pct(a, Math.max(1, a + b))}%;background:${C.v2}"></i></div><div class="mleg"><span>${la}</span><span>${lb}</span></div>`;
const legend = list => `<p class="lg">${list.map(([l, c]) => `<span><i style="background:${c}"></i>${esc(l)}</span>`).join('')}</p>`;
// A few columns with the number on top.
function columns(list) {
  const mx = Math.max(1, ...list.map(x => x.v));
  return `<div class="ig-cols" style="grid-template-columns:repeat(${list.length},minmax(0,1fr))">${list.map(x => `<div><b>${num(x.v)}</b><i style="height:${Math.max(x.v ? 4 : 1, x.v / mx * 110).toFixed(0)}px;background:${x.c}"></i><span>${esc(x.l)}</span></div>`).join('')}</div>`;
}

function hbar(label, v, max, { color = C.v, parts, lo, hi, ly, right, cls = '' } = {}) {
  const w = x => Math.min(100, x / Math.max(1, max) * 100);
  let fill;
  if (parts) {
    let left = 0;
    const live = parts.filter(x => x.v > 0);
    fill = live.map((x, i) => { const a = w(left), b = w(left + x.v); left += x.v;
      return `<i class="seg${i === 0 ? ' first' : ''}${i === live.length - 1 ? ' end' : ''}" style="left:${a}%;width:${Math.max(0, b - a - (i < live.length - 1 ? 0.4 : 0))}%;background:${x.c}"></i>`; }).join('');
  } else fill = `<i style="width:${w(v)}%;background:${color}"></i>`;
  return `<div class="row ${cls}"><span class="k">${esc(label)}</span><div class="trk">${fill}${lo != null ? `<em class="lo" style="left:${w(lo)}%"></em>` : ''}${hi != null ? `<em class="hi" style="left:${w(hi)}%"></em>` : ''}${ly != null ? `<em class="ly" style="left:${w(ly)}%"></em>` : ''}</div><span class="n">${right ?? num(v)}</span></div>`;
}

// Two charts, one scale each (never two scales on one chart): daily bars, then running total line.
function trendSvg(days, word = 'teams', hi = null, closed = false, per = 'day', all = null) {
  const total = days.reduce((a, d) => a + d[1], 0);
  if (!total) return `<p class="lg">No ${word} yet since opening. The bars appear with the first one.</p>`;
  const nar = narrowScreen(), f = nar ? 1.3 : 1;
  const W = nar ? 500 : 680, H = nar ? 180 : 170, padL = 16, padR = 16, padT = 12, padB = nar ? 48 : 40;
  const cw = W - padL - padR, ch = H - padT - padB;
  const n = Math.max(1, days.length);
  const maxDay = Math.max(1, ...days.map(d => d[1]));
  const top = Math.max(maxDay, hi ? hi.need : 0);
  let cum = 0;
  const line = all || days, cums = line.map(d => (cum += d[1]));
  const maxCum = Math.max(1, cum);
  const slot = cw / n, xAt = i => padL + slot * (i + 0.5);
  const bw = Math.max(4, Math.min(40, slot * 0.62));
  const every = nar ? (n <= 8 ? 1 : Math.ceil(n / 6)) : n <= 14 ? 1 : Math.ceil(n / 10);
  const label = d => new Date(d + 'T00:00').toLocaleDateString('en-GB', per === 'month' ? { month: 'short' } : { day: 'numeric', month: 'short' });

  const bars = days.map(([d, v, z], i) => {
    const h = (v / top) * ch;
    const x = xAt(i) - bw / 2, y = padT + ch - h, last = i === n - 1;
    const num_ = n <= (nar ? 14 : 31) || v === maxDay || last ? `<text class="ig-num" x="${xAt(i).toFixed(1)}" y="${(padT + ch + 14 * f).toFixed(1)}" text-anchor="middle" font-size="${11.5 * f}" font-weight="700">${num(v)}</text>` : '';
    const date = (i % every === 0 && (!all || last || n - 1 - i >= Math.max(1, every * .6))) || last ? `<text class="ig-mut" x="${xAt(i).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="${9.5 * f}"${last ? ' font-weight="700"' : ''}>${last && !closed && per === 'day' ? 'Today' : esc(label(d))}</text>` : '';
    return `<g class="ig-day" data-drill="day" data-v="${per === 'day' ? d : d + '|' + z}" role="button" aria-label="${esc(label(d))}: ${num(v)} ${word}"><rect x="${(xAt(i) - slot / 2).toFixed(1)}" y="${padT}" width="${slot.toFixed(1)}" height="${(ch + 2).toFixed(1)}" fill="transparent"/><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(v ? 2 : 0, h).toFixed(1)}" rx="3" style="fill:${last && !closed ? C.v2 : C.v}"/></g>${num_}${date}`;
  }).join('');

  const H2 = 88, t2 = 18, c2 = H2 - t2 - 10;
  const yC = c => t2 + c2 - (c / maxCum) * c2;
  const slotC = cw / Math.max(1, line.length), xC = i => padL + slotC * (i + 0.5);
  const pts = cums.map((c, i) => `${xC(i).toFixed(1)},${yC(c).toFixed(1)}`).join(' ');
  const end = line.length - 1, endTxt = `<text class="ig-num" x="${Math.min(xC(end), W - padR - 30).toFixed(1)}" y="${(yC(cums[end] || 0) - 8).toFixed(1)}" text-anchor="middle" font-size="${10.5 * f}" font-weight="700">${num(cum)} total</text>`;

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible" role="img" aria-label="New teams per day">
    <line class="ig-grid" x1="${padL}" y1="${padT + ch}" x2="${W - padR}" y2="${padT + ch}"/>
    ${bars}
    ${hi ? (yL => `<line x1="${padL}" y1="${yL}" x2="${W - padR - 18}" y2="${yL}" style="stroke:${C.hi}" stroke-width="1.5" stroke-dasharray="5 4" pointer-events="none"/><text x="${W - padR}" y="${(+yL + 3.5).toFixed(1)}" text-anchor="end" font-size="${10.5 * f}" font-weight="700" style="fill:${C.hi}">${num(hi.need)}</text>`)((padT + ch - (hi.need / top) * ch).toFixed(1)) : ''}
  </svg>
  <p class="lg"><span><i style="background:${C.v}"></i>${{ day: 'Daily', week: 'Weekly', month: 'Monthly' }[per]} ${word}</span>${closed ? '' : `<span><i style="background:${C.v2}"></i>${per === 'day' ? 'Today' : `This ${per}`}</span>`}${hi ? `<span><i style="height:0;border-top:2px dashed ${C.hi};vertical-align:3px"></i>Above the dashed line = a high day: ${num(hi.need)} or more ${word} that day</span>` : ''}<span>Best ${per}: ${num(maxDay)} ${word}${(b => b ? ` (${esc(label(b[0]))})` : '')(days.find(d => d[1] === maxDay))}</span></p>
  <svg viewBox="0 0 ${W} ${H2}" width="100%" style="display:block;overflow:visible;margin-top:8px" role="img" aria-label="Running total of teams">
    <line class="ig-grid" x1="${padL}" y1="${t2 + c2}" x2="${W - padR}" y2="${t2 + c2}"/>
    <polyline points="${pts}" fill="none" style="stroke:${C.all}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="${xC(end).toFixed(1)}" cy="${yC(cums[end] || 0).toFixed(1)}" r="4" style="fill:${C.all}"/>
    ${endTxt}
  </svg>
  <p class="lg ig-tap">${per === 'day' ? `Tap a day to see its ${word} and what they have in common.` : `Tap a bar to see its ${word}.`}</p>
  <p class="lg"><span><i style="background:${C.all}"></i>Running total since opening (0 to ${num(cum)} ${word})</span></p>`;
}

function classParts(tr) {
  const names = tr.map(x => x[0]).sort((a, b) => a.localeCompare(b));
  const col = l => CLASS_COLORS[names.indexOf(l)];
  const main = tr.filter(([l]) => names.indexOf(l) < CLASS_COLORS.length), rest = tr.filter(([l]) => names.indexOf(l) >= CLASS_COLORS.length);
  return main.map(([l, v]) => ({ l, v, c: col(l) })).concat(rest.length ? [{ l: 'Other', v: rest.reduce((s, x) => s + x[1], 0), c: C.all2 }] : []);
}

function orgInfographicCard(rank, level, kind, color, uae = false) {
  const q = kind === 'universities' ? 'Which universities register the most?' : 'Which schools register the most?';
  const exp = `Top 10 ${kind} by registered teams. Name variants are merged into one ${kind === 'universities' ? 'university' : 'school'}; ${uae ? 'the emirate is where its teams registered from' : 'the governorate is where the institution itself is located'}.`;
  if (!rank.top10.length) {
    return chart(q, exp, `<p class="lg">${rank.review.n ? `${num(rank.review.n)} teams need review.` : `No ${kind} yet.`}</p>`, '');
  }
  const max = Math.max(1, rank.top10[0].n);
  const bars = rank.top10.map(r => `<div class="row org drill" tabindex="0" role="button" data-drill="${uae ? 'porg' : 'org'}" data-v="${esc(level + '|' + (uae ? r.key : r.name))}">
    <span class="k">${esc(r.name)}${r.gov ? ` <small>· ${esc(r.gov)}</small>` : ''}</span>
    <div class="trk"><i style="width:${Math.min(100, r.n / max * 100).toFixed(1)}%;background:${color}"></i></div>
    <span class="n">${num(r.n)}</span>
  </div>`).join('');
  const more = rank.restCount || rank.review.n
    ? `<button type="button" class="ig-more ig-tap drill" data-drill="${uae ? 'porgall' : 'orgall'}" data-v="${level}">${rank.restCount ? `+ ${num(rank.restCount)} more ${kind} · ${num(rank.restTeams)} teams` : ''}${rank.restCount && rank.review.n ? ' · ' : ''}${rank.review.n ? `${num(rank.review.n)} ${rank.review.n === 1 ? 'needs' : 'need'} review` : ''} →</button>`
    : '';
  return chart(q, exp, bars + more, (uae ? placeOrgTakeaway : orgTakeaway)(rank, kind));
}

export function infographic(p, data, who = '', month = '') {
  const m = { ...metrics(p, data), last: null, lastByLevel: null }, out = [];
  const when = new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const days = daysSinceOpen(p, data);
  const sd = m.sd, dly = sd ? m.v - sd.at.all : 0;

  const countDesc = `${m.unit[0].toUpperCase() + m.unit.slice(1)} = unique ${m.unit} registered, with test rows and repeated ${p.flex?.who || 'teams'} removed. ${m.target ? `% of target = ${m.unit} ÷ ${m.range ? 'the minimum target' : 'the target'} (${num(m.target)} teams). ` : ''}${endedSeason(p) ? 'The season is over, so the numbers do not change.' : m.fullDays ? 'Last 7 full days = the 7 days before today.' : sd ? `Days 1–${num(sd.day)} = every day since registration opened, today included. Last year is compared over its own first ${num(sd.day)} days of registration.` : 'Last 7 days = today and the 6 days before it.'}`;

  out.push(`<div class="hd"><div class="hd-l"><div><span class="mk">M A R S A D · VISUAL ANALYTICS</span><h2>${esc(p.name)}</h2></div>${infoBtn(countDesc)}</div><div class="dt">${esc(m.phase)}<br>${esc(when)}</div></div>`);

  const TL = (data.lists?.teams || []).filter(t => t.paid !== false), TK = m.range ? [] : tracksOf(p).map(x => ({ ...x, n: data.byTrack?.[x.key] ?? TL.filter(x.of).length })).filter(x => x.n || x.target).sort((a, b) => b.n - a.n);
  const gpN = m.byLevel?.GP || 0, stN = m.byLevel?.STEM || 0, restN = Math.max(0, m.v - gpN - stN), suN = m.byLevel?.Startups || 0;
  const kpi1Visual = (gpN || stN)
    ? `<div class="mbar">${gpN ? `<i style="width:${pct(gpN, Math.max(1, m.v))}%;background:${C.gp}"></i>` : ''}${stN ? `<i style="width:${pct(stN, Math.max(1, m.v))}%;background:${C.stem}"></i>` : ''}${restN ? `<i style="width:${pct(restN, Math.max(1, m.v))}%;background:${C.all2}"></i>` : ''}</div>
       <div class="mleg"><span>GP ${num(gpN)}</span><span>STEM ${num(stN)}</span>${suN ? `<span>Startups ${num(suN)}</span>` : ''}</div>`
    : TK.length && m.v
    ? `<div class="mbar">${TK.map(x => `<i style="width:${pct(x.n, Math.max(1, m.v))}%;background:${x.color}"></i>`).join('')}</div>
       <div class="mleg">${TK.map(x => `<span>${esc(x.short)} ${num(x.n)}</span>`).join('')}</div>`
    : p.kind === 'robotics' && data.pending ? split2(m.v, data.pending, `Paid ${num(m.v)}`, `Waiting to pay ${num(data.pending)}`)
    : data.submitted != null && m.v ? split2(data.submitted, m.v - data.submitted, `Submitted a project ${num(data.submitted)}`, `Did not submit ${num(m.v - data.submitted)}`)
    : `<small class="ks">${p.kind === 'robotics' ? 'registered and paid' : `${esc(m.unit)} registered`}</small>`;

  const tgtPct = m.target ? pct(m.v, m.target) : 0;
  const kpi2Body = m.target
    ? `<div class="kpi-ring">${ringSvg(tgtPct, C.v, 54)}<div><b class="kv">${num(m.v)} <small style="font-size:13px;font-weight:500">/ ${num(m.target)}</small></b><small class="ks">${m.v < m.target ? `${num(m.target - m.v)} to go` : 'Target reached'}</small></div></div>`
    : `<b class="kv">—</b><small class="ks">No target set</small>`;

  const cmpMax = sd ? Math.max(1, m.v, sd.at.all) : Math.max(1, m.weekNew || 0, m.prev || 0);
  const ended = endedSeason(p), F = p.flex, cty = F ? placesOf(data.byCountry) : [], ctyR = F ? realPlaces(data.byCountry) : [];
  const kpi3Body = F && ended
    ? `<div class="kpi-top"><span class="kpi-lbl">${esc(cap(F.place[1]))}</span></div><div class="kpi-cols"><b class="kv">${num(ctyR.length)}</b><span class="mcols" aria-hidden="true">${ctyR.slice(0, 10).map(x => `<i style="height:${Math.max(12, x[1] / ctyR[0][1] * 100).toFixed(0)}%;background:${C.v}"></i>`).join('')}</span></div><small class="ks">${esc(ctyR.slice(0, ctyR.length > 4 ? 3 : 4).map(x => x[0]).join(' · ') + (ctyR.length > 4 ? ` + ${num(ctyR.length - 3)} more` : ''))}</small>`
    : sd
    ? `<div class="kpi-top"><span class="kpi-lbl">Days 1–${num(sd.day)}: this year vs last year</span><b style="font-size:16px;color:${dly >= 0 ? C.stem : C.warn}">${dly >= 0 ? '+' : '−'}${num(Math.abs(dly))}</b></div>
       <div class="cmp-bars">
         <div class="cmp-r"><span>This year</span><div class="cmp-t"><i style="width:${(m.v / cmpMax * 100).toFixed(1)}%;background:${C.v}"></i></div><b>${num(m.v)}</b></div>
         <div class="cmp-r"><span>Last year</span><div class="cmp-t"><i style="width:${(sd.at.all / cmpMax * 100).toFixed(1)}%;background:#7c84a8"></i></div><b>${num(sd.at.all)}</b></div>
       </div>`
    : `<div class="kpi-top"><span class="kpi-lbl">${m.fullDays ? 'Last 7 full days' : 'Last 7 days'}</span><b class="kv">${num(m.weekNew)}</b></div>
       <div class="cmp-bars">
         <div class="cmp-r"><span>Last 7 days</span><div class="cmp-t"><i style="width:${((m.weekNew || 0) / cmpMax * 100).toFixed(1)}%;background:${C.v}"></i></div><b>${num(m.weekNew || 0)}</b></div>
         ${m.daysOpen == null || m.daysOpen >= 14 ? `<div class="cmp-r"><span>7 days before</span><div class="cmp-t"><i style="width:${((m.prev || 0) / cmpMax * 100).toFixed(1)}%;background:${m.range ? '#7c84a8' : C.v2}"></i></div><b>${num(m.prev || 0)}</b></div>` : `<small class="ks">Opened ${num(m.daysOpen)} day${m.daysOpen === 1 ? '' : 's'} ago</small>`}
       </div>`;

  const kpi4Body = m.girlsPct != null
    ? `<div class="kpi-top"><span class="kpi-lbl">Girls &amp; boys</span><b style="font-size:14px">${m.girlsPct}% · ${m.boysPct ?? 100 - m.girlsPct}%</b></div>
       <div class="mbar"><i style="width:${m.girlsPct}%;background:${C.girl}"></i><i style="width:${m.boysPct ?? 100 - m.girlsPct}%;background:${C.boy}"></i></div>
       <div class="mleg"><span>Girls ${num(m.girls)}</span><span>Boys ${num(m.boys ?? 0)}</span></div>`
    : `<span class="kpi-lbl">Members</span><b class="kv">${m.people ? num(m.people) : '—'}</b>${data.adults != null && m.people ? `<div class="mbar"><i style="width:${pct(data.adults, m.people)}%;background:${C.v}"></i><i style="width:${100 - pct(data.adults, m.people)}%;background:${C.stem}"></i></div><div class="mleg"><span>18 or older ${num(data.adults)}</span><span>Under 18 ${num(m.people - data.adults)}</span></div>` : `<small class="ks">${m.people ? 'Total participants' : 'Shows with the first members'}</small>`}`;

  out.push(`<div class="kpis${F && ended ? (data.peopleByPlace || m.approved == null ? ' k2' : ' k3') : sd || (F && !m.target && (data.peopleByPlace || m.approved == null)) ? ' k3' : ''}">
    <div class="kpi"><span class="kpi-lbl">${esc(m.unit)}</span><b class="kv">${num(m.v)}</b>${kpi1Visual}</div>
    ${F && !m.target && (data.peopleByPlace || m.approved == null) ? `` : F && !m.target && m.approved != null ? `<div class="kpi"><span class="kpi-lbl">Passed filtration</span><div class="kpi-ring">${ringSvg(pct(m.approved, m.v), C.stem, 54)}<div><b class="kv">${num(m.approved)} <small style="font-size:13px;font-weight:500">/ ${num(m.v)}</small></b><small class="ks">${pct(m.approved, m.v)}% of registered</small></div></div></div>` : `<div class="kpi"><span class="kpi-lbl">${m.range ? 'Min target' : 'Target'}</span>${kpi2Body}</div>`}
    ${F && ended ? '' : `<div class="kpi">${kpi3Body}</div>`}
    ${sd ? '' : `<div class="kpi">${kpi4Body}</div>`}
  </div>`);

  const rounds = [], roundsAt = out.length; // the round charts come first, the bars after them (Ahmed, Dec 23)
  const split = [{ v: gpN, c: C.gp }, { v: stN, c: C.stem }, { v: restN, c: C.all }];
  const range = (a, b) => a === b ? num(a) : `${num(a)}–${num(b)}`;
  const vs = (v, a, b) => `${num(v)} / ${range(a, b)} (${pct(v, a)}%)`;
  const scaleOf = (...x) => Math.max(1, ...x.filter(y => y != null)) * 1.05;
  const marks = (ly) => `<p class="lg"><span><em class="lo"></em>Minimum target</span><span><em class="hi"></em>Maximum target</span>${ly ? '<span><em class="ly"></em>Last year\'s final count</span>' : ''}</p>`;
  const segLegend = (gpN || stN) ? `<p class="lg"><span><i style="background:${C.gp}"></i>${esc(LEVEL_NAMES.GP)}</span><span><i style="background:${C.stem}"></i>${esc(LEVEL_NAMES.STEM)}</span>${restN ? `<span><i style="background:${C.all}"></i>${suN && suN === restN ? 'Startups' : suN ? 'Startups and teams with no track' : 'No track yet'} (${num(restN)})</span>` : ''}</p>` : '';
  const anyLy = m.last != null || m.lastByLevel?.GP != null || m.lastByLevel?.STEM != null;
  const S = m.range ? scaleOf(m.range.high, m.v, m.last) : 1;
  const targetBars = m.range
    ? hbar('All teams', m.v, S, { parts: split, lo: m.range.low, hi: m.range.high, ly: m.last, right: vs(m.v, m.range.low, m.range.high) })
      + hbar(LEVEL_NAMES.GP, gpN, S, { color: C.gp, lo: m.range.parts.GP[0], hi: m.range.parts.GP[1], ly: m.lastByLevel?.GP, right: vs(gpN, m.range.parts.GP[0], m.range.parts.GP[1]) })
      + hbar(LEVEL_NAMES.STEM, stN, S, { color: C.stem, lo: m.range.parts.STEM[0], hi: m.range.parts.STEM[1], ly: m.lastByLevel?.STEM, right: vs(stN, m.range.parts.STEM[0], m.range.parts.STEM[1]) })
      + segLegend + marks(anyLy)
    : (m.target ? hbar('Teams so far', m.v, scaleOf(m.target, m.v, m.last), { parts: (gpN || stN) ? split : null, hi: m.target, ly: m.last, right: `${num(m.v)} / ${num(m.target)} (${pct(m.v, m.target)}%)` })
      + (m.promised ? hbar('With promised', m.v + m.promised, scaleOf(m.target, m.v + m.promised, m.last), { parts: [{ v: m.v, c: C.v }, { v: m.promised, c: C.v2 }], hi: m.target, right: `${num(m.v + m.promised)} / ${num(m.target)} (${pct(m.v + m.promised, m.target)}%)` }) : '')
      + segLegend + `<p class="lg"><span><em class="hi"></em>Target</span>${m.last != null ? '<span><em class="ly"></em>Last year\'s final count</span>' : ''}${m.promised ? `<span><i style="background:${C.v2}"></i>Promised, not registered yet</span>` : ''}</p>` : '<p class="lg">No target configured.</p>');

  const tgtLow = m.range ? m.range.low : m.target;
  if (sd && m.range) {
    const dd = num(sd.day);
    const row = (label, v, lo, hi, ly, color) => {
      const w = x => Math.max(1.5, Math.min(100, x / Math.max(1, lo) * 100));
      return `<div class="tgr"><div class="tgh"><b>${esc(label)}</b><span>Target ${num(lo)}–${num(hi)} · ${v < lo ? `${num(lo - v)} to go` : 'reached'}</span></div>
        <div class="row"><span class="k">This year (1–${dd})</span><div class="trk"><i style="width:${w(v)}%;background:${color}"></i></div><span class="n">${num(v)} <small>${pct(v, lo)}%</small></span></div>
        <div class="row"><span class="k">Last year (1–${dd})</span><div class="trk tg2"><i style="width:${w(ly)}%"></i></div><span class="n">${num(ly)} <small>${pct(ly, lo)}%</small></span></div></div>`;
    };
    const P = m.range.parts;
    const take = m.v >= m.range.low
      ? `Reached the minimum target (${num(m.v)} teams) in the first ${dd} days — ${dly >= 0 ? `+${num(dly)}` : num(dly)} vs last year's first ${dd} days.`
      : `${num(m.v)} teams in the first ${dd} days (${pct(m.v, m.range.low)}% of minimum target); last year had ${num(sd.at.all)} ${sd.at.all === 1 ? 'team' : 'teams'} in its first ${dd} days.`;
    out.push(chart('How close are we to the target?',
      `A full bar = each row's minimum target. Coloured bar = this year's first ${dd} days; grey bar = last year's first ${dd} days on the same scale.`,
      row('All teams', m.v, m.range.low, m.range.high, sd.at.all, C.all) + row(LEVEL_NAMES.GP, gpN, P.GP[0], P.GP[1], sd.at.GP, C.gp) + row(LEVEL_NAMES.STEM, stN, P.STEM[0], P.STEM[1], sd.at.STEM, C.stem),
      take, NOTES.target(m)));
  } else if (m.target) {
    const row = (label, v, t, color) => `<div class="tgr"><div class="tgh"><b>${esc(label)}</b><span>Target ${num(t)} · ${v < t ? `${num(t - v)} to go` : v > t ? `${num(v - t)} above` : 'reached'}</span></div>
        <div class="row"><span class="k">This year</span><div class="trk"><i style="width:${Math.max(v ? 1.5 : 0, Math.min(100, v / t * 100))}%;background:${color}"></i></div><span class="n">${num(v)} <small>${pct(v, t)}%</small></span></div></div>`;
    const up = TK.filter(x => x.target && x.n >= x.target), near = TK.filter(x => x.target && x.n < x.target).sort((a, b) => b.n / b.target - a.n / a.target)[0];
    out.push(chart('How close are we to the target?', `A full bar = the target. % = ${m.unit} so far ÷ the target.${m.weeksLeft != null ? ` ${num(m.weeksLeft)} weeks left.` : ''}`,
      row(`All ${m.unit}`, m.v, m.target, C.all) + TK.filter(x => x.target).map(x => row(x.label, x.n, x.target, x.color)).join(''),
      m.v >= m.target ? `The target is reached with ${num(m.v)} ${m.unit}.` : !m.v ? `${num(m.target)} ${m.unit} is the target of this year.` : `${num(m.v)} ${m.unit} so far, ${pct(m.v, m.target)}% of the target: ${num(m.target - m.v)} to go.${up.length ? ` ${up.map(x => x.label).join(' and ')} reached ${up.length > 1 ? 'their' : 'the'} target.` : near ? ` ${near.label} ${leads(near.label) === 'lead' ? 'are' : 'is'} the closest (${pct(near.n, near.target)}%).` : ''}`, NOTES.target(m)));
  } else if (!F) {
    const take = tgtLow
      ? (m.v >= tgtLow ? `Reached the target with ${num(m.v)} ${m.unit}.` : `${num(m.v)} ${m.unit} so far (${pct(m.v, tgtLow)}% of target) — ${num(tgtLow - m.v)} more needed.`)
      : 'Add a target in Settings to track progress.';
    out.push(chart('How close are we to the target?',
      `% = teams so far ÷ ${m.range ? 'the minimum target' : 'the target'}. All bars share one scale${m.weeksLeft != null ? ` · ${num(m.weeksLeft)} weeks left` : ''}.`,
      targetBars, take, NOTES.target(m)));
  }

  const long = bucketDays(p, days).unit !== 'day', months = long ? monthsOf(days) : [], cur = long ? (months.some(x => x.key === month && x.n) ? month : firstMonth(p, months)) : '', shownDays = long ? months.find(x => x.key === cur).days : days;
  const tw = m.unit, per = 'day';
  const sumD = a => a.reduce((s, d) => s + d[1], 0);
  const last7 = m.fullDays ? m.weekNew : sumD(days.slice(-7)), prev7 = m.fullDays ? m.prev : days.length >= 14 ? sumD(days.slice(-14, -7)) : null, L7 = m.fullDays ? 'Last 7 full days' : 'Last 7 days';
  const openTxt = days[0] ? new Date(days[0][0] + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'opening';
  const firstWeek = days.length <= 7;
  const dailyQ = ended ? `When did the ${F.who} register?` : firstWeek
    ? `How many ${tw} joined in the first ${num(days.length)} day${days.length === 1 ? '' : 's'}?`
    : `How many ${tw} ${p.kind === 'robotics' ? 'join' : 'register'} each ${per}?`;
  const best = days.reduce((b, d) => (d[1] > b[1] ? d : b), ['', 0]), dTxt = k => new Date(k + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const dailyTake = ended ? (best[1] ? `The busiest day was ${dTxt(best[0])} with ${num(best[1])} ${F.who}.` : '')
    : firstWeek
    ? `${num(last7)} ${tw} joined in the first ${num(days.length)} day${days.length === 1 ? '' : 's'} since ${openTxt}.`
    : p.kind === 'robotics' && !m.v ? 'No team has paid yet. The bars fill in as teams pay.'
    : prev7 != null
      ? `${L7} added ${num(last7)} ${tw}, after ${num(prev7)} in the 7 days before.`
      : `Last 7 days added ${num(last7)} ${tw} since ${openTxt}.`;
  const HD = highDays(p, data, days, m, getSettings(p.id).highDay);
  if (!F || days.some(d => d[1])) out.push(chart(dailyQ,
    ended ? `${cap(F.who)} registered each ${per} from ${openTxt} to ${dTxt(days[days.length - 1][0])}, and the running total.` : `Each ${per}'s new ${tw} and running total since ${openTxt}. ${firstWeek ? `Days 1–${num(days.length)}: ${num(last7)} ${tw}.` : `${m.fullDays ? L7 : 'Last 7 days (today included)'}: ${num(last7)}${prev7 != null ? ` vs ${num(prev7)} prior 7 days` : ''}.`}`,
    (long ? `<div class="ig-mons">${months.map(x => `<button type="button" data-mon="${x.key}" class="${x.key === cur ? 'on' : ''}"${x.n ? '' : ' disabled'}>${new Date(x.key + '-01T00:00').toLocaleDateString('en-GB', { month: 'short' })} <b>${num(x.n)}</b></button>`).join('')}</div>` : '')
      + trendSvg(shownDays, tw, (hd => hd.fromSettings ? hd : null)(HD), ended || (long && cur !== months[months.length - 1].key), 'day', long ? days : null),
    dailyTake, ended ? null : NOTES.speed(m)));

  if (!m.range && m.v) {
    const topD = [...days].filter(d => d[1] > (m.v > 20 ? 1 : 0)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1)).slice(0, 6), mx = topD[0]?.[1] || 1, full = k => new Date(k + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    if (topD.length > 2 && mx > 1) out.push(chart(`Which days brought the most ${tw}?`, `The ${topD.length} days with the most ${tw}. Tap a day to see its ${tw}.`,
      topD.map(([k, v]) => { return `<div class="row ig-day" data-drill="day" data-v="${k}" role="button" tabindex="0"><span class="k">${esc(full(k))}</span><div class="trk"><i style="width:${v / mx * 100}%;background:${C.v}"></i></div><span class="n">${num(v)}</span></div>`; }).join(''),
      `${full(topD[0][0])} was the best day: ${num(mx)} ${tw}, ${pct(mx, m.v)}% of all.`));
  }

  // Last year's final numbers, for a project that has them by track.
  if (F && p.lastYear?.byTrack && m.v) { const L = p.lastYear, R = [[`All ${m.unit}`, m.v, L.total, C.v2], ...TK.filter(x => L.byTrack[x.key] != null).map(x => [x.label, x.n, L.byTrack[x.key], x.color])], S1 = w => Math.max(...w);
    out.push(chart('This year so far vs last year', 'Registered teams this year until today, next to the final number of last year. The lighter bar is last year.',
      R.map(([l, a, b, c]) => { const top = S1([a, b, 1]), row = (k, v, o) => `<div class="row"><span class="k">${k}</span><div class="trk"><i style="width:${v / top * 100}%;background:${c};opacity:${o}"></i></div><span class="n">${num(v)}</span></div>`;
        return `<div class="tgr"><div class="tgh"><b>${esc(l)}</b><span>${a >= b ? '+' : '−'}${num(Math.abs(a - b))}</span></div>${row('This year', a, 1)}${row('Last year', b, .45)}</div>`; }).join(''),
      m.v >= L.total ? `${num(m.v)} ${m.unit} so far, ${num(m.v - L.total)} more than all of last year.` : `${num(m.v)} ${m.unit} so far, ${pct(m.v, L.total)}% of last year’s final number.`)); }

  const halves = [];
  if (!(m.byLevel && (m.byLevel.GP || m.byLevel.STEM)) && Object.keys(data.byTrack || {}).length) {
    const tr = Object.entries(data.byTrack).sort((a, b) => b[1] - a[1]);
    const take = tr[1] && tr[1][1] === tr[0][1]
      ? `${tr[0][0]} and ${tr[1][0]} lead equally with ${num(tr[0][1])} ${m.unit} each.`
      : `${tr[0][0]} ${leads(tr[0][0])} with ${num(tr[0][1])} ${m.unit} (${pct(tr[0][1], m.v)}%).`;
    if (F?.group === 'stage') { const st_ = Object.entries(withAllTracks(p, data.byTrack)), mv = tracksOf(p)[0], late = TL.filter(mv.of).length;
      halves.push(chart('What stage are the startups at?', 'Startups in each stage, the most first. Violet = MVP or later, green = idea or prototype.', columns(st_.sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ l: k, v, c: mv.of({ track: k }) ? TRACK_COLORS.gp : TRACK_COLORS.stm }))) + legend([['MVP or later', TRACK_COLORS.gp], ['Idea or prototype', TRACK_COLORS.stm]]), late ? `${num(late)} of ${num(m.v)} ${m.unit} (${pct(late, m.v)}%) are at MVP stage or later.` : take));
    } else halves.push(chart(F ? 'Which track has the most teams?' : 'Which category has the most teams?', `Share of ${m.unit} in each track.`, donutChart(TK.length ? TK.map(x => ({ l: x.label, v: x.n, c: x.color })) : classParts(tr)), take));
  }
  if (m.girlsPct != null) {
    const bp = m.boysPct ?? (100 - m.girlsPct);
    halves.push(chart('How many girls and boys joined?',
      `${num(m.girls)} girls and ${m.boys != null ? num(m.boys) : '—'} boys, out of ${num(m.gendered ?? m.people)} members with gender filled.`,
      donutChart([{ l: 'Girls', v: m.girls || 0, c: C.girl }, { l: 'Boys', v: m.boys || 0, c: C.boy }]),
      `${m.girlsPct}% girls (${num(m.girls)}) and ${bp}% boys (${num(m.boys ?? 0)}) across ${num(m.gendered ?? m.people)} members.`, ended ? null : NOTES.girls(m)));
  } else if (p.kind === 'robotics' && data.pending != null) {
    const paidPct = pct(m.v, m.v + data.pending);
    halves.push(chart('How many teams have paid?', 'Paid teams (teams with an order number) and teams still waiting to pay.',
      donutChart([{ l: 'Paid teams', v: m.v, c: C.stem }, { l: 'Waiting to pay', v: data.pending, c: C.v2 }]),
      data.pending ? (m.v ? `${num(m.v)} of ${num(m.v + data.pending)} registered teams have paid (${paidPct}%).` : `None of the ${num(data.pending)} registered teams has paid yet.`) : `100% of ${num(m.v)} registered teams have paid.`));
  }
  if (!m.range) { rounds.push(...halves.filter(x => !x.includes('ig-cols'))); out.push(...halves.filter(x => x.includes('ig-cols'))); }
  else if (halves.length === 2) out.push(`<div class="grid2">${halves[0]}${halves[1]}</div>`); else out.push(...halves);

  if (p.levels && p.governorates === 'management') {
    const teamsList = data.lists?.teams || [];
    const gpCard = orgInfographicCard(orgRanking(teamsList, 'GP'), 'GP', 'universities', C.gp);
    const stemCard = orgInfographicCard(orgRanking(teamsList, 'STEM'), 'STEM', 'schools', C.stem);
    out.push(`<div class="grid2">${gpCard}${stemCard}</div>`);
  }

  const row4 = [];
  if (F && cty.length) {
    const T2 = TK.filter(x => x.n), R = placeRows(p, TL, T2), top = Math.max(1, ...R.map(x => x[1].n)), tie = ctyR.filter(x => x[1] === ctyR[0][1]), ppl = data.peopleByPlace;
    row4.push(chart(`Where do ${F.who} come from?`, `${cap(F.who)} by ${F.place[0]} · ${num(ctyR.length)} ${F.place[1]}${T2.length ? ', split by track' : ''}.`,
      R.map(([k, o]) => hbar(k, o.n, top, { parts: T2.length ? T2.map((x, i) => ({ v: o.k[i], c: x.color })) : null, right: `${num(o.n)} <small>${T2.length ? T2.map((x, i) => (o.k[i] ? `${esc(x.short)} ${num(o.k[i])}` : '')).filter(Boolean).join(' · ') : ppl ? `${num(ppl[k] || 0)} people` : ''}</small>` })).join('') + (T2.length ? legend(T2.map(x => [x.label, x.color])) : ''),
      !tie.length ? '' : tie.length > 1 ? `${tie.map(x => x[0]).join(' and ')} lead with ${num(tie[0][1])} ${F.who} each, across ${num(ctyR.length)} ${F.place[1]}.` : `${tie[0][0]} leads with ${pct(tie[0][1], m.v)}% of ${F.who} across ${num(ctyR.length)} ${F.place[1]}.`));
    const duo = [];
    if (data.submitted != null) duo.push(chart('How many teams finished and submitted a project?', 'NASA’s site says for every team if it submitted its project.', `<div class="fil-vis">${ringSvg(pct(data.submitted, m.v), C.stem, 96)}<div class="fil-bars">${hbar('Registered', m.v, m.v, { color: C.v })}${hbar('Submitted', data.submitted, m.v, { color: C.stem })}</div></div>`, `${num(data.submitted)} of ${num(m.v)} teams (${pct(data.submitted, m.v)}%) submitted a project; ${num(m.v - data.submitted)} did not.`));
    if (data.ages) duo.push(chart('Are the team members under 18 or older?', 'Teams by the age of their members. No parent’s email = 18 or older.', donutChart(mix([['All 18 or older', data.ages.over], ['All under 18', data.ages.under], ['Both ages together', data.ages.mixed]]).sort((a, b) => b.v - a.v)), data.adults != null ? `${num(data.adults)} of ${num(data.people)} people are 18 or older.` : ''));
    rounds.push(...duo);
    if (data.noTeam != null && data.people > data.noTeam) { const inTeam = data.people - data.noTeam, z = Object.entries(teamSizes(TL)), b3 = TL.filter(t => t.people >= 3).length;
      rounds.push(chart('How many people are in a team, and how many on their own?', 'On their own = no team name in the sheet.', donutChart([{ l: 'In a team', v: inTeam, c: C.v }, { l: 'On their own', v: data.noTeam, c: TRACK_COLORS.blu }]), `${num(inTeam)} of ${num(data.people)} people are in a team. A team has ${(inTeam / m.v).toFixed(1)} people on average.`), chart('How many people are in each team?', 'How many teams have 1 person, 2 people, 3 people and so on.', columns(z.sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ l: k, v, c: C.v }))), `${num(b3)} of ${num(m.v)} teams (${pct(b3, m.v)}%) have 3 people or more.`)); }
    if (p.id === 'iot-ae') { const c = tracksOf(p).filter(x => x.one !== 'startup').map(x => orgInfographicCard(placeOrgRanking(TL, x.key), x.key, x.one === 'university' ? 'universities' : 'schools', x.color, true)); row4.unshift(`<div class="grid2">${c.join('')}</div>`); }
  } else if (m.govs.length) {
    const g = m.govs.slice(0, 8), max = g[0][1];
    const lv = {};
    for (const t of data.lists?.teams || []) if (t.paid !== false && (t.level === 'GP' || t.level === 'STEM') && t.governorate) (lv[t.governorate] ||= { GP: 0, STEM: 0 })[t.level]++;
    const split = Object.keys(lv).length > 0;
    const bars = split
      ? g.map(([k, v]) => { const o = lv[k] || { GP: 0, STEM: 0 }, w = x => Math.min(100, x / Math.max(1, max) * 100);
          return `<div class="row"><span class="k">${esc(k)}</span><div class="trk"><i style="width:${w(o.GP + o.STEM)}%;background:${C.stem}"></i><i style="width:${w(o.GP)}%;background:${C.gp}"></i></div><span class="n">${num(v)} <small>GP ${num(o.GP)} · STEM ${num(o.STEM)}</small></span></div>`; }).join('')
        + `<p class="lg"><span><i style="background:${C.gp}"></i>GP (university)</span><span><i style="background:${C.stem}"></i>STEM (school)</span></p>`
      : g.map(([k, v]) => hbar(k, v, max)).join('');
    const unclear = m.v - m.govs.reduce((t, x) => t + x[1], 0);
    const take = g[1] && g[1][1] === g[0][1]
      ? `${g[0][0]} and ${g[1][0]} lead equally with ${pct(g[0][1], m.v)}% each across ${num(m.govs.length)} governorates.`
      : `${g[0][0]} leads with ${pct(g[0][1], m.v)}% of teams across ${num(m.govs.length)} governorates.`;
    row4.push(chart('Where do teams come from?',
      `Top governorates · ${num(m.govs.length)} governorate${m.govs.length === 1 ? '' : 's'} so far${split ? ' — total, GP and STEM' : ''}${unclear > 0 ? ` · ${num(unclear)} teams with unclear governorate are in Needs review` : ''}.`,
      bars, take, NOTES.govs(m)));
  } else if (Object.keys(data.byEmirate || {}).length) {
    const em = Object.entries(data.byEmirate).sort((a, b) => b[1] - a[1]);
    const max = em[0]?.[1] || 1;
    row4.push(chart('Where do teams come from?', 'Teams by emirate.', em.map(([k, v]) => hbar(k, v, max)).join(''),
      `${em[0][0]} leads with ${num(em[0][1])} teams (${pct(em[0][1], m.v)}%).`));
  }
  if (m.approved != null) {
    const ba = beforeAfter(data), max = Math.max(1, ba.before.teams), passP = pct(m.approved, ba.before.teams);
    const filVisual = `<div class="fil-vis">${ringSvg(passP, C.stem, 78)}<div class="fil-bars">
      ${hbar('Registered', ba.before.teams, max, { color: m.range ? C.all2 : C.v, right: num(ba.before.teams) })}
      ${hbar('Approved', m.approved, max, { color: C.stem, right: `${num(m.approved)} (${passP}%)` })}
    </div></div>`;
    const leftN = Math.max(0, ba.before.teams - m.approved);
    const take = leftN ? `${num(m.approved)} of ${num(ba.before.teams)} registered ${m.unit} (${passP}%) passed filtration; ${num(leftN)} ${ended ? 'did not pass' : (leftN === 1 ? 'did not pass or is still under review' : 'did not pass or are still under review')}.` : `All ${num(m.approved)} registered ${m.unit} passed filtration.`;
    (m.range ? row4 : rounds).push(chart(`How many ${m.unit} passed filtration?`, `Registered ${m.unit} compared with ${m.unit} approved after filtration.`, filVisual, take, ended ? null : NOTES.filtration(m)));
  }
  out.push(...row4);
  if (rounds.length) { const g = []; while (rounds.length > 1) g.push(`<div class="grid2">${rounds.shift()}${rounds.shift()}</div>`); if (rounds.length) g.push(rounds.shift()); out.splice(roundsAt, 0, ...g); }

  out.push(`<div class="ft"><span>Prepared by ${esc(who || 'MARSAD')}</span><span>MARSAD · GIE Management Analytics · ${esc(when)}</span></div>`);
  return `<div class="ig">${out.join('')}</div>`;
}

export const IG_CSS = IG_SCREEN_CSS + '.ig .ig-day{cursor:pointer}.ig .ig-day:hover rect+rect{opacity:.8}.ig .ig-day:focus{outline:none}';
export const infographicDoc = (p, data, who, month) => `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:10mm}body{margin:0;background:#fff}${IG_PDF_CSS}.ig-tap{display:none}</style></head><body>${infographic(p, data, who, month).replaceAll('var(--ig-all2)', '#cbd5e1').replaceAll('var(--ig-all)', '#475569').replaceAll('var(--ig-hi)', '#64748B')}</body></html>`;
