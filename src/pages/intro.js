import { startIntro } from '../intro/intro.js';
import { getSummary, getMe, peekSummary, peekMe, canOpen, warm, visibleProjects, emitSync } from '../lib/api.js';
import { PROJECTS } from '../data/projects.js';
import { esc, num } from './ui.js';
import { logoSrc, syncLogos } from '../lib/logos.js';

export function renderIntro(root) {
  root.innerHTML = `<canvas id="sky" aria-hidden="true"></canvas>
  <header class="top over">
    <div class="brand"><b>MARSAD</b><span>See every project. Decide faster.</span></div>
    <div class="right"><span class="sync-pill" id="intro-sync" hidden></span><img class="gie" src="logos/giew.png" alt="Global Innovation &amp; Entrepreneurship"></div>
  </header>
  <div id="pins"></div>
  <div id="info"><h1 id="ih"></h1><p id="ip"></p></div>
  <div id="card" role="dialog" aria-labelledby="cn"><div class="pl"><img id="cimg" alt=""></div><h2 id="cn"></h2><p id="cs"></p>
    <button class="primary" type="button" id="co">Open dashboard</button><button class="ghost" type="button" id="cx">Close</button></div>`;

  const $ = s => root.querySelector(s);
  const card = $('#card'), syncEl = $('#intro-sync');
  let picked = null, alive = true, me = peekMe() || {};

  const setText = (h, p) => {
    const a = $('#ih'), b = $('#ip'); a.style.opacity = 0; b.style.opacity = 0;
    setTimeout(() => { a.textContent = h; b.textContent = p; a.style.opacity = 1; b.style.opacity = 1; }, 350);
  };
  const pick = p => {
    picked = p; $('#cimg').src = logoSrc(p); $('#cn').textContent = p.name;
    const ok = canOpen(me, p);
    $('#cs').innerHTML = esc(ok && p.v && ['closed', 'done'].includes(p.st.key) ? `${num(p.v)} registered. Registration is closed, but you can still see the numbers.`
      : ok ? [p.v ? num(p.v) + ' registered' : '', p.st.label].filter(Boolean).join(' · ')
        : p.st.key === 'soon' ? 'Registration is not open yet.' : 'Registration is closed. There is nothing to show right now.');
    $('#co').disabled = !ok; $('#co').textContent = !ok ? 'Nothing to show now' : p.v && ['closed', 'done'].includes(p.st.key) ? 'See the numbers' : 'Open dashboard';
    card.classList.add('on'); (ok ? $('#co') : $('#cx')).focus();
  };

  let from = null;
  try { from = JSON.parse(sessionStorage.getItem('marsad.dive')); sessionStorage.removeItem('marsad.dive'); } catch { /* none */ }

  // Start stars → MARSAD → Globe immediately at 0ms (never leave a blank screen while waiting for sheets).
  document.body.classList.add('immersive');
  const initialCounts = peekSummary() || {};
  syncLogos();
  const scene = startIntro({ canvas: $('#sky'), pinsEl: $('#pins'), onText: setText, onPick: pick, counts: initialCounts, from, projects: PROJECTS, locked: p => !canOpen(me, p) });

  syncEl.hidden = false; syncEl.className = 'sync-pill syncing'; syncEl.textContent = '↻ Syncing live sheets…';
  emitSync('syncing');
  Promise.all([getMe().catch(() => ({})), getSummary(false).catch(e => ({ _err: e.message }))]).then(([m, counts]) => {
    if (!alive) return;
    if (counts?._err) {
      syncEl.className = 'sync-pill err'; syncEl.textContent = '⚠ Using saved numbers';
      emitSync('error', counts._err);
      return;
    }
    me = m;
    scene.update({ counts, locked: p => !canOpen(m, p) });
    syncEl.className = 'sync-pill ok'; syncEl.textContent = '✓ Live · ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    emitSync('ok');
    warm(visibleProjects(m).filter(p => counts[p.id]).map(p => p.id));
  });

  $('#cx').onclick = () => card.classList.remove('on');
  $('#co').onclick = () => { if (picked && canOpen(me, picked)) location.hash = '/p/' + picked.id; };
  const esc_ = e => { if (e.key === 'Escape') card.classList.remove('on'); };
  addEventListener('keydown', esc_);

  return () => { alive = false; scene?.destroy(); removeEventListener('keydown', esc_); document.body.classList.remove('immersive'); };
}
