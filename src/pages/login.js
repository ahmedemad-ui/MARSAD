import { CONFIG } from '../config.js';
import { renderGoogleButton, signInDemo } from '../lib/auth.js';
import { esc } from './ui.js';

export function renderLogin(root) {
  const demo = !CONFIG.GOOGLE_CLIENT_ID;
  root.innerHTML = `<main class="login">
    <div class="login-card">
      <img class="gie" src="logos/giew.png" alt="Global Innovation &amp; Entrepreneurship">
      <h1>M A R S A D</h1>
      <p class="sub">See every project. Decide faster.</p>
      <div id="gbtn"></div>
      ${demo ? '<button class="primary" id="demo" type="button">Enter preview</button><p class="note">Preview mode — Google sign-in is not set up yet.</p>' : '<p class="note">Use your GIE account (gie.xyz or gie.ae).</p>'}
      <p class="err" role="alert"></p>
    </div>
  </main>`;
  const err = root.querySelector('.err');
  if (demo) root.querySelector('#demo').onclick = () => { signInDemo(); location.hash = '/'; };
  else renderGoogleButton(root.querySelector('#gbtn')).then(() => { location.hash = '/'; }).catch(e => { err.innerHTML = esc(e.message); });
}
