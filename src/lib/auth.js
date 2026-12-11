// Company accounts only (gie.xyz / gie.ae) through Google Sign-In.
// The domain check here is for a friendly message; the real check is in the backend.
import { CONFIG } from '../config.js';

// Kept for this browser tab only (sessionStorage), so a reload does not sign the user out.
const SKEY = 'marsad.session';
let current = (() => { try { return JSON.parse(sessionStorage.getItem(SKEY)); } catch { return null; } })();
const keep = s => { current = s; try { s ? sessionStorage.setItem(SKEY, JSON.stringify(s)) : sessionStorage.removeItem(SKEY); } catch { /* memory only */ } return s; };

export const session = () => current;

// Desktop (Electron): Google sign-in runs in the main process (browser + loopback), tokens never touch the page.
const G = () => window.marsadShell?.google;
export const isDesktop = () => !!G();
export async function initDesktop() {
  if (!G()) return;
  const url = await G().backendUrl().catch(() => '');
  if (url) CONFIG.API_URL = url;
  const st = await G().status().catch(() => ({ signedIn: false }));
  if (st.signedIn) keep({ email: st.email, name: st.name, picture: st.picture, desktop: true });
  else if (current?.desktop) keep(null);
}
export const desktopReady = () => isDesktop() && !!CONFIG.API_URL;
// Electron wraps errors as "Error invoking remote method 'g:…': Error: …" — show only the plain reason.
// A sign-in Google no longer accepts → back to the sign-in screen, not a stuck page.
function plain(e) {
  const msg = String(e?.message || e).replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '');
  if (/SESSION_ENDED/.test(msg)) { keep(null); if (location.hash !== '#/login') location.hash = '/login'; return new Error('Your sign-in ended. Please sign in again.'); }
  return new Error(msg);
}
const ask = fn => fn().catch(e => { throw plain(e); });
export async function signInDesktop() {
  const st = await ask(() => G().signIn());
  return keep({ email: st.email, name: st.name, picture: st.picture, desktop: true });
}
// ID token for the backend: desktop asks the main process (refreshed there), web uses the Google button's token.
export async function idToken() {
  if (current?.desktop) return ask(() => G().idToken());
  if (webRenew) { try { await webRenew; } catch { /* fall through */ } }
  // Web: Google's sign-in lasts one hour. When it runs out, go back to the sign-in page, which signs in again by itself.
  if (current?.idToken && (current.exp || 0) * 1000 < Date.now() + 60e3) {
    keep(null); if (location.hash !== '#/login') location.hash = '/login';
    throw new Error('Your sign-in ended. Signing you in again…');
  }
  return current?.idToken;
}
export async function desktopAccessToken() { return ask(() => G().accessToken()); }

function decode(jwt) {
  const b = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(decodeURIComponent(escape(atob(b))));
}

export function allowed(email) {
  const d = (email || '').split('@')[1]?.toLowerCase();
  return CONFIG.ALLOWED_DOMAINS.includes(d);
}

// Demo mode (no client id yet): a local preview user so the screens can be built and reviewed.
export function signInDemo() {
  return keep({ email: 'preview@gie.xyz', name: 'Preview', demo: true });
}

export function signOut() {
  if (current?.desktop) G()?.signOut();
  keep(null);
  window.google?.accounts?.id?.disableAutoSelect();
}

// Renders the Google button inside `el`; resolves with the session or rejects with a reason.
export function renderGoogleButton(el) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onerror = () => reject(new Error('Could not reach Google. Check the connection.'));
    s.onload = () => {
      google.accounts.id.initialize({
        client_id: CONFIG.GOOGLE_CLIENT_ID,
        hd: '*',
        auto_select: true, // a returning GIE user is signed in again without a click
        callback: ({ credential }) => {
          const p = decode(credential);
          if (!allowed(p.email)) return reject(new Error('Use your GIE account (gie.xyz or gie.ae).'));
          resolve(keep({ email: p.email, name: p.given_name || p.name, picture: p.picture, idToken: credential, exp: p.exp }));
        }
      });
      google.accounts.id.renderButton(el, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with' });
      try { google.accounts.id.prompt(); } catch { /* the button is enough */ }
    };
    document.head.appendChild(s);
  });
}

// ---------- Web app only (not Windows/Mac, not Android): renew the sign-in by itself ----------
// Google's web sign-in lasts one hour. Ten minutes before it ends we ask Google again quietly
// (works on Chrome and Android browsers). iPhone Safari does not allow that without a tap, so the
// first tap after that moment renews it with the same account, and the user never sees the sign-in page.
const webOnly = () => typeof window !== 'undefined' && !window.Capacitor && !window.marsadShell && !!CONFIG.GOOGLE_CLIENT_ID;
const due = () => current?.idToken && !current.desktop && !current.demo && (current.exp || 0) * 1000 - Date.now() < 10 * 60e3;
let webRenew = null, gis = null;
const loadGis = () => gis || (gis = new Promise((res, rej) => {
  if (window.google?.accounts) return res();
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => res(); s.onerror = () => { gis = null; rej(new Error('gis')); };
  document.head.appendChild(s);
}));
function quietRenew() {
  if (!webOnly() || !due() || webRenew) return;
  webRenew = loadGis().then(() => new Promise((res, rej) => {
    google.accounts.id.initialize({
      client_id: CONFIG.GOOGLE_CLIENT_ID, hd: '*', auto_select: true,
      callback: ({ credential }) => {
        const p = decode(credential);
        if (!allowed(p.email) || p.email !== current?.email) return rej(new Error('other account'));
        res(keep({ ...current, idToken: credential, exp: p.exp }));
      }
    });
    google.accounts.id.prompt(n => { if (n.isNotDisplayed?.() || n.isSkippedMoment?.() || n.isDismissedMoment?.()) rej(new Error('no quiet sign-in')); });
  })).catch(() => {}).finally(() => { webRenew = null; });
}
function tapRenew() {
  if (!webOnly() || !due() || webRenew || !window.google?.accounts?.oauth2) return;
  webRenew = new Promise((res, rej) => {
    const email = current.email;
    google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.GOOGLE_CLIENT_ID, scope: 'openid email profile', hint: email,
      callback: r => r?.access_token ? res(keep({ ...current, idToken: r.access_token, exp: Math.floor(Date.now() / 1000) + (Number(r.expires_in) || 3599) })) : rej(new Error('renew')),
      error_callback: () => rej(new Error('renew'))
    }).requestAccessToken({ prompt: '' });
  }).catch(() => {}).finally(() => { webRenew = null; });
}
if (webOnly()) {
  setInterval(quietRenew, 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) quietRenew(); });
  // Load Google's script early so the tap below still counts as a tap when the window opens.
  setInterval(() => { if (due()) loadGis().catch(() => {}); }, 60e3);
  document.addEventListener('pointerdown', tapRenew, true);
}
