// Approved intro "Stars → Globe" (3 Dec 2026).
// 0–3.4 s: lines draw between stars until they spell MARSAD.
// 3.4–5.6 s: the word's stars + sky stars fly down onto the continents; the dot globe fades in.
// 5.6 s →: the globe turns slowly around Egypt / MENA; projects rise from where they run.
import { PROJECTS, FINTECH_ARCS } from '../data/projects.js';
import { lastEdition, statusOf } from '../lib/status.js';
import { sceneBudget, reduceMotion } from '../lib/device.js';
import { tint, tintOf } from '../lib/tint.js';
import { LAND } from './land.js';
import { logoImg } from '../lib/logos.js';

const T_MORPH = 2.2;
const STAR = tint('235,230,255'), MENA = tint('225,215,255'), DOT = tint('160,145,240'), SEA = tint('110,95,210', 400), FLY = tint('240,235,255');

// from: {x,y} (0–1) — the star the login dived into. It glides to the first star of the M, then the word draws.
export function startIntro({ canvas, pinsEl, onText, onPick, counts = {}, from = null, projects = PROJECTS, locked = () => false }) {
  const LEAD = from && !reduceMotion() ? 1.1 : 0; // seconds the arriving star needs
  const T_WORD = 3.4 + LEAD, T_GLOBE = T_WORD + T_MORPH;
  const x = canvas.getContext('2d');
  const reduce = reduceMotion();
  const B = sceneBudget();
  let W = 0, H = 0, dpr = Math.min(2, devicePixelRatio || 1), mx = .5, my = .5, t0 = performance.now(), ph = -1, morphT = null, raf = 0, alive = true, QZ = [];

  const size = () => {
    const nw = innerWidth, nh = innerHeight;
    if (nw === W && nh === H && canvas.width === nw * dpr && canvas.height === nh * dpr) return;
    W = nw; H = nh; canvas.width = W * dpr; canvas.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); morphT = null;
  };
  const ro = new ResizeObserver(size); ro.observe(document.body); size();
  const onMove = e => { mx = e.clientX / W; my = e.clientY / H; };
  addEventListener('pointermove', onMove);

  // ---- project chips ----
  const P = projects.map(p => ({ ...p, st: statusOf(p), v: counts[p.id]?.teams || 0, last: lastEdition(p, counts[p.id]) }));
  // Every chip says where it stands: Live · Opens 25 Dec · Last edition (2026) · Closed. “Last edition” keeps its number from being taken for this season's.
  const label = (b, p, lk) => {
    const over = p.st.key === 'closed' || p.st.key === 'done', kind = over ? (!lk && p.last ? 'last' : 'closed') : (lk && p.st.key === 'live') || p.st.key === 'unknown' ? '' : p.st.key;
    b.dataset.st = kind;
    b.querySelector('.ed').textContent = { last: p.last, closed: 'Closed' }[kind] ?? (kind && p.st.label);
    b.querySelector('.lab').textContent = [p.short, p.v ? p.v.toLocaleString('en') : '', p.last || p.st.label].filter(Boolean).join(' · ');
  };
  const pinEls = P.map(p => {
    const b = document.createElement('button');
    b.className = 'pin' + (locked(p) ? ' locked' : ''); b.type = 'button'; b.setAttribute('aria-label', p.name + (locked(p) ? ' (closed)' : ''));
    b.innerHTML = `<span class="chip"><i>${logoImg(p)}</i></span><em class="ed"></em><span class="lab"></span>`;
    label(b, p, locked(p));
    b.onclick = () => onPick?.(p);
    pinsEl.appendChild(b);
    return b;
  });

  // ---- sky ----
  const ST = Array.from({ length: B.stars }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.25 + .3, z: Math.random() * .7 + .3, p: Math.random() * 6.28, big: Math.random() < .018 }));
  function stars(t, par, bright = 1) {
    for (const s of ST) {
      const px = (s.x + (mx - .5) * par * s.z * .04) % 1 * W, py = (s.y + (my - .5) * par * s.z * .04) % 1 * H;
      let a = Math.min(1, (.45 + .55 * Math.abs(Math.sin(t / 1400 + s.p))) * (.35 + s.z * .65) * bright);
      for (const q of QZ) if (px > q[0] && px < q[2] && py > q[1] && py < q[3]) { a *= .18; break; }
      x.fillStyle = STAR(a); x.beginPath(); x.arc(px, py, s.r, 0, 6.28); x.fill();
      if (s.big && a > .3) {
        const L = 4 + s.r * 3 * a;
        x.strokeStyle = STAR(a * .7); x.lineWidth = .8; x.beginPath();
        x.moveTo(px - L, py); x.lineTo(px + L, py); x.moveTo(px, py - L); x.lineTo(px, py + L); x.stroke();
        glow(px, py, L * 1.6, '200,185,255', a * .45);
      }
    }
  }
  function glow(cx, cy, r, col, a) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, tintOf(col, a)); g.addColorStop(1, tintOf(col, 0));
    x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  // ---- globe dots (fibonacci sphere, built in small chunks during the word phase so startup never stalls) ----
  const inPoly = (lo, la, pg) => { let c = false; for (let i = 0, j = pg.length - 1; i < pg.length; j = i++) { const [xi, yi] = pg[i], [xj, yj] = pg[j]; if (((yi > la) != (yj > la)) && (lo < (xj - xi) * (la - yi) / (yj - yi) + xi)) c = !c; } return c; };
  const D = [], N = B.dots, ga = Math.PI * (3 - Math.sqrt(5)), LAND_IDX = [];
  let dotIdx = 0;
  function stepDots(budget = 600) {
    const end = Math.min(N, dotIdx + budget);
    for (; dotIdx < end; dotIdx++) {
      const y = 1 - dotIdx / (N - 1) * 2, r = Math.sqrt(1 - y * y), th = ga * dotIdx;
      const la = Math.asin(y) * 180 / Math.PI, lo = Math.atan2(Math.sin(th) * r, Math.cos(th) * r) * 180 / Math.PI;
      const land = LAND.some(p => inPoly(lo, la, p));
      if (land) LAND_IDX.push(dotIdx);
      D.push({ la, lo, land, mena: land && lo > -18 && lo < 62 && la > 12 && la < 38 });
    }
  }
  function proj(la, lo, g) {
    const p = la * Math.PI / 180, l = (lo - g.lo0) * Math.PI / 180, p0 = g.la0 * Math.PI / 180;
    return { x: g.cx + g.R * Math.cos(p) * Math.sin(l), y: g.cy - g.R * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l)), v: Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l) };
  }
  function gparams(t) {
    const small = W < 640, R = Math.min(W, H) * .36;
    return { R, cx: small ? W / 2 : W * .6, cy: small ? H * .5 : H * .55, lo0: reduce ? 38 : 38 + Math.sin((t - t0) / 9000) * 28, la0: 22 };
  }
  function globeBody(g) {
    glow(g.cx, g.cy, g.R * 1.5, '110,80,255', .22);
    for (const d of D) {
      const q = proj(d.la, d.lo, g); if (q.v < 0) continue; const sh = .35 + .65 * q.v;
      if (d.land) { x.fillStyle = d.mena ? MENA(sh) : DOT(.75 * sh); x.beginPath(); x.arc(q.x, q.y, d.mena ? 1.6 : 1.25, 0, 6.28); x.fill(); }
      else { x.fillStyle = SEA(.16 * sh); x.fillRect(q.x, q.y, 1.1, 1.1); }
    }
    const gg = x.createRadialGradient(g.cx, g.cy, g.R * .92, g.cx, g.cy, g.R * 1.12);
    gg.addColorStop(0, 'rgba(142,116,255,0)'); gg.addColorStop(.5, 'rgba(142,116,255,.35)'); gg.addColorStop(1, 'rgba(142,116,255,0)');
    x.fillStyle = gg; x.beginPath(); x.arc(g.cx, g.cy, g.R * 1.12, 0, 6.28); x.fill();
  }
  function globe(t) {
    stars(t, 1, .9); const g = gparams(t); globeBody(g);
    const a0 = proj(FINTECH_ARCS[0][0], FINTECH_ARCS[0][1], g);
    FINTECH_ARCS.slice(1).forEach((f, k) => {
      const b = proj(f[0], f[1], g); if (a0.v < 0 || b.v < 0) return;
      const mxp = (a0.x + b.x) / 2, myp = (a0.y + b.y) / 2, dx = mxp - g.cx, dy = myp - g.cy, dl = Math.hypot(dx, dy) || 1, lift = g.R * .25;
      x.strokeStyle = 'rgba(27,176,122,.75)'; x.lineWidth = 1.4; x.setLineDash([4, 6]); x.lineDashOffset = -(((t / 1600) + k * .25) % 1) * 40;
      x.beginPath(); x.moveTo(a0.x, a0.y); x.quadraticCurveTo(mxp + dx / dl * lift, myp + dy / dl * lift, b.x, b.y); x.stroke(); x.setLineDash([]);
    });
    const groups = { EG: P.filter(p => p.region === 'EG'), AE: P.filter(p => p.region !== 'EG') };
    const at = [];
    P.forEach((p, i) => {
      const q = proj(p.lat, p.lon, g), el = pinEls[i];
      if (q.v < .05) { el.style.display = 'none'; return; } el.style.display = '';
      const eg = p.region === 'EG', grp = eg ? groups.EG : groups.AE, idx = grp.indexOf(p), cnt = grp.length;
      const ang = (eg ? -2.4 : -.6) + (idx - (cnt - 1) / 2) * .5, len = g.R * (eg ? .74 : .66) + (idx % 2) * 46;
      at.push({ p, i, q, el, px: q.x + Math.cos(ang) * len, py: q.y + Math.sin(ang) * len });
    });
    // No project covers another: two that come too close push each other apart, a little every pass, so nothing jumps.
    const sx = W < 640 ? 84 : 122, sy = W < 640 ? 88 : 122, minY = W < 640 ? 110 : 132;
    for (let k = 0; k < 14; k++) {
      for (let a = 0; a < at.length; a++) for (let b = a + 1; b < at.length; b++) {
        const A = at[a], Z = at[b], dx = (Z.px - A.px) / sx, dy = (Z.py - A.py) / sy, d = Math.hypot(dx, dy) || .01; if (d >= 1) continue;
        const f = (1 - d) / d * .5; A.px -= dx * f * sx; Z.px += dx * f * sx; A.py -= dy * f * sy; Z.py += dy * f * sy;
      }
      at.forEach(o => { if (o.py < minY) o.py = minY; });
    }
    at.forEach(({ p, i, q, el, px, py }) => {
      x.strokeStyle = 'rgba(200,185,255,.45)'; x.lineWidth = 1; x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(px, py); x.stroke();
      const pulse = 1 + Math.sin(t / 500 + i) * .3;
      x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(q.x, q.y, 2.6, 0, 6.28); x.fill();
      x.strokeStyle = 'rgba(200,185,255,.6)'; x.beginPath(); x.arc(q.x, q.y, 6 * pulse, 0, 6.28); x.stroke();
      el.style.transform = `translate(${px}px,${py}px) translate(-50%,-50%)`;
      el.classList.toggle('dim', p.st.key !== 'live');
    });
  }

  // ---- the word MARSAD as a constellation ----
  const LET = { M: [[0, 1], [0, 0], [.5, .55], [1, 0], [1, 1]], A: [[0, 1], [.5, 0], [1, 1], null, [.22, .6], [.78, .6]], R: [[0, 1], [0, 0], [.75, 0], [.95, .22], [.75, .48], [0, .48], null, [.5, .48], [1, 1]], S: [[1, .05], [.2, 0], [0, .25], [.2, .5], [.8, .5], [1, .75], [.8, 1], [0, .95]], D: [[0, 0], [0, 1], [.6, 1], [1, .6], [1, .4], [.6, 0], [0, 0]] };
  function word() {
    const small = W < 640, lw = small ? W * .11 : Math.min(W * .09, 130), lh = lw * 1.25, gap = lw * (small ? .3 : .45), tot = 6 * lw + 5 * gap, ox = (W - tot) / 2, oy = H * (small ? .36 : .34);
    const segs = [], nodes = [];
    'MARSAD'.split('').forEach((c, k) => { let prev = null; LET[c].forEach(p => { if (!p) { prev = null; return; } const q = [ox + k * (lw + gap) + p[0] * lw, oy + p[1] * lh]; nodes.push(q); if (prev) segs.push([prev, q]); prev = q; }); });
    return { segs, nodes, lh, oy, ox, tot };
  }
  function quiet(w) { QZ = [[w.ox - 30, w.oy - 30, w.ox + w.tot + 30, w.oy + w.lh + 30], [0, 0, Math.min(W, 560), W < 640 ? 150 : 110], [0, H - (W < 640 ? 190 : 150), Math.min(W, 620), H]]; }
  function intro(t, el) {
    const w = word(); quiet(w); stars(t, 3, 1.35); glow(W * .3, H * .7, Math.max(W, H) * .5, '90,60,220', .18);
    if (LEAD && el < LEAD) { // the star from the login sky arrives and settles on the first point of the M
      const e = 1 - Math.pow(1 - el / LEAD, 3), [tx, ty] = w.nodes[0], sx = from.x * W, sy = from.y * H;
      const px = sx + (tx - sx) * e, py = sy + (ty - sy) * e;
      glow(px, py, 90 * (1 - e) + 16, '220,210,255', .9 - .3 * e);
      x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, 9 * (1 - e) + 3.2, 0, 6.28); x.fill();
      return;
    }
    el -= LEAD;
    const k = reduce ? 1 : Math.min(1, el / 2.6), n = Math.floor(w.segs.length * k);
    x.save(); x.shadowColor = 'rgba(170,150,255,.9)'; x.shadowBlur = 14; x.strokeStyle = 'rgba(235,228,255,.95)'; x.lineWidth = 2;
    w.segs.slice(0, n).forEach(s => { x.beginPath(); x.moveTo(s[0][0], s[0][1]); x.lineTo(s[1][0], s[1][1]); x.stroke(); }); x.restore();
    w.nodes.forEach((q, i) => { const on = k >= 1 || i / w.nodes.length <= k; if (on) glow(q[0], q[1], 16, '200,185,255', .6); x.fillStyle = on ? '#fff' : 'rgba(255,255,255,.2)'; x.beginPath(); x.arc(q[0], q[1], on ? 3.2 : 1.4, 0, 6.28); x.fill(); });
  }
  function morph(t, p) {
    const e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; QZ = [];
    stars(t, 3, 1.35 * (1 - e * .5)); const w = word(), g = gparams(t);
    if (!morphT) {
      const from = w.nodes.concat(ST.slice(0, B.fly).map(s => [s.x * W, s.y * H]));
      const vis = LAND_IDX.filter(i => proj(D[i].la, D[i].lo, g).v > .15);
      morphT = from.map((f, i) => ({ f, d: D[vis[(i * 97) % vis.length]], big: i < w.nodes.length }));
    }
    x.save(); x.globalAlpha = Math.max(0, 1 - e * 2.2); x.strokeStyle = 'rgba(235,228,255,.95)'; x.lineWidth = 2;
    w.segs.forEach(s => { x.beginPath(); x.moveTo(s[0][0], s[0][1]); x.lineTo(s[1][0], s[1][1]); x.stroke(); }); x.restore();
    x.save(); x.globalAlpha = Math.max(0, (e - .45) / .55); globeBody(g); x.restore();
    morphT.forEach(m => {
      const q = proj(m.d.la, m.d.lo, g), px = m.f[0] + (q.x - m.f[0]) * e, py = m.f[1] + (q.y - m.f[1]) * e;
      x.fillStyle = FLY(m.big ? 1 : .85); x.beginPath(); x.arc(px, py, m.big ? 3.2 - 1.6 * e : 1.6, 0, 6.28); x.fill();
      if (m.big) glow(px, py, 14 * (1 - e) + 4, '200,185,255', .5);
    });
  }

  function frame(t) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    try {
      x.fillStyle = '#05061A'; x.fillRect(0, 0, W, H);
      const el = Math.max(0, (t - t0) / 1000);
      let nph = el < T_WORD ? 0 : el < T_GLOBE ? 1 : 2; if (reduce) nph = 2;
      if (nph !== ph) {
        ph = nph;
        if (ph === 0) { morphT = null; onText?.('Every project is a star.', 'Watch them come together.'); }
        if (ph === 2) onText?.('Where our projects live.', 'Each light is a project, placed where it runs. Tap one to open it.');
      }
      if (ph < 2) pinEls.forEach(e => e.style.display = 'none');
      if (ph === 0) { intro(t, el); if (dotIdx < N) stepDots(600); }
      else {
        if (dotIdx < N) stepDots(N);
        if (ph === 1) morph(t, Math.min(1, (el - T_WORD) / T_MORPH));
        else { QZ = []; globe(t); const a = reduce ? 1 : Math.min(1, (el - T_GLOBE) / .8); pinEls.forEach(e => { if (e.style.display !== 'none') e.style.opacity = a; }); }
      }
    } catch (err) {
      console.error('intro frame error:', err);
    }
  }
  raf = requestAnimationFrame(frame);

  return {
    replay() { t0 = performance.now(); ph = -1; morphT = null; },
    skip() { t0 = performance.now() - (T_GLOBE + 1) * 1000; ph = -1; },
    update({ counts: nc = {}, locked: nlocked = locked } = {}) {
      P.forEach((p, i) => {
        p.v = nc[p.id]?.teams || 0; p.last = lastEdition(p, nc[p.id]);
        const b = pinEls[i];
        b.classList.toggle('locked', !!nlocked(p));
        b.setAttribute('aria-label', p.name + (nlocked(p) ? ' (closed)' : ''));
        label(b, p, nlocked(p));
      });
    },
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('pointermove', onMove); pinsEl.innerHTML = ''; }
  };
}
