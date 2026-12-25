// Status of each project in the summary answer (Dec 25), so other apps (GIE Pulse) show the same status as MARSAD:
// live, soon (with the opening day), closed or done. The same rules as src/lib/status.js: Settings dates win over the
// defaults below, which copy src/data/projects.js (keep the two in step when a project's dates change).
// It wraps onlyOpen_, which only the summary action uses; nothing else changes.
var STATUS_DEFAULTS_ = {
  'iot-eg': { liveNow: true, dates: { opens: '2026-12-06' } },
  'deeptech': { dates: { opens: '2026-12-25' } },
  'fanni': { quietDate: true, dates: { opens: '2027-07-01' } },
  'seaperch-na': { dates: { opens: '2026-12-04', closes: '2027-03-15', event: '2027-04-15' } },
  'minesweepers': { closedNow: true }, 'metal-monsters': { closedNow: true }, 'safe-ai': { closedNow: true },
  'iot-ae': { liveNow: true },
  'nasa': { dates: { opens: '2026-09-01', closes: '2026-11-13', done: '2026-11-15' } },
  'hackathon-ae': { closedNow: true }, 'tdra': { closedNow: true }, 'fintech': { closedNow: true }
};
function statusOf_(id) {
  var p = STATUS_DEFAULTS_[id] || {}, s = {};
  try { s = getSettings_(id) || {}; } catch (e) {}
  var d = {}, k;
  for (k in (p.dates || {})) d[k] = p.dates[k];
  for (k in (s.dates || {})) if (s.dates[k]) d[k] = s.dates[k];
  if (p.closedNow && !s.dates) return { key: 'closed' };
  if (p.liveNow && !s.dates) return { key: 'live' };
  var t = Date.now();
  if (d.done && t >= +new Date(d.done)) return { key: 'done' };
  if (d.closes && t >= +new Date(d.closes)) return { key: 'closed' };
  if (p.quietDate && d.opens && t < +new Date(d.opens)) return { key: 'closed' };
  if (d.opens && t < +new Date(d.opens)) return { key: 'soon', opens: d.opens };
  if (d.opens) return { key: 'live' };
  return { key: '' };
}
var onlyOpenBeforeStatus_ = onlyOpen_;
onlyOpen_ = function (map, user) {
  var src = onlyOpenBeforeStatus_(map, user), out = {};
  Object.keys(src).forEach(function (id) {
    var row = {}, x = src[id] || {};
    for (var k in x) row[k] = x[k];
    try { var st = statusOf_(id); row.status = st.key; if (st.opens) row.opens = st.opens; } catch (e) {}
    out[id] = row;
  });
  return out;
};
