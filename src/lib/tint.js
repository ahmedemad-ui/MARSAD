// Colours for the drawings, made once and reused. Drawing thousands of dots with a brand-new colour text each, on every
// frame, is slow, and on Ahmed's Mac it froze the page inside the browser engine at the first opening (Dec 23, seen in a process sample).
export const tint = (rgb, steps = 200) => { const t = []; return a => { const i = Math.max(0, Math.min(steps, Math.round(a * steps))); return t[i] ||= `rgba(${rgb},${i / steps})`; }; };
const all = {};
export const tintOf = (rgb, a) => (all[rgb] ||= tint(rgb))(a);
