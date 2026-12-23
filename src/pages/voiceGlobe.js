// The voice button is a small turning globe of dots — the same globe as the intro, in miniature.
// Land dots glow, sea dots stay faint. It turns slowly while idle and turns green and faster while
// MARSAD is listening. Static (one frame) when the device asks for less motion.
import { tintOf } from '../lib/tint.js';
import { LAND } from '../intro/land.js';
import { reduceMotion, isLite } from '../lib/device.js';

const N = 380, GA = Math.PI * (3 - Math.sqrt(5)), TILT = 0.3;

function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

let DOTS = null;
function dots() {
  if (DOTS) return DOTS;
  DOTS = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = GA * i;
    const la = Math.asin(y) * 180 / Math.PI, lo = ((Math.atan2(Math.sin(th) * r, Math.cos(th) * r) * 180 / Math.PI) + 540) % 360 - 180;
    DOTS.push({ la: la * Math.PI / 180, lo: lo * Math.PI / 180, land: LAND.some(p => inPoly(lo, la, p)) });
  }
  return DOTS;
}

export function mountGlobe(btn) {
  const cv = btn.querySelector('canvas');
  if (!cv) return () => {};
  const ctx = cv.getContext('2d'), D = dots();
  let raf = 0, rot = -0.5, last = 0, alive = true; // starts over Africa and the Middle East
  const size = () => {
    const dpr = Math.min(2, devicePixelRatio || 1), s = cv.clientWidth || 52;
    if (cv.width !== Math.round(s * dpr)) { cv.width = cv.height = Math.round(s * dpr); }
    return cv.width;
  };
  const draw = () => {
    const W = size(), R = W * 0.43, c = W / 2, live = btn.classList.contains('live');
    ctx.clearRect(0, 0, W, W);
    const g = ctx.createRadialGradient(c - R * 0.35, c - R * 0.4, R * 0.1, c, c, R * 1.05);
    g.addColorStop(0, live ? 'rgba(47,194,139,.22)' : 'rgba(142,116,255,.26)');
    g.addColorStop(1, 'rgba(5,6,26,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, R * 1.05, 0, Math.PI * 2); ctx.fill();
    const ct = Math.cos(TILT), st = Math.sin(TILT);
    for (const d of D) {
      const x0 = Math.cos(d.la) * Math.sin(d.lo + rot), y0 = Math.sin(d.la), z0 = Math.cos(d.la) * Math.cos(d.lo + rot);
      const y = y0 * ct - z0 * st, z = y0 * st + z0 * ct;
      if (z < -0.05) continue;
      const light = 0.35 + 0.65 * Math.max(0, z);
      const a = d.land ? Math.min(1, light * 1.1) : light * 0.2;
      ctx.fillStyle = tintOf(d.land ? (live ? '120,232,186' : '200,188,255') : '142,116,255', a);
      const rr = (d.land ? 1.45 : 0.8) * (W / 52) * (0.6 + 0.4 * z);
      ctx.beginPath(); ctx.arc(c + x0 * R, c - y * R, rr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = live ? 'rgba(47,194,139,.55)' : 'rgba(184,168,255,.35)';
    ctx.lineWidth = Math.max(1, W / 70);
    ctx.beginPath(); ctx.arc(c, c, R + ctx.lineWidth, 0, Math.PI * 2); ctx.stroke();
  };
  const still = () => reduceMotion() || (typeof isLite === 'function' && isLite());
  const tick = t => {
    if (!alive) return;
    const dt = last ? Math.min(64, t - last) : 16; last = t;
    if (!document.hidden) { rot += dt * (btn.classList.contains('live') ? 0.0011 : 0.00035); draw(); }
    raf = requestAnimationFrame(tick);
  };
  draw();
  if (!still()) raf = requestAnimationFrame(tick);
  return () => { alive = false; cancelAnimationFrame(raf); };
}
