// Project logos: the built-in file, unless a new one was uploaded in Settings.
// Uploaded logos are kept on this device, so the intro and the globe show them at once;
// they are refreshed from the backend once per session.
import { getLogos, saveLogo } from './api.js';

const KEY = 'marsad.logos.v1';
let map = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } })();
let synced = false;

export const logoSrc = p => (p && map[p.id]) || `logos/${p?.logo || ''}`;
export const hasCustomLogo = id => !!map[id];

function apply(next) {
  map = next || {};
  try { localStorage.setItem(KEY, JSON.stringify(map)); } catch { /* full or blocked: memory only */ }
  // Every logo on screen carries data-logo="<project id>", so it can change without a reload.
  document.querySelectorAll('img[data-logo]').forEach(img => {
    const id = img.dataset.logo, src = map[id] || img.dataset.orig;
    if (src && img.getAttribute('src') !== src) img.src = src;
  });
  dispatchEvent(new Event('marsad:logos'));
}

export function syncLogos() {
  if (synced) return;
  synced = true;
  getLogos().then(m => { if (m) apply(m); }).catch(() => { synced = false; });
}

export async function uploadLogo(id, png) { apply(await saveLogo(id, png)); }
export async function resetLogo(id) { apply(await saveLogo(id, null)); }

/** <img> for a project logo that follows uploads. */
export const logoImg = (p, alt = '') => `<img data-logo="${p.id}" data-orig="logos/${p.logo}" src="${logoSrc(p)}" alt="${alt}">`;

// ---------- shaping an upload so every logo looks the same ----------
// Steps: check the file → draw it → find its background → remove a white background (or refuse a
// dark / busy one) → trim the empty margin → refuse logos too small, too thin or too light →
// fit it into a 400×400 transparent PNG with the same visual weight as the other logos.
const OUT = 400;
const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

function loadImage(file) {
  return new Promise((ok, bad) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('This file could not be opened as a picture.')); };
    img.src = url;
  });
}

export async function shapeLogo(file) {
  const checks = [], fail = msg => ({ ok: false, checks: [...checks, { ok: false, msg }] });
  const pass = msg => checks.push({ ok: true, msg });
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return fail('Use a PNG, JPG, WebP or SVG file.');
  if (file.size > 5 * 1024 * 1024) return fail('The file is larger than 5 MB.');
  pass('File type and size are fine.');

  const img = await loadImage(file).catch(e => e);
  if (img instanceof Error) return fail(img.message);
  let w = img.naturalWidth || 1024, h = img.naturalHeight || 1024;
  if (file.type === 'image/svg+xml') { const k = 1200 / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
  const k = Math.min(1, 2000 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0, w, h);
  const im = cx.getImageData(0, 0, w, h), d = im.data;

  // Background from the border pixels.
  const border = [];
  for (let x = 0; x < w; x += Math.max(1, w >> 7)) border.push((0 * w + x) * 4, ((h - 1) * w + x) * 4);
  for (let y = 0; y < h; y += Math.max(1, h >> 7)) border.push((y * w) * 4, (y * w + w - 1) * 4);
  const clear = border.filter(i => d[i + 3] < 24).length / border.length;
  if (clear < 0.3) { // mostly opaque edges: the picture has its own background
    const solid = border.filter(i => d[i + 3] >= 24);
    const avg = [0, 1, 2].map(c => solid.reduce((s, i) => s + d[i + c], 0) / solid.length);
    const spread = solid.reduce((s, i) => s + Math.abs(d[i] - avg[0]) + Math.abs(d[i + 1] - avg[1]) + Math.abs(d[i + 2] - avg[2]), 0) / solid.length;
    if (spread > 40) return fail('This looks like a photo or a screenshot, not a logo file. Upload the logo file itself.');
    if (lum(...avg) < 0.82) return fail('The logo sits on a dark or coloured background. Upload the version with a transparent or white background.');
    // White / near-white background touching the edges becomes transparent (flood fill from the border).
    const seen = new Uint8Array(w * h), stack = [], near = i => Math.abs(d[i] - avg[0]) + Math.abs(d[i + 1] - avg[1]) + Math.abs(d[i + 2] - avg[2]) < 60;
    for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
    while (stack.length) {
      const p = stack.pop(); if (seen[p]) continue; seen[p] = 1;
      const i = p * 4; if (d[i + 3] >= 24 && !near(i)) continue;
      d[i + 3] = 0;
      const x = p % w, y = (p / w) | 0;
      if (x > 0) stack.push(p - 1); if (x < w - 1) stack.push(p + 1); if (y > 0) stack.push(p - w); if (y < h - 1) stack.push(p + w);
    }
    pass('White background removed.');
  } else pass('Transparent background.');

  // Trim the empty margin.
  let x0 = w, y0 = h, x1 = -1, y1 = -1, lsum = 0, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (d[i + 3] < 24) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    lsum += lum(d[i], d[i + 1], d[i + 2]); n++;
  }
  if (x1 < 0) return fail('Nothing is left after removing the background — the picture is empty.');
  const tw = x1 - x0 + 1, th = y1 - y0 + 1;
  if (Math.max(tw, th) < 240) return fail(`The logo is too small (${tw}×${th} px) and would look blurry. Upload one at least 240 px wide.`);
  pass(`Size is fine (${tw}×${th} px after trimming).`);
  const ratio = tw / th;
  if (ratio > 6 || ratio < 1 / 3) return fail('The logo is too long and thin to read in a small square. Upload the stacked (square) version.');
  if (lsum / n > 0.9) return fail('The logo is white or very light, so it would disappear on the white square. Upload the coloured or dark version.');
  pass('Shape and colours will read well on the white square.');
  cx.putImageData(im, 0, 0);

  // Same visual weight as the other logos: wide ones use the width, square ones are held smaller.
  const s = Math.min(0.82 * OUT / tw, 0.68 * OUT / th, Math.sqrt(0.42 * OUT * OUT / (tw * th)));
  const ow = Math.round(tw * s), oh = Math.round(th * s);
  const out = document.createElement('canvas'); out.width = out.height = OUT;
  const ox = out.getContext('2d'); ox.imageSmoothingQuality = 'high';
  ox.drawImage(cv, x0, y0, tw, th, Math.round((OUT - ow) / 2), Math.round((OUT - oh) / 2), ow, oh);
  const png = out.toDataURL('image/png');
  if (png.length > 590000) return fail('The shaped logo is still too heavy. Upload a simpler file (fewer gradients or photos).');
  return { ok: true, png, checks };
}
