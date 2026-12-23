// Infographic tab: visual-first Data Analysis dashboard inside the app,
// plus crisp white A4 printable styling when exported to PDF via infographicDoc().
import { bucketDays, endedSeason, withAllTracks, placesOf, realPlaces, cap, metrics, NOTES, daysSinceOpen, beforeAfter, pct, leads, split100, LEVEL_NAMES } from '../lib/insight.js';
import { esc, num } from './ui.js';
import { narrowScreen } from './lyChart.js';
import { highDays } from '../lib/highDays.js';
import { getSettings } from '../lib/store.js';
import { orgRanking, orgTakeaway } from '../lib/orgs.js';

const C = {
  ink: '#111827', soft: '#6b7280', line: '#e5e7eb', bg: '#f8fafc',
  v: '#7C63FF', v2: '#B8A8FF', gp: '#7C63FF', stem: '#2FC28B',
  girl: '#ec4899', boy: '#3b82f6', warn: '#F2B544', bad: '#F06A6A', hi: 'var(--ig-hi)',
  all: 'var(--ig-all)', all2: 'var(--ig-all2)'
};
const CLASS_COLORS = ['#7C63FF', '#f47230', '#00b894', '#d28e05'];
// One colour per track, the same as in Egypt AI & IoT: universities violet, schools green, startups orange. Stages keep one colour: they are steps, not groups.
const trackColor = k => (/school/i.test(k) ? C.stem : /startup/i.test(k) ? '#F28C4B' : C.v);
const AGE_COLORS = [C.stem, C.v, '#F28C4B'];

const BASE_IG = `
.ig{font-family:Manrope,Arial,Helvetica,sans-serif;font-size:13px;line-height:1.45}
.ig *{box-sizing:border-box}
.ig .hd{display:flex;justify-content:space-between;align-items:center;gap:12px;border-radius:18px;padding:16px 20px;margin-bottom:16px}
.ig .hd-l{display:flex;align-items:center;gap:10px}
.ig .hd .mk{font-size:10px;letter-spacing:4px;opacity:.7;display:block}
.ig .hd h2{margin:3px 0 0;font-size:22px;font-weight:700;letter-spacing:.2px}
.ig .hd .dt{text-align:right;font-size:11px;opacity:.85}
.ig .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}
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
@media(max-width:760px){.ig .kpis,.ig .kpis.k3,.ig .grid2{grid-template-columns:1fr}.ig .row{grid-template-columns:112px 1fr auto}.ig .tgr .row{grid-template-columns:96px 1fr auto}.ig .fil-vis{flex-direction:column;align-items:stretch}}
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
function trendSvg(days, word = 'teams', hi = null, closed = false, per = 'day') {
  const total = days.reduce((a, d) => a + d[1], 0);
  if (!total) return `<p class="lg">No ${word} yet since opening. The bars appear with the first one.</p>`;
  const nar = narrowScreen(), f = nar ? 1.3 : 1;
  const W = nar ? 500 : 680, H = nar ? 180 : 170, padL = 16, padR = 16, padT = 12, padB = nar ? 48 : 40;
  const cw = W - padL - padR, ch = H - padT - padB;
  const n = Math.max(1, days.length);
  const maxDay = Math.max(1, ...days.map(d => d[1]));
  const top = Math.max(maxDay, hi ? hi.need : 0);
  let cum = 0;
  const cums = days.map(d => (cum += d[1]));
  const maxCum = Math.max(1, cum);
  const slot = cw / n, xAt = i => padL + slot * (i + 0.5);
  const bw = Math.max(4, Math.min(40, slot * 0.62));
  const every = nar ? (n <= 8 ? 1 : Math.ceil(n / 6)) : n <= 14 ? 1 : Math.ceil(n / 10);
  const label = d => new Date(d + 'T00:00').toLocaleDateString('en-GB', per === 'month' ? { month: 'short' } : { day: 'numeric', month: 'short' });

  const bars = days.map(([d, v, z], i) => {
    const h = (v / top) * ch;
    const x = xAt(i) - bw / 2, y = padT + ch - h, last = i === n - 1;
    const num_ = n <= (nar ? 14 : 31) || v === maxDay || last ? `<text class="ig-num" x="${xAt(i).toFixed(1)}" y="${(padT + ch + 14 * f).toFixed(1)}" text-anchor="middle" font-size="${11.5 * f}" font-weight="700">${num(v)}</text>` : '';
    const date = i % every === 0 || last ? `<text class="ig-mut" x="${xAt(i).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="${9.5 * f}"${last ? ' font-weight="700"' : ''}>${last && !closed && per === 'day' ? 'Today' : esc(label(d))}</text>` : '';
    return `<g class="ig-day" data-drill="day" data-v="${per === 'day' ? d : d + '|' + z}" role="button" aria-label="${esc(label(d))}: ${num(v)} ${word}"><rect x="${(xAt(i) - slot / 2).toFixed(1)}" y="${padT}" width="${slot.toFixed(1)}" height="${(ch + 2).toFixed(1)}" fill="transparent"/><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(v ? 2 : 0, h).toFixed(1)}" rx="3" style="fill:${last && !closed ? C.v2 : C.v}"/></g>${num_}${date}`;
  }).join('');

  const H2 = 88, t2 = 18, c2 = H2 - t2 - 10;
  const yC = c => t2 + c2 - (c / maxCum) * c2;
  const pts = cums.map((c, i) => `${xAt(i).toFixed(1)},${yC(c).toFixed(1)}`).join(' ');
  const end = n - 1, endTxt = `<text class="ig-num" x="${Math.min(xAt(end), W - padR - 30).toFixed(1)}" y="${(yC(cums[end] || 0) - 8).toFixed(1)}" text-anchor="middle" font-size="${10.5 * f}" font-weight="700">${num(cum)} total</text>`;

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible" role="img" aria-label="New teams per day">
    <line class="ig-grid" x1="${padL}" y1="${padT + ch}" x2="${W - padR}" y2="${padT + ch}"/>
    ${bars}
    ${hi ? (yL => `<line x1="${padL}" y1="${yL}" x2="${W - padR - 18}" y2="${yL}" style="stroke:${C.hi}" stroke-width="1.5" stroke-dasharray="5 4" pointer-events="none"/><text x="${W - padR}" y="${(+yL + 3.5).toFixed(1)}" text-anchor="end" font-size="${10.5 * f}" font-weight="700" style="fill:${C.hi}">${num(hi.need)}</text>`)((padT + ch - (hi.need / top) * ch).toFixed(1)) : ''}
  </svg>
  <p class="lg"><span><i style="background:${C.v}"></i>${{ day: 'Daily', week: 'Weekly', month: 'Monthly' }[per]} ${word}</span>${closed ? '' : `<span><i style="background:${C.v2}"></i>${per === 'day' ? 'Today' : `This ${per}`}</span>`}${hi ? `<span><i style="height:0;border-top:2px dashed ${C.hi};vertical-align:3px"></i>Above the dashed line = a high day: ${num(hi.need)} or more ${word} that day</span>` : ''}<span>Best ${per}: ${num(maxDay)} ${word}${(b => b ? ` (${esc(label(b[0]))})` : '')(days.find(d => d[1] === maxDay))}</span></p>
  <svg viewBox="0 0 ${W} ${H2}" width="100%" style="display:block;overflow:visible;margin-top:8px" role="img" aria-label="Running total of teams">
    <line class="ig-grid" x1="${padL}" y1="${t2 + c2}" x2="${W - padR}" y2="${t2 + c2}"/>
    <polyline points="${pts}" fill="none" style="stroke:${C.all}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="${xAt(end).toFixed(1)}" cy="${yC(cums[end] || 0).toFixed(1)}" r="4" style="fill:${C.all}"/>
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

function orgInfographicCard(rank, level, kind, color) {
  const q = level === 'GP' ? 'Which universities register the most?' : 'Which schools register the most?';
  const exp = `Top 10 ${kind} by registered teams. Name variants are merged into one ${level === 'GP' ? 'university' : 'school'}; the governorate is where the institution itself is located.`;
  if (!rank.top10.length) {
    return chart(q, exp, `<p class="lg">${rank.review.n ? `${num(rank.review.n)} teams need review.` : `No ${kind} yet.`}</p>`, '');
  }
  const max = Math.max(1, rank.top10[0].n);
  const bars = rank.top10.map(r => `<div class="row org drill" tabindex="0" role="button" data-drill="org" data-v="${esc(level + '|' + r.name)}">
    <span class="k">${esc(r.name)}${r.gov ? ` <small>· ${esc(r.gov)}</small>` : ''}</span>
    <div class="trk"><i style="width:${Math.min(100, r.n / max * 100).toFixed(1)}%;background:${color}"></i></div>
    <span class="n">${num(r.n)}</span>
  </div>`).join('');
  const more = rank.restCount || rank.review.n
    ? `<button type="button" class="ig-more ig-tap drill" data-drill="orgall" data-v="${level}">${rank.restCount ? `+ ${num(rank.restCount)} more ${kind} · ${num(rank.restTeams)} teams` : ''}${rank.restCount && rank.review.n ? ' · ' : ''}${rank.review.n ? `${num(rank.review.n)} ${rank.review.n === 1 ? 'needs' : 'need'} review` : ''} →</button>`
    : '';
  return chart(q, exp, bars + more, orgTakeaway(rank, kind));
}

export function infographic(p, data, who = '') {
  const m = { ...metrics(p, data), last: null, lastByLevel: null }, out = [];
  const when = new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const days = daysSinceOpen(p, data);
  const sd = m.sd, dly = sd ? m.v - sd.at.all : 0;

  const countDesc = `${m.unit[0].toUpperCase() + m.unit.slice(1)} = unique ${m.unit} registered, with test rows and repeated ${p.flex?.who || 'teams'} removed. ${m.target ? `% of target = ${m.unit} ÷ ${m.range ? 'the minimum target' : 'the target'} (${num(m.target)} teams). ` : ''}${endedSeason(p) ? 'The season is over, so the numbers do not change.' : m.fullDays ? 'Last 7 full days = the 7 days before today.' : sd ? `Days 1–${num(sd.day)} = every day since registration opened, today included. Last year is compared over its own first ${num(sd.day)} days of registration.` : 'Last 7 days = today and the 6 days before it.'}`;

  out.push(`<div class="hd"><div class="hd-l"><div><span class="mk">M A R S A D · VISUAL ANALYTICS</span><h2>${esc(p.name)}</h2></div>${infoBtn(countDesc)}</div><div class="dt">${esc(m.phase)}<br>${esc(when)}</div></div>`);

  const gpN = m.byLevel?.GP || 0, stN = m.byLevel?.STEM || 0, restN = Math.max(0, m.v - gpN - stN), suN = m.byLevel?.Startups || 0;
  const kpi1Visual = (gpN || stN)
    ? `<div class="mbar">${gpN ? `<i style="width:${pct(gpN, Math.max(1, m.v))}%;background:${C.gp}"></i>` : ''}${stN ? `<i style="width:${pct(stN, Math.max(1, m.v))}%;background:${C.stem}"></i>` : ''}${restN ? `<i style="width:${pct(restN, Math.max(1, m.v))}%;background:${C.all2}"></i>` : ''}</div>
       <div class="mleg"><span>GP ${num(gpN)}</span><span>STEM ${num(stN)}</span>${suN ? `<span>Startups ${num(suN)}</span>` : ''}</div>`
    : `<small class="ks">${p.kind === 'robotics' ? 'registered and paid' : `${esc(m.unit)} registered`}</small>`;

  const tgtPct = m.target ? pct(m.v, m.target) : 0;
  const kpi2Body = m.target
    ? `<div class="kpi-ring">${ringSvg(tgtPct, C.v, 54)}<div><b class="kv">${num(m.v)} <small style="font-size:13px;font-weight:500">/ ${num(m.target)}</small></b><small class="ks">${m.v < m.target ? `${num(m.target - m.v)} to go` : 'Target reached'}</small></div></div>`
    : `<b class="kv">—</b><small class="ks">No target set</small>`;

  const cmpMax = sd ? Math.max(1, m.v, sd.at.all) : Math.max(1, m.weekNew || 0, m.prev || 0);
  const ended = endedSeason(p), F = p.flex, cty = F ? placesOf(data.byCountry) : [], ctyR = F ? realPlaces(data.byCountry) : [];
  const kpi3Body = F && ended
    ? `<div class="kpi-top"><span class="kpi-lbl">${esc(cap(F.place[1]))}</span></div><b class="kv">${num(ctyR.length)}</b><small class="ks">${esc(ctyR.slice(0, ctyR.length > 4 ? 3 : 4).map(x => x[0]).join(' · ') + (ctyR.length > 4 ? ` + ${num(ctyR.length - 3)} more` : ''))}</small>`
    : sd
    ? `<div class="kpi-top"><span class="kpi-lbl">Days 1–${num(sd.day)}: this year vs last year</span><b style="font-size:16px;color:${dly >= 0 ? C.stem : C.warn}">${dly >= 0 ? '+' : '−'}${num(Math.abs(dly))}</b></div>
       <div class="cmp-bars">
         <div class="cmp-r"><span>This year</span><div class="cmp-t"><i style="width:${(m.v / cmpMax * 100).toFixed(1)}%;background:${C.v}"></i></div><b>${num(m.v)}</b></div>
         <div class="cmp-r"><span>Last year</span><div class="cmp-t"><i style="width:${(sd.at.all / cmpMax * 100).toFixed(1)}%;background:#7c84a8"></i></div><b>${num(sd.at.all)}</b></div>
       </div>`
    : `<div class="kpi-top"><span class="kpi-lbl">${m.fullDays ? 'Last 7 full days' : 'Last 7 days'}</span><b class="kv">${num(m.weekNew)}</b></div>
       <div class="cmp-bars">
         <div class="cmp-r"><span>Last 7 days</span><div class="cmp-t"><i style="width:${((m.weekNew || 0) / cmpMax * 100).toFixed(1)}%;background:${C.v}"></i></div><b>${num(m.weekNew || 0)}</b></div>
         ${m.daysOpen == null || m.daysOpen >= 14 ? `<div class="cmp-r"><span>7 days before</span><div class="cmp-t"><i style="width:${((m.prev || 0) / cmpMax * 100).toFixed(1)}%;background:#7c84a8"></i></div><b>${num(m.prev || 0)}</b></div>` : `<small class="ks">Opened ${num(m.daysOpen)} day${m.daysOpen === 1 ? '' : 's'} ago</small>`}
       </div>`;

  const kpi4Body = m.girlsPct != null
    ? `<div class="kpi-top"><span class="kpi-lbl">Girls &amp; boys</span><b style="font-size:14px">${m.girlsPct}% · ${m.boysPct ?? 100 - m.girlsPct}%</b></div>
       <div class="mbar"><i style="width:${m.girlsPct}%;background:${C.girl}"></i><i style="width:${m.boysPct ?? 100 - m.girlsPct}%;background:${C.boy}"></i></div>
       <div class="mleg"><span>Girls ${num(m.girls)}</span><span>Boys ${num(m.boys ?? 0)}</span></div>`
    : `<span class="kpi-lbl">Members</span><b class="kv">${m.people ? num(m.people) : '—'}</b><small class="ks">${m.people ? 'Total participants' : 'Not added yet'}</small>`;

  out.push(`<div class="kpis${sd || (F && !m.target && (data.peopleByPlace || m.approved == null)) ? ' k3' : ''}">
    <div class="kpi"><span class="kpi-lbl">${esc(m.unit)}</span><b class="kv">${num(m.v)}</b>${kpi1Visual}</div>
    ${F && !m.target && (data.peopleByPlace || m.approved == null) ? `` : F && !m.target && m.approved != null ? `<div class="kpi"><span class="kpi-lbl">Passed filtration</span><div class="kpi-ring">${ringSvg(pct(m.approved, m.v), C.stem, 54)}<div><b class="kv">${num(m.approved)} <small style="font-size:13px;font-weight:500">/ ${num(m.v)}</small></b><small class="ks">${pct(m.approved, m.v)}% of registered</small></div></div></div>` : `<div class="kpi"><span class="kpi-lbl">${m.range ? 'Min target' : 'Target'}</span>${kpi2Body}</div>`}
    <div class="kpi">${kpi3Body}</div>
    ${sd ? '' : `<div class="kpi">${kpi4Body}</div>`}
  </div>`);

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
      : `${num(m.v)} teams in the first ${dd} days (${pct(m.v, m.range.low)}% of minimum target); last year had ${num(sd.at.all)} in its first ${dd} days.`;
    out.push(chart('How close are we to the target?',
      `A full bar = each row's minimum target. Coloured bar = this year's first ${dd} days; grey bar = last year's first ${dd} days on the same scale.`,
      row('All teams', m.v, m.range.low, m.range.high, sd.at.all, C.all) + row(LEVEL_NAMES.GP, gpN, P.GP[0], P.GP[1], sd.at.GP, C.gp) + row(LEVEL_NAMES.STEM, stN, P.STEM[0], P.STEM[1], sd.at.STEM, C.stem),
      take, NOTES.target(m)));
  } else if (!F || m.target) {
    const take = tgtLow
      ? (m.v >= tgtLow ? `Reached the target with ${num(m.v)} ${m.unit}.` : `${num(m.v)} ${m.unit} so far (${pct(m.v, tgtLow)}% of target) — ${num(tgtLow - m.v)} more needed.`)
      : 'Add a target in Settings to track progress.';
    out.push(chart('How close are we to the target?',
      `% = teams so far ÷ ${m.range ? 'the minimum target' : 'the target'}. All bars share one scale${m.weeksLeft != null ? ` · ${num(m.weeksLeft)} weeks left` : ''}.`,
      targetBars, take, NOTES.target(m)));
  }

  const tw = m.unit, per = bucketDays(p, days).unit;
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
  if (!F || days.some(d => d[1])) out.push(chart(dailyQ,
    ended ? `${cap(F.who)} registered each ${per} from ${openTxt} to ${dTxt(days[days.length - 1][0])}, and the running total.` : `Each ${per}'s new ${tw} and running total since ${openTxt}. ${firstWeek ? `Days 1–${num(days.length)}: ${num(last7)} ${tw}.` : `${m.fullDays ? L7 : 'Last 7 days (today included)'}: ${num(last7)}${prev7 != null ? ` vs ${num(prev7)} prior 7 days` : ''}.`}`,
    (bk => trendSvg(bk.list, tw, bk.unit !== 'day' ? null : (hd => hd.fromSettings ? hd : null)(highDays(p, data, days, m, getSettings(p.id).highDay)), ended, bk.unit))(bucketDays(p, days)),
    dailyTake, ended ? null : NOTES.speed(m)));

  const halves = [];
  if (!(m.byLevel && (m.byLevel.GP || m.byLevel.STEM)) && Object.keys(data.byTrack || {}).length) {
    const tr = Object.entries(data.byTrack).sort((a, b) => b[1] - a[1]);
    const take = tr[1] && tr[1][1] === tr[0][1]
      ? `${tr[0][0]} and ${tr[1][0]} lead equally with ${num(tr[0][1])} ${m.unit} each.`
      : `${tr[0][0]} ${leads(tr[0][0])} with ${num(tr[0][1])} ${m.unit} (${pct(tr[0][1], m.v)}%).`;
    halves.push(F ? chart(F.group === 'stage' ? 'What stage are they at?' : 'Which track has the most teams?', F.group === 'stage' ? 'From the earliest stage to the latest.' : 'Teams in each track.', Object.entries(withAllTracks(p, data.byTrack)).map(([k, v]) => hbar(k, v, tr[0][1], { color: trackColor(k) })).join(''), take) : chart('Which category has the most teams?', 'Share of teams across competition categories.', donutChart(classParts(tr)), take));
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
      donutChart([{ l: 'Paid teams', v: m.v, c: C.stem }, { l: 'Waiting to pay', v: data.pending, c: C.warn }]),
      data.pending ? (m.v ? `${num(m.v)} of ${num(m.v + data.pending)} registered teams have paid (${paidPct}%).` : `None of the ${num(data.pending)} registered teams has paid yet.`) : `100% of ${num(m.v)} registered teams have paid.`));
  }
  if (halves.length === 2) out.push(`<div class="grid2">${halves[0]}${halves[1]}</div>`); else out.push(...halves);

  if (p.levels && p.governorates === 'management') {
    const teamsList = data.lists?.teams || [];
    const gpCard = orgInfographicCard(orgRanking(teamsList, 'GP'), 'GP', 'universities', C.gp);
    const stemCard = orgInfographicCard(orgRanking(teamsList, 'STEM'), 'STEM', 'schools', C.stem);
    out.push(`<div class="grid2">${gpCard}${stemCard}</div>`);
  }

  const row4 = [];
  if (F && cty.length) {
    const top = Math.max(...cty.map(x => x[1])), tie = ctyR.filter(x => x[1] === ctyR[0][1]);
    row4.push(chart(`Which ${F.place[1]} do they come from?`, `${cap(F.who)} by ${F.place[0]} · ${num(ctyR.length)} ${F.place[1]}.`, cty.map(([k, v]) => hbar(k, v, top)).join(''),
      !tie.length ? '' : tie.length > 1 ? `${tie.map(x => x[0]).join(' and ')} lead with ${num(tie[0][1])} ${F.who} each.` : `${tie[0][0]} leads with ${num(tie[0][1])} ${F.who} (${pct(tie[0][1], m.v)}%).`));
    if (data.ages) { const ag = [['All under 18', data.ages.under], ['All 18 or older', data.ages.over], ['Mixed ages', data.ages.mixed]], mx = Math.max(...ag.map(x => x[1])); row4.push(chart('How old are the teams?', 'Teams by the age of their members. No parent’s email = 18 or older.', ag.map(([k, v], i) => hbar(k, v, mx, { color: AGE_COLORS[i] })).join(''), data.adults != null ? `${num(data.adults)} of ${num(data.people)} people are 18 or older.` : '')); }
    if (data.peopleByPlace) { const pp = placesOf(data.peopleByPlace); row4.push(chart('How many people registered?', `${num(data.people)} people by ${F.place[0]}.`, pp.map(([k, v]) => hbar(k, v, pp[0][1], { color: C.stem })).join(''), `${pp[0][0]} brought the most people: ${num(pp[0][1])}.`)); }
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
      ${hbar('Registered', ba.before.teams, max, { color: C.all2, right: num(ba.before.teams) })}
      ${hbar('Approved', m.approved, max, { color: C.stem, right: `${num(m.approved)} (${passP}%)` })}
    </div></div>`;
    const leftN = Math.max(0, ba.before.teams - m.approved);
    const take = leftN ? `${num(m.approved)} of ${num(ba.before.teams)} registered ${m.unit} (${passP}%) passed filtration; ${num(leftN)} ${ended ? 'did not pass' : 'did not pass or are still under review'}.` : `All ${num(m.approved)} registered ${m.unit} passed filtration.`;
    row4.push(chart(`How many ${m.unit} passed filtration?`, `Registered ${m.unit} compared with ${m.unit} approved after filtration.`, filVisual, take, ended ? null : NOTES.filtration(m)));
  }
  out.push(...row4);

  out.push(`<div class="ft"><span>Prepared by ${esc(who || 'MARSAD')}</span><span>MARSAD · GIE Management Analytics · ${esc(when)}</span></div>`);
  return `<div class="ig">${out.join('')}</div>`;
}

export const IG_CSS = IG_SCREEN_CSS + '.ig .ig-day{cursor:pointer}.ig .ig-day:hover rect+rect{opacity:.8}.ig .ig-day:focus{outline:none}';
export const infographicDoc = (p, data, who) => `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:10mm}body{margin:0;background:#fff}${IG_PDF_CSS}.ig-tap{display:none}</style></head><body>${infographic(p, data, who).replaceAll('var(--ig-all2)', '#cbd5e1').replaceAll('var(--ig-all)', '#475569').replaceAll('var(--ig-hi)', '#64748B')}</body></html>`;
