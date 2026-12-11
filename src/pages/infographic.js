// Infographic tab: live dark-theme Data Analysis & visual dashboard inside the app,
// plus crisp white A4 printable styling when exported to PDF via infographicDoc().
import { metrics, NOTES, daysSinceOpen, beforeAfter, pct, LEVEL_NAMES } from '../lib/insight.js';
import { esc, num } from './ui.js';

const C = {
  ink: '#111827', soft: '#6b7280', line: '#e5e7eb', bg: '#f8fafc',
  v: '#7C63FF', v2: '#B8A8FF', gp: '#7C63FF', stem: '#2FC28B',
  girl: '#ec4899', boy: '#3b82f6', sky: '#38bdf8', warn: '#F2B544', ok: '#2FC28B', bad: '#F06A6A'
};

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
.ig .trk i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:var(--accent,${C.v})}
.ig .trk em{position:absolute;top:-3px;bottom:-3px;width:2px}
.ig .trk em.lo{background:${C.warn}}.ig .trk em.ly{background:#94a3b8}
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
.ig{color:var(--ink)}
.ig .hd{background:rgba(255,255,255,.04);border:1px solid var(--line)}
.ig .kpi,.ig .ch{background:rgba(255,255,255,.028);border:1px solid var(--line)}
.ig .kpi span,.ig .ch .q,.ig .gauge small,.ig .lg,.ig .note b,.ig .ft{color:var(--mute)}
.ig .trk{background:rgba(255,255,255,.08)}
.ig .trk em.hi{background:#fff}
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
.ig{color:${C.ink};background:#fff;font-size:12px}
.ig .hd{background:linear-gradient(135deg,#0f172a,#1e1b4b);color:#fff}
.ig .kpi{background:${C.bg};border:1px solid ${C.line}}
.ig .ch{background:#fff;border:1px solid ${C.line}}
.ig .kpi span,.ig .ch .q,.ig .gauge small,.ig .lg,.ig .note b,.ig .ft{color:${C.soft}}
.ig .trk{background:#eef2f7}
.ig .trk em.hi{background:${C.ink}}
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

function radialGauge(value, max, label, sub, color = C.v) {
  const p = max ? Math.min(100, Math.round(value / max * 100)) : 0;
  const realPct = max ? Math.round(value / max * 100) : 0;
  const r = 34, circ = 2 * Math.PI * r, dash = (p / 100) * circ;
  return `<div class="gauge">
    <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label="${esc(label)}: ${realPct}%">
      <circle class="ig-ring" cx="44" cy="44" r="${r}" fill="none" stroke-width="8"/>
      <circle cx="44" cy="44" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round"
        stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 44 44)"/>
      <text class="ig-num" x="44" y="49" text-anchor="middle" font-size="15" font-weight="700">${realPct}%</text>
    </svg>
    <b>${esc(label)}</b>
    <small>${esc(sub)}</small>
  </div>`;
}

/** Girls and boys in one ring: girls in pink, boys in sky blue, each with its own share. */
function genderGauge(girls, boys, label, sub) {
  const g = girls || 0, b = boys || 0, tot = g + b;
  const gp = tot ? Math.round(g / tot * 100) : 0, bp = tot ? 100 - gp : 0;
  const r = 34, circ = 2 * Math.PI * r, gap = g && b ? 2 : 0;
  const gLen = Math.max(0, gp / 100 * circ - gap), bLen = Math.max(0, bp / 100 * circ - gap);
  const arc = (len, off, col) => len > 0 ? `<circle cx="44" cy="44" r="${r}" fill="none" stroke="${col}" stroke-width="8"
        stroke-dasharray="${len.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 44 44)"/>` : '';
  return `<div class="gauge">
    <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label="${esc(label)}: girls ${gp}%, boys ${bp}%">
      <circle class="ig-ring" cx="44" cy="44" r="${r}" fill="none" stroke-width="8"/>
      ${arc(gLen, gap / 2, C.girl)}
      ${arc(bLen, gp / 100 * circ + gap / 2, C.sky)}
      <text x="44" y="42" text-anchor="middle" font-size="13" font-weight="700" fill="${C.girl}">${gp}%</text>
      <text x="44" y="57" text-anchor="middle" font-size="13" font-weight="700" fill="${C.sky}">${bp}%</text>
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
    const s = `<circle cx="48" cy="48" r="${r}" fill="none" stroke="${x.c}" stroke-width="14" stroke-dasharray="${len.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 48 48)"/>`;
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

function hbar(label, v, max, { color = C.v, lo, hi, ly, right } = {}) {
  const w = x => Math.min(100, x / Math.max(1, max) * 100);
  return `<div class="row"><span class="k">${esc(label)}</span><div class="trk"><i style="width:${w(v)}%;background:${color}"></i>${lo != null ? `<em class="lo" style="left:${w(lo)}%"></em>` : ''}${hi != null ? `<em class="hi" style="left:${w(hi)}%"></em>` : ''}${ly != null ? `<em class="ly" style="left:${w(ly)}%"></em>` : ''}</div><span class="n">${right ?? num(v)}</span></div>`;
}

// Daily bars WITH their numbers and dates, plus the running total line (its number on each point when there is room).
function trendSvg(days) {
  const W = 680, H = 210, padL = 16, padR = 16, padT = 26, padB = 40;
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
    const h = (v / maxDay) * (ch * 0.6);
    const x = xAt(i) - bw / 2, y = padT + ch - h, last = i === n - 1;
    // The day's number sits under the axis, above its date: it can never collide with the running-total line.
    const num_ = n <= 31 || v === maxDay || last ? `<text class="ig-num" x="${xAt(i).toFixed(1)}" y="${(padT + ch + 14).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700">${num(v)}</text>` : '';
    const date = i % every === 0 || last ? `<text class="ig-mut" x="${xAt(i).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9.5"${last ? ' font-weight="700"' : ''}>${last ? 'Today' : esc(label(d))}</text>` : '';
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(v ? 2 : 0, h).toFixed(1)}" rx="3" fill="${last ? C.v : 'rgba(184,168,255,.55)'}"/>${num_}${date}`;
  }).join('');

  const yC = c => padT + ch - (c / maxCum) * ch;
  const pts = cums.map((c, i) => `${xAt(i).toFixed(1)},${yC(c).toFixed(1)}`).join(' ');
  const area = `${xAt(0).toFixed(1)},${(padT + ch).toFixed(1)} ${pts} ${xAt(n - 1).toFixed(1)},${(padT + ch).toFixed(1)}`;
  const dots = cums.map((c, i) => `<circle cx="${xAt(i).toFixed(1)}" cy="${yC(c).toFixed(1)}" r="3" fill="${C.v2}"/>` +
    (i === n - 1 ? `<text x="${xAt(i).toFixed(1)}" y="${(yC(c) - 9).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="${C.v2}" font-weight="700">${num(c)} total</text>` : '')).join('');

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible" role="img" aria-label="Teams per day and running total">
    <defs><linearGradient id="ig-ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${C.v}" stop-opacity=".22"/><stop offset="100%" stop-color="${C.v}" stop-opacity="0"/></linearGradient></defs>
    <line class="ig-grid" x1="${padL}" y1="${padT + ch}" x2="${W - padR}" y2="${padT + ch}"/>
    <polygon points="${area}" fill="url(#ig-ar)"/>
    ${bars}
    <polyline points="${pts}" fill="none" stroke="${C.v2}" stroke-width="2.2" stroke-linejoin="round"/>
    ${dots}
  </svg>
  <p class="lg"><span><i style="background:rgba(184,168,255,.55)"></i>Bars = teams registered that day (number under each bar)</span><span><i style="background:${C.v2}"></i>Line = running total (${num(cum)} so far)</span><span>Best day: ${num(maxDay)} teams</span></p>`;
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
  if (m.range) {
    const P = m.range.parts, gp = m.byLevel?.GP || 0, st = m.byLevel?.STEM || 0;
    gauges.push(radialGauge(m.v, m.range.low, 'All teams vs target', `${num(m.v)} of ${num(m.range.low)} (target low end)`, C.v));
    gauges.push(radialGauge(gp, P.GP[0], LEVEL_NAMES.GP, `${num(gp)} of ${P.GP[0]} (target ${P.GP[0]}–${P.GP[1]})`, C.gp));
    gauges.push(radialGauge(st, P.STEM[0], LEVEL_NAMES.STEM, `${num(st)} of ${P.STEM[0]} (target ${P.STEM[0]}–${P.STEM[1]})`, C.stem));
  } else if (m.target) {
    gauges.push(radialGauge(m.v, m.target, 'Teams vs target', `${num(m.v)} of ${num(m.target)}`, C.v));
    if (m.promised) gauges.push(radialGauge(m.v + m.promised, m.target, 'With Promised Pipeline', `${num(m.v + m.promised)} of ${num(m.target)}`, C.ok));
  }
  if (m.girlsPct != null) gauges.push(genderGauge(m.girls || 0, m.boys != null ? m.boys : Math.max(0, (m.gendered || m.people || 0) - (m.girls || 0)), 'Girls · Boys', `${num(m.girls)} girls · ${m.boys != null ? num(m.boys) : '—'} boys`));

  const targetBars = m.range
    ? hbar('Total', m.v, Math.max(m.range.high, m.v, m.last || 0) * 1.05, { lo: m.range.low, hi: m.range.high, ly: m.last, right: `${num(m.v)} / ${num(m.range.low)}–${num(m.range.high)}` })
      + hbar(LEVEL_NAMES.GP, m.byLevel?.GP || 0, Math.max(m.range.parts.GP[1], m.byLevel?.GP || 0) * 1.05, { color: C.gp, lo: m.range.parts.GP[0], hi: m.range.parts.GP[1], ly: m.lastByLevel?.GP })
      + hbar(LEVEL_NAMES.STEM, m.byLevel?.STEM || 0, Math.max(m.range.parts.STEM[1], m.byLevel?.STEM || 0) * 1.05, { color: C.stem, lo: m.range.parts.STEM[0], hi: m.range.parts.STEM[1], ly: m.lastByLevel?.STEM })
    : (m.target ? hbar('Actual', m.v, Math.max(m.target, m.v, m.last || 0) * 1.05, { hi: m.target, ly: m.last, right: `${num(m.v)} / ${num(m.target)}` })
      + (m.promised ? hbar('Actual + Promised', m.v + m.promised, Math.max(m.target, m.v + m.promised, m.last || 0) * 1.05, { color: C.ok, hi: m.target, right: num(m.v + m.promised) }) : '') : '<p class="q">No target configured.</p>');

  out.push(chart('Target Achievement & Outlook', `% = teams so far ÷ the low end of the target. Bars: orange line = target low end · white line = target high end · grey line = last year's final count${m.weeksLeft != null ? ` · ${num(m.weeksLeft)} weeks remaining` : ''}.`,
    `<div class="gauges">${gauges.join('')}</div><div style="margin-top:12px">${targetBars}</div>`,
    NOTES.target(m)));

  out.push(chart('Teams per day since opening', `Each day's new teams, and the running total since ${days[0] ? new Date(days[0][0] + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'opening'}. Last 7 days: ${num(m.weekNew)}${m.prev ? ` (the 7 days before: ${num(m.prev)})` : ''}.`,
    trendSvg(days), NOTES.speed(m)));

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
    halves.push(chart('Girls and boys', `${num(m.girls)} girls (${m.girlsPct}%) · ${m.boys != null ? num(m.boys) : '—'} boys (${m.boysPct ?? '—'}%).`,
      donutChart([{ l: 'Girls', v: m.girls || 0, c: C.girl }, { l: 'Boys', v: m.boys || 0, c: C.boy }]), NOTES.girls(m)));
  } else if (p.kind === 'robotics' && data.pending != null) {
    halves.push(chart('Conversion Funnel (Paid vs Pending)', 'Teams with numeric Order ID vs awaiting payment.',
      donutChart([{ l: 'Paid teams', v: m.v, c: C.ok }, { l: 'Pending payment', v: data.pending, c: C.warn }]), null));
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
      hbar('Registered', ba.before.teams, max, { color: C.v2 }) + hbar('Approved', m.approved, max, { color: C.ok, right: `${num(m.approved)} (${pct(m.approved, ba.before.teams)}%)` }),
      NOTES.filtration(m)));
  }
  if (row4.length === 2) out.push(`<div class="grid2">${row4[0]}${row4[1]}</div>`); else out.push(...row4);

  out.push(`<div class="ft"><span>Prepared by ${esc(who || 'MARSAD')}</span><span>MARSAD · GIE Management Analytics · ${esc(when)}</span></div>`);
  return `<div class="ig">${out.join('')}</div>`;
}

export const IG_CSS = IG_SCREEN_CSS;
/** The infographic as a printable light-background page (for PDF export). */
export const infographicDoc = (p, data, who) => `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:10mm}body{margin:0;background:#fff}${IG_PDF_CSS}</style></head><body>${infographic(p, data, who)}</body></html>`;
