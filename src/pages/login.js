// Login: the real night sky over the user's city at this minute.
// Signing in dives into the brightest star; that star becomes the first star of MARSAD on the intro.
import { CONFIG } from '../config.js';
import { renderGoogleButton, signInDemo, isDesktop, desktopReady, signInDesktop } from '../lib/auth.js';
import { startSky } from '../login/sky.js';

const GOOGLE_G = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.1 5.3-4.6 7l7.2 5.6c4.2-3.9 7.1-9.7 7.1-17z"/><path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.6l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

function css() {
  if (document.getElementById('login-css')) return;
  const l = document.createElement('link'); l.id = 'login-css'; l.rel = 'stylesheet';
  l.href = new URL('../login/login.css', import.meta.url).href; document.head.appendChild(l);
}

export function renderLogin(root) {
  css();
  const desk = desktopReady(), demo = !desk && !CONFIG.GOOGLE_CLIENT_ID;
  root.innerHTML = `<div class="login-sky">
    <header class="top"><div class="mark">MARSAD<small>مَرصد</small></div>
      <div class="city" role="group" aria-label="Sky over"><button type="button" data-c="cairo" aria-pressed="true">Cairo</button><button type="button" data-c="dubai" aria-pressed="false">Dubai</button></div></header>
    <canvas id="sky" aria-label="The night sky over your city right now"></canvas>
    <section class="plaque" aria-labelledby="h">
      <h1 id="h">The sky over Cairo, tonight.</h1>
      <p class="now" id="now">Reading the sky…</p>
      ${desk ? `<button class="go" id="gd" type="button"><i>${GOOGLE_G}</i>Sign in with your GIE account</button>
        <p class="fine">Your browser opens for Google, then you come back here. gie.xyz and gie.ae accounts only.</p>`
      : demo ? `<button class="go" id="go" type="button"><i>${GOOGLE_G}</i>Enter preview</button>
        <p class="fine">Preview mode — ${isDesktop() ? 'this build has no backend yet, numbers are samples' : 'Google sign-in is not set up yet'}.</p>`
             : `<div id="gbtn"></div><p class="fine">gie.xyz and gie.ae accounts only.</p>`}
      <p class="err" id="err" role="alert"></p>
    </section>
    <div class="read" id="read"></div>
  </div>`;
  document.body.classList.add('immersive');
  const sky = startSky(root);
  const err = root.querySelector('#err');

  // Signed in with Google: the sign-in screen gives way at once to a clear "Opening MARSAD" screen
  // while the app session is made and the first numbers load, instead of staying on Sign in.
  const opening = who => {
    const pl = root.querySelector('.plaque'); if (!pl || pl.classList.contains('opening')) return;
    const name = String(who || '').replace(/[<>&"]/g, '');
    pl.classList.add('opening'); pl.setAttribute('aria-busy', 'true');
    pl.innerHTML = `<h1 id="h">Opening MARSAD${name ? `,<br>${name}` : ''}</h1>
      <p class="now" role="status">Signed in. Loading the live numbers…</p>
      <div class="bar" role="progressbar" aria-label="Opening MARSAD"><i></i></div>`;
  };
  // After sign-in: start loading the numbers, dive into a star, then hand that point to the intro.
  const enter = async () => {
    opening(); import('../lib/api.js').then(a => { a.getMe().catch(() => {}); a.getSummary(false).catch(() => {}); }).catch(() => {});
    const p = await sky.dive();
    try { sessionStorage.setItem('marsad.dive', JSON.stringify(p)); } catch { /* intro starts normally */ }
    location.hash = '/';
  };

  if (desk) root.querySelector('#gd').onclick = async e => {
    e.currentTarget.disabled = true; err.textContent = '';
    const btn = e.currentTarget, fine = root.querySelector('.fine');
    if (fine) fine.textContent = 'Finish signing in in your browser. MARSAD opens here right after.';
    try { const s = await signInDesktop(); opening(s?.name); enter(); } catch (x) { err.textContent = x.message; btn.disabled = false; }
  };
  else if (demo) root.querySelector('#go').onclick = () => { signInDemo(); enter(); };
  else renderGoogleButton(root.querySelector('#gbtn'), s => opening(s.name)).then(enter).catch(e => { err.textContent = e.message; });

  return () => { sky.destroy(); document.body.classList.remove('immersive'); document.getElementById('login-css')?.remove(); };
}
