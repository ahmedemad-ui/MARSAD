import { startIntro } from '../intro/intro.js';
import { getSummary, getMe, canOpen, warm, visibleProjects } from '../lib/api.js';
import { PROJECTS } from '../data/projects.js';
import { esc, num } from './ui.js';

export function renderIntro(root) {
  root.innerHTML = `<canvas id="sky" aria-hidden="true"></canvas>
  <header class="top over">
    <div class="brand"><b>MARSAD</b><span>See every project. Decide faster.</span></div>
    <div class="right"><img class="gie" src="logos/giew.png" alt="Global Innovation &amp; Entrepreneurship"></div>
  </header>
  <div id="pins"></div>
  <div id="info"><h1 id="ih"></h1><p id="ip"></p></div>
  <div id="card" role="dialog" aria-labelledby="cn"><div class="pl"><img id="cimg" alt=""></div><h2 id="cn"></h2><p id="cs"></p>
    <button class="primary" type="button" id="co">Open dashboard</button><button class="ghost" type="button" id="cx">Close</button></div>`;

  const $ = s => root.querySelector(s);
  const card = $('#card');
  let picked = null, scene = null, alive = true, me = {};

  const setText = (h, p) => {
    const a = $('#ih'), b = $('#ip'); a.style.opacity = 0; b.style.opacity = 0;
    setTimeout(() => { a.textContent = h; b.textContent = p; a.style.opacity = 1; b.style.opacity = 1; }, 350);
  };
  const pick = p => {
    picked = p; $('#cimg').src = 'logos/' + p.logo; $('#cn').textContent = p.name;
    const ok = canOpen(me, p);
    $('#cs').innerHTML = esc([p.v ? num(p.v) + ' registered' : '', p.st.label, ok ? '' : 'Not open now'].filter(Boolean).join(' · '));
    $('#co').disabled = !ok; $('#co').textContent = ok ? 'Open dashboard' : 'Closed for now';
    card.classList.add('on'); (ok ? $('#co') : $('#cx')).focus();
  };

  let from = null;
  try { from = JSON.parse(sessionStorage.getItem('marsad.dive')); sessionStorage.removeItem('marsad.dive'); } catch { /* none */ }
  Promise.all([getMe().catch(() => ({})), getSummary().catch(() => ({}))]).then(([m, counts]) => {
    if (!alive) return;
    me = m;
    // Everyone sees every project on the globe; the closed ones are greyed and only the super admin can open them.
    scene = startIntro({ canvas: $('#sky'), pinsEl: $('#pins'), onText: setText, onPick: pick, counts, from, projects: PROJECTS, locked: p => !canOpen(m, p) });
    warm(visibleProjects(m).filter(p => counts[p.id]).map(p => p.id)); // open projects load in the background → instant to open
  });

  $('#cx').onclick = () => card.classList.remove('on');
  $('#co').onclick = () => { if (picked && canOpen(me, picked)) location.hash = '/p/' + picked.id; };
  const esc_ = e => { if (e.key === 'Escape') card.classList.remove('on'); };
  addEventListener('keydown', esc_);
  document.body.classList.add('immersive');

  return () => { alive = false; scene?.destroy(); removeEventListener('keydown', esc_); document.body.classList.remove('immersive'); };
}
