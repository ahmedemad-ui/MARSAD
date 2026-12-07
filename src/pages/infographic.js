// Infographic tab: professional Data Analysis & PMP visual dashboard mirroring the Overview cards.
// Vector SVG gauges, donuts, area/line trend charts, and benchmark bars — crisp on screen and in PDF export.
import { metrics, NOTES, daysSinceOpen, beforeAfter, pct, LEVEL_NAMES } from '../lib/insight.js';
import { esc, num } from './ui.js';

const C = {
  ink: '#111827', soft: '#6b7280', line: '#e5e7eb', bg: '#f8fafc',
  v: '#5B3FD9', v2: '#a78bfa', gp: '#5B3FD9', stem: '#10b981',
  girl: '#ec4899', boy: '#3b82f6', warn: '#f59e0b', ok: '#10b981', bad: '#ef4444'
};

export const IG_CSS = `
.ig{font-family:Arial,Helvetica,sans-serif;color:${C.ink};background:#fff;font-size:12px;line-height:1.45}
.ig *{box-sizing:border-box}
.ig .hd{display:flex;justify-content:space-between;align-items:center;background:linear-gradient(135deg,#0f172a,#1e1b4b);color:#fff;border-radius:12px;padding:18px 22px;margin-bottom:14px}
.ig .hd .mk{font-size:10px;letter-spacing:4px;opacity:.7;display:block}
.ig .hd h2{margin:3px 0 0;font-size:22px;font-weight:700;letter-spacing:.2px}
.ig .hd .dt{text-align:right;font-size:11px;opacity:.85}
.ig .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px}
.ig .kpi{background:${C.bg};border:1px solid ${C.line};border-radius:10px;padding:10px 12px;display:flex;align-items:center;gap:10px}
.ig .kpi b{display:block;font-size:21px;font-weight:700;line-height:1.1}
.ig .kpi span{display:block;color:${C.soft};font-size:10px;text-transform:uppercase;letter-spacing:.7px;margin-top:2px}
.ig .grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
.ig .ch{border:1px solid ${C.line};border-radius:12px;padding:14px 16px;margin:0 0 12px;page-break-inside:avoid;background:#fff}
.ig .grid2 .ch{margin:0}
.ig .ch h3{margin:0 0 2px;font-size:14px;font-weight:700}
.ig .ch .q{color:${C.soft};margin:0 0 10px;font-size:11px}
.ig .gauges{display:flex;justify-content:space-around;flex-wrap:wrap;gap:12px;padding:4px 0}
.ig .gauge{text-align:center;min-width:110px}
.ig .gauge b{display:block;font-size:12px;margin-top:4px}
.ig .gauge small{color:${C.soft};font-size:10.5px}
.ig .row{display:grid;grid-template-columns:130px 1fr 78px;gap:8px;align-items:center;margin:6px 0}
.ig .row .k{font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ig .row .n{text-align:right;font-weight:700;font-size:11px;white-space:nowrap}
.ig .trk{position:relative;height:14px;background:#eef2f7;border-radius:99px}
.ig .trk i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:${C.v}}
.ig .trk em{position:absolute;top:-3px;bottom:-3px;width:2px;background:${C.ink}}
.ig .trk em.lo{background:${C.warn}}.ig .trk em.hi{background:${C.ink}}.ig .trk em.ly{background:#94a3b8}
.ig .lg{font-size:10px;color:${C.soft};margin:6px 0 0;display:flex;flex-wrap:wrap;gap:12px}
.ig .lg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:4px;vertical-align:middle}
.ig .donut-wrap{display:flex;align-items:center;gap:16px}
.ig .donut-leg{flex:1;display:grid;gap:6px;font-size:11px}
.ig .donut-leg div{display:flex;justify-content:space-between;align-items:center;border-bottom:1px dashed ${C.line};padding-bottom:3px}
.ig .donut-leg i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}
.ig .note{margin-top:10px;border-top:1px dashed ${C.line};padding-top:6px;font-size:10.5px;display:grid;gap:3px}
.ig .note div{display:grid;grid-template-columns:110px 1fr;gap:8px}
.ig .note b{color:${C.soft};font-weight:600}
.ig .ft{color:${C.soft};font-size:9.5px;border-top:1px solid ${C.line};padding-top:8px;margin-top:6px;display:flex;justify-content:space-between}
@media(max-width:700px){.ig .kpis,.ig .grid2{grid-template-columns:1fr}.ig .row{grid-template-columns:100px 1fr 64px}}
`;

const note = x => x ? `<div class="note"><div><b>Missing</b><span>${esc(x.miss)}</span></div><div><b>Meaning</b><span>${esc(x.means)}</span></div><div><b>Action</b><span>${esc(x.todo)}</span></div></div>` : '';
const chart = (title, q, body, nt) => `<section class="ch"><h3>${esc(title)}</h3><p class="q">${esc(q)}</p>${body}${note(nt)}</section>`;

// Radial progress gauge SVG (0–100%+)
function radialGauge(value, max, label, sub, color = C.v) {
  const p = max ? Math.min(100, Math.round(value / max * 100)) : 0;
  const realPct = max ? Math.round(value / max * 100) : 0;
  const r = 34, circ = 2 * Math.PI * r, dash = (p / 100) * circ;
  return `<div class="gauge">
    <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label="${esc(label)}: ${realPct}%">
      <circle cx="44" cy="44" r="${r}" fill="none" stroke="#e5e7eb" stroke-width="8"/>
      <circle cx="44" cy="44" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round"
        stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 44 44)"/>
      <text x="44" y="48" text-anchor="middle" font-size="15" font-weight="700" fill="${C.ink}">${realPct}%</text>
    </svg>
    <b>${esc(label)}</b>
    <small>${esc(sub)}</small>
  </div>`;
}

// Multi-segment donut SVG
function donutChart(parts) {
  const tot = parts.reduce((s, x) => s + x.v, 0) || 1;
  const r = 36, circ = 2 * Math.PI * r;
  let offset = 0;
  const segs = parts.filter(x => x.v > 0).map(x => {
    const len = (x.v / tot) * circ;
    const s = `<circle cx="48" cy="48" r="${r}" fill="none" stroke="${x.c}" stroke-width="14" stroke-dasharray="${len.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 48 48)"/>`;
    offset += len;
    return s;
  }).join('');
  return `<div class="donut-wrap">
    <svg width="96" height="96" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="${r}" fill="none" stroke="#f1f5f9" stroke-width="14"/>
      ${segs}
      <text x="48" y="52" text-anchor="middle" font-size="13" font-weight="700" fill="${C.ink}">${num(tot)}</text>
    </svg>
    <div class="donut-leg">${parts.map(x => `<div><span><i style="background:${x.c}"></i>${esc(x.l)}</span><b>${num(x.v)} (${pct(x.v, tot)}%)</b></div>`).join('')}</div>
  </div>`;
}

// Horizontal benchmark bar
function hbar(label, v, max, { color = C.v, lo, hi, ly, right } = {}) {
  const w = x => Math.min(100, x / Math.max(1, max) * 100);
  return `<div class="row"><span class="k">${esc(label)}</span><div class="trk"><i style="width:${w(v)}%;background:${color}"></i>${lo != null ? `<em class="lo" style="left:${w(lo)}%"></em>` : ''}${hi != null ? `<em class="hi" style="left:${w(hi)}%"></em>` : ''}${ly != null ? `<em class="ly" style="left:${w(ly)}%"></em>` : ''}</div><span class="n">${right ?? num(v)}</span></div>`;
}

// Trend chart from opening date: daily bars + cumulative curve
function trendSvg(days) {
  const W = 680, H = 155, padL = 28, padR = 14, padT = 16, padB = 24;
  const cw = W - padL - padR, ch = H - padT - padB;
  const n = Math.max(1, days.length);
  const maxDay = Math.max(1, ...days.map(d => d[1]));
  let cum = 0;
  const cums = days.map(d => (cum += d[1]));
  const maxCum = Math.max(1, cum);
  const xAt = i => padL + (n === 1 ? cw / 2 : (i / (n - 1)) * cw);
  const bw = Math.max(3, Math.min(18, cw / n - 2));

  const bars = days.map(([, v], i) => {
    const h = (v / maxDay) * (ch * 0.72);
    const x = xAt(i) - bw / 2, y = padT + ch - h;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1.5, h).toFixed(1)}" rx="2" fill="${i === n - 1 ? C.v : '#c4b5fd'}"/>`;
  }).join('');

  const pts = cums.map((c, i) => `${xAt(i).toFixed(1)},${(padT + ch - (c / maxCum) * ch).toFixed(1)}`).join(' ');
  const area = `${xAt(0).toFixed(1)},${(padT + ch).toFixed(1)} ${pts} ${xAt(n - 1).toFixed(1)},${(padT + ch).toFixed(1)}`;
  const firstLbl = new Date(days[0][0] + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const midLbl = days[Math.floor(n / 2)] ? new Date(days[Math.floor(n / 2)][0] + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible">
    <defs><linearGradient id="ig-ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${C.v}" stop-opacity=".22"/><stop offset="100%" stop-color="${C.v}" stop-opacity="0"/></linearGradient></defs>
    <line x1="${padL}" y1="${padT + ch}" x2="${W - padR}" y2="${padT + ch}" stroke="${C.line}"/>
    <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="${C.line}" stroke-dasharray="3 3"/>
    <polygon points="${area}" fill="url(#ig-ar)"/>
    ${bars}
    <polyline points="${pts}" fill="none" stroke="${C.v}" stroke-width="2.5" stroke-linejoin="round"/>
    <text x="${padL - 4}" y="${padT + 4}" text-anchor="end" font-size="9" fill="${C.soft}">${num(maxCum)}</text>
    <text x="${padL - 4}" y="${padT + ch}" text-anchor="end" font-size="9" fill="${C.soft}">0</text>
    <text x="${padL}" y="${H - 6}" font-size="9.5" fill="${C.soft}">${esc(firstLbl)}</text>
    ${midLbl ? `<text x="${W / 2}" y="${H - 6}" text-anchor="middle" font-size="9.5" fill="${C.soft}">${esc(midLbl)}</text>` : ''}
    <text x="${W - padR}" y="${H - 6}" text-anchor="end" font-size="9.5" font-weight="700" fill="${C.ink}">Today (${num(cum)} total)</text>
  </svg>
  <p class="lg"><span><i style="background:${C.v}"></i>Cumulative curve</span><span><i style="background:#c4b5fd"></i>Daily registrations (peak ${num(maxDay)}/day)</span></p>`;
}

export function infographic(p, data, who = '') {
  const m = metrics(p, data), out = [];
  const when = new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const days = daysSinceOpen(p, data);

  out.push(`<div class="hd"><div><span class="mk">M A R S A D · DATA ANALYSIS</span><h2>${esc(p.name)}</h2></div><div class="dt">${esc(m.phase)}<br>${esc(when)}</div></div>`);

  // Top KPI Strip matching Overview metrics
  out.push(`<div class="kpis">
    <div class="kpi"><div><b>${num(m.v)}</b><span>${esc(m.unit)}</span></div></div>
    <div class="kpi"><div><b>${m.target ? pct(m.v, m.target) + '%' : '—'}</b><span>Target progress${m.promised ? ` · ${m.coveragePct}% w/ pipeline` : ''}</span></div></div>
    <div class="kpi"><div><b>${num(m.todayNew)}</b><span>Registered today (${m.perDay}/day avg)</span></div></div>
    <div class="kpi"><div><b>${m.girlsPct != null ? m.girlsPct + '%' : (m.people ? num(m.people) : '—')}</b><span>${m.girlsPct != null ? `Girls (${num(m.people)} members)` : 'Members'}</span></div></div>
  </div>`);

  // Row 1: Radial Target Gauges + Pipeline/Benchmark Bars
  const gauges = [];
  if (m.range) {
    const P = m.range.parts, gp = m.byLevel?.GP || 0, st = m.byLevel?.STEM || 0;
    gauges.push(radialGauge(m.v, m.range.low, 'Total vs Low Target', `${num(m.v)} / ${num(m.range.low)}–${num(m.range.high)}`, C.v));
    gauges.push(radialGauge(gp, P.GP[0], LEVEL_NAMES.GP, `${num(gp)} / ${P.GP[0]}–${P.GP[1]}`, C.gp));
    gauges.push(radialGauge(st, P.STEM[0], LEVEL_NAMES.STEM, `${num(st)} / ${P.STEM[0]}–${P.STEM[1]}`, C.stem));
  } else if (m.target) {
    gauges.push(radialGauge(m.v, m.target, 'Actual Target %', `${num(m.v)} of ${num(m.target)}`, C.v));
    if (m.promised) gauges.push(radialGauge(m.v + m.promised, m.target, 'With Promised Pipeline', `${num(m.v + m.promised)} of ${num(m.target)}`, C.ok));
  }
  if (m.girlsPct != null) gauges.push(radialGauge(m.girls || 0, m.people || 1, 'Female Share', `${num(m.girls)} of ${num(m.people)}`, C.girl));

  const targetBars = m.range
    ? hbar('Total', m.v, Math.max(m.range.high, m.v, m.last || 0) * 1.05, { lo: m.range.low, hi: m.range.high, ly: m.last, right: `${num(m.v)} / ${num(m.range.low)}–${num(m.range.high)}` })
      + hbar(LEVEL_NAMES.GP, m.byLevel?.GP || 0, Math.max(m.range.parts.GP[1], m.byLevel?.GP || 0) * 1.05, { color: C.gp, lo: m.range.parts.GP[0], hi: m.range.parts.GP[1], ly: m.lastByLevel?.GP })
      + hbar(LEVEL_NAMES.STEM, m.byLevel?.STEM || 0, Math.max(m.range.parts.STEM[1], m.byLevel?.STEM || 0) * 1.05, { color: C.stem, lo: m.range.parts.STEM[0], hi: m.range.parts.STEM[1], ly: m.lastByLevel?.STEM })
    : (m.target ? hbar('Actual', m.v, Math.max(m.target, m.v, m.last || 0) * 1.05, { hi: m.target, ly: m.last, right: `${num(m.v)} / ${num(m.target)}` })
      + (m.promised ? hbar('Actual + Promised', m.v + m.promised, Math.max(m.target, m.v + m.promised, m.last || 0) * 1.05, { color: C.ok, hi: m.target, right: num(m.v + m.promised) }) : '') : '<p class="q">No target configured.</p>');

  out.push(chart('Target Achievement & PMP Variance', `Orange = low target · Black = target/stretch · Grey = last year${m.weeksLeft != null ? ` · ${num(m.weeksLeft)} weeks remaining` : ''}.`,
    `<div class="gauges">${gauges.join('')}</div><div style="margin-top:10px">${targetBars}</div>`,
    NOTES.target(m)));

  // Row 2: Cumulative & Daily Registration Curve (since opening date)
  out.push(chart('Registration Velocity (Since Opening)', `Daily registrations & cumulative S-curve from ${days[0]?.[0] || 'launch'} to today. Last 7 days: ${num(m.weekNew)}${m.prev != null ? ` (prior 7 days: ${num(m.prev)})` : ''}.`,
    trendSvg(days), NOTES.speed(m)));

  // Row 3: Track/Level Donut + Gender/Payment Donut
  const halves = [];
  const palette = [C.v, C.stem, C.warn, C.boy, C.girl, '#06b6d4'];
  if (m.byLevel && (m.byLevel.GP || m.byLevel.STEM)) {
    halves.push(chart('Segment Distribution (STEM vs GP)', 'Share of registered teams by track.',
      donutChart([{ l: 'GP (University)', v: m.byLevel.GP || 0, c: C.gp }, { l: 'STEM (School)', v: m.byLevel.STEM || 0, c: C.stem }]), NOTES.levels(m)));
  } else if (Object.keys(data.byTrack || {}).length) {
    const tr = Object.entries(data.byTrack).sort((a, b) => b[1] - a[1]);
    halves.push(chart('Class / Track Breakdown', 'Share across competition classes.',
      donutChart(tr.map(([l, v], i) => ({ l, v, c: palette[i % palette.length] }))), null));
  }
  if (m.girlsPct != null) {
    halves.push(chart('Gender Participation', `${num(m.girls)} girls out of ${num(m.people)} members.`,
      donutChart([{ l: 'Girls', v: m.girls || 0, c: C.girl }, { l: 'Boys', v: Math.max(0, (m.people || 0) - (m.girls || 0)), c: C.boy }]), NOTES.girls(m)));
  } else if (p.kind === 'robotics' && data.pending != null) {
    halves.push(chart('Conversion Funnel (Paid vs Pending)', 'Teams with numeric Order ID vs awaiting payment.',
      donutChart([{ l: 'Paid teams', v: m.v, c: C.ok }, { l: 'Pending payment', v: data.pending, c: C.warn }]), null));
  }
  if (halves.length === 2) out.push(`<div class="grid2">${halves[0]}${halves[1]}</div>`); else out.push(...halves);

  // Row 4: Governorates / Emirates + Filtration Funnel
  const row4 = [];
  if (m.govs.length) {
    const g = m.govs.slice(0, 8), max = g[0][1];
    row4.push(chart('Geographic Distribution (Top Governorates)', `${num(m.govs.length)} governorate(s) represented.`, g.map(([k, v]) => hbar(k, v, max)).join(''), NOTES.govs(m)));
  } else if (Object.keys(data.byEmirate || {}).length) {
    const em = Object.entries(data.byEmirate).sort((a, b) => b[1] - a[1]);
    const max = em[0]?.[1] || 1;
    row4.push(chart('Emirates Breakdown', 'Teams by emirate.', em.map(([k, v]) => hbar(k, v, max)).join(''), null));
  }
  if (m.approved != null) {
    const ba = beforeAfter(data), max = Math.max(1, ba.before.teams);
    row4.push(chart('Filtration Funnel', 'Registered vs approved teams passing quality rules.',
      hbar('Registered', ba.before.teams, max, { color: C.v2 }) + hbar('Approved', m.approved, max, { color: C.ok, right: `${num(m.approved)} (${pct(m.approved, ba.before.teams)}%)` }),
      NOTES.filtration(m)));
  }
  if (row4.length === 2) out.push(`<div class="grid2">${row4[0]}${row4[1]}</div>`); else out.push(...row4);

  out.push(`<div class="ft"><span>Prepared by ${esc(who || 'MARSAD')}</span><span>MARSAD · GIE Management Analytics · ${esc(when)}</span></div>`);
  return `<div class="ig">${out.join('')}</div>`;
}

/** The infographic as a printable page (for PDF export). */
export const infographicDoc = (p, data, who) => `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:10mm}body{margin:0;background:#fff}${IG_CSS}</style></head><body>${infographic(p, data, who)}</body></html>`;
