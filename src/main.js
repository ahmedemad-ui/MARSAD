// MARSAD — one code base for web, Windows/Mac (Electron) and Android (Capacitor).
// Routes: #/login · #/ (intro globe) · #/home · #/p/<id> · #/settings
import { session, initDesktop } from './lib/auth.js';
import { getApp } from './lib/store.js';
import { startQuotes } from './lib/quotes.js';
import { isLite } from './lib/device.js';
import { renderLogin } from './pages/login.js';
import { renderIntro } from './pages/intro.js';
import { renderHome } from './pages/home.js';
import { renderProject } from './pages/project.js';
import { renderSettings } from './pages/settings.js';
import { mountVoice } from './pages/voice.js';
import { mountUpdateBar } from './pages/update.js';

let app = document.getElementById('app');
const quoteEl = document.getElementById('quote');
document.documentElement.classList.toggle('lite', isLite());

let cleanup = null, stopQuotes = null, unvoice = null;

export const go = path => { location.hash = path; };

function route() {
  cleanup?.(); cleanup = null;
  stopQuotes?.(); stopQuotes = null;
  // A fresh page element every time: click listeners of the page before (drill-downs, the ⓘ buttons)
  // must not stay behind — two listeners on one ⓘ opened and closed it at once, so it looked dead.
  const fresh = app.cloneNode(false); app.replaceWith(fresh); app = fresh;
  const hash = location.hash.replace(/^#/, '') || '/';

  if (!session() && hash !== '/login') return go('/login');

  const appCfg = getApp();
  const [, page, id] = hash.split('/');
  if (page === 'login') { cleanup = renderLogin(app); stopQuotes = startQuotes(quoteEl, appCfg.quoteSecondsIntro); }
  // Phones skip the globe (heavy 3D scene) and open Home straight away — the app must never feel slow.
  else if (!page && matchMedia('(max-width: 700px)').matches) return go('/home');
  else if (!page) { cleanup = renderIntro(app); stopQuotes = startQuotes(quoteEl, appCfg.quoteSecondsIntro); }
  else if (page === 'home') { cleanup = renderHome(app); stopQuotes = startQuotes(quoteEl, appCfg.quoteSecondsHome); }
  else if (page === 'p') cleanup = renderProject(app, id);
  else if (page === 'settings') cleanup = renderSettings(app);
  else go('/home');
  // Voice lives on the working pages (home, projects, settings), not on the sky or the globe.
  if (['home', 'p', 'settings'].includes(page)) { if (!unvoice) unvoice = mountVoice(); }
  else { unvoice?.(); unvoice = null; }
  window.scrollTo(0, 0);
}

// Moving to another page closes any open list or email panel, so it never stays over the new page.
addEventListener('hashchange', () => { document.querySelectorAll('.drawer,.compose').forEach(e => e.remove()); document.body.style.overflow = ''; route(); });
addEventListener('marsad:reload', route);
// Desktop: read the saved sign-in and the backend address first, then show the first screen.
initDesktop().catch(() => {}).finally(route);
mountUpdateBar();

// Web app only (not Windows/Mac or Android): keep the app files on the phone so it opens at once.
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor && !window.marsadShell && location.hostname !== 'localhost') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
