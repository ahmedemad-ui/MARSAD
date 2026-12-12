// This year against last year, as running totals on the same days since registration opened.
// One chart, one scale. Day 1 = the opening day of each season. Last year is read from its own tab, before filtering.
// Colours work on the dark app and on the white PDF: text uses the page colour (currentColor).
const num = n => (n ?? 0).toLocaleString('en');
const NOW = '#8E74FF', LAST = '#94a3b8';
// On a phone the chart is drawn on a narrower canvas with larger text, so its words stay readable when it shrinks to the screen.
export const narrowScreen = () => typeof matchMedia === 'function' && matchMedia('(max-width:700px)').matches;

export function lyLines(sd, { word = 'teams' } = {}) {
  if (!sd) return '';
  const thisCum = []; let c = 0;
  sd.days.forEach(d => thisCum.push(c += d[1]));
  const N = Math.min(sd.seasonDays, Math.max(30, sd.day + 14)); // the first weeks, so both lines can be read
  const last = sd.cum.all.slice(0, N);
  const max = Math.max(1, ...last, ...thisCum);
  const nar = narrowScreen(), f = nar ? 1.25 : 1;
  const W = nar ? 500 : 680, H = 210, L = 40, R = nar ? 84 : 70, T = 18, B = 34, cw = W - L - R, ch = H - T - B;
  const x = d => L + (N === 1 ? 0 : (d - 1) / (N - 1) * cw), y = v => T + ch - v / max * ch;
  const pts = arr => arr.map((v, i) => `${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const ticks = [1, 7, 14, 21, 30, 45, 60, 90, 120].filter(t => t <= N).concat(N % 30 && N > 30 ? [N] : []).filter((t, i, a) => a.indexOf(t) === i);
  const lyAtDay = sd.at.all, lyEnd = last[last.length - 1] || 0, nowV = thisCum[thisCum.length - 1] || 0;
  const label = (cx, cy, txt, color, anchor = 'start') => `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" font-size="${11.5 * f}" font-weight="700" text-anchor="${anchor}" style="fill:${color}">${txt}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible;color:inherit" role="img" aria-label="Running total this year and last year by day since opening">
    <line x1="${L}" y1="${T + ch}" x2="${L + cw}" y2="${T + ch}" stroke="currentColor" stroke-opacity=".25"/>
    <line x1="${L}" y1="${y(max)}" x2="${L + cw}" y2="${y(max)}" stroke="currentColor" stroke-opacity=".12" stroke-dasharray="3 4"/>
    <text x="${L - 6}" y="${(y(max) + 4).toFixed(1)}" font-size="${10.5 * f}" text-anchor="end" fill="currentColor" fill-opacity=".6">${num(max)}</text>
    <text x="${L - 6}" y="${T + ch + 4}" font-size="${10.5 * f}" text-anchor="end" fill="currentColor" fill-opacity=".6">0</text>
    ${ticks.map(t => `<text x="${x(t).toFixed(1)}" y="${H - 12}" font-size="${10.5 * f}" text-anchor="middle" fill="currentColor" fill-opacity=".6">Day ${t}</text>`).join('')}
    <line x1="${x(sd.day).toFixed(1)}" y1="${T}" x2="${x(sd.day).toFixed(1)}" y2="${T + ch}" stroke="currentColor" stroke-opacity=".3" stroke-dasharray="2 3"/>
    ${nar ? '' : `<text x="${(x(sd.day) - 6).toFixed(1)}" y="${T - 5}" font-size="${10.5 * f}" text-anchor="end" fill="currentColor" fill-opacity=".75">Today = day ${num(sd.day)} of registration</text>`}
    <polyline points="${pts(last)}" fill="none" stroke="${LAST}" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/>
    <polyline points="${pts(thisCum)}" fill="none" stroke="${NOW}" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="${x(sd.day).toFixed(1)}" cy="${y(lyAtDay).toFixed(1)}" r="4" fill="${LAST}"/>
    <circle cx="${x(sd.day).toFixed(1)}" cy="${y(nowV).toFixed(1)}" r="4.5" fill="${NOW}"/>
    ${label(x(sd.day) + 8, y(nowV) - 6, `${num(nowV)} ${word} this year`, NOW)}
    ${label(x(sd.day) + 8, Math.min(y(lyAtDay) + 16, T + ch - 4), `${num(lyAtDay)} ${word} last year`, LAST)}
    ${N > sd.day + 3 ? `<circle cx="${x(N).toFixed(1)}" cy="${y(lyEnd).toFixed(1)}" r="3.5" fill="${LAST}"/>${label(x(N) + 6, y(lyEnd) + 4, `${num(lyEnd)} ${word}`, LAST)}` : ''}
  </svg>
  <p class="lg lyl"><span><i style="background:${NOW}"></i>This year: ${num(nowV)} ${word} in total in the first ${num(sd.day)} days</span><span><i style="background:${LAST}"></i>Last year: ${num(lyAtDay)} ${word} in total in the first ${num(sd.day)} days, ${num(lyEnd)} ${word} in the first ${num(N)} days</span>${nar ? `<span>Dotted line = today, day ${num(sd.day)} of registration</span>` : ''}</p>`;
}

/** One plain sentence under the chart: what the two lines say. */
export function lyLinesText(sd, v) {
  if (!sd) return '';
  const d = v - sd.at.all, open = sd.days[0] ? new Date(sd.days[0][0] + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  return `Day 1 is the day registration opened (this year ${open}; last year ${sd.openedText}, its first registration). Our first ${num(sd.day)} days of registration brought ${num(v)} teams in total; last year's first ${num(sd.day)} days brought ${num(sd.at.all)} teams, so ${d >= 0 ? `${num(d)} teams more this year` : `${num(-d)} teams fewer this year`}. Test rows and repeated teams are removed in both years.`;
}
