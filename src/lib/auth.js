// Company accounts only (gie.xyz / gie.ae) through Google Sign-In.
// The domain check here is for a friendly message; the real check is in the backend.
import { CONFIG } from '../config.js';

// Kept on this device (localStorage), so closing the app or a reload does not sign the user out.
const SKEY = 'marsad.session';
let current = (() => { try { return JSON.parse(localStorage.getItem(SKEY) || sessionStorage.getItem(SKEY)); } catch { return null; } })();
const keep = s => { current = s; try { s ? localStorage.setItem(SKEY, JSON.stringify(s)) : localStorage.removeItem(SKEY); sessionStorage.removeItem(SKEY); } catch { /* memory only */ } return s; };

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
  // Web: after sign-in the backend gives the app's own session (30 days). If that is missing or ends, go back to the
  // sign-in page, which signs in again by itself.
  if (current?.idToken && (current.exp || 0) * 1000 < Date.now() + 60e3) {
    keep(null); if (location.hash !== '#/login') location.hash = '/login';
    throw new Error('Your sign-in ended. Signing you in again…');
  }
  return current?.idToken;
}
export async function desktopAccessToken() { return ask(() => G().accessToken()); }

// Swap Google's one-hour sign-in for the app's own 30-day session. An older backend without it keeps the hour.
async function longSession(credential) {
  if (!CONFIG.API_URL) return null;
  try {
    const res = await fetch(CONFIG.API_URL, { redirect: 'follow', method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'session', idToken: credential }) });
    const d = await res.json();
    if (!d.ok || !/^mss\./.test(d.session || '')) return null;
    const x = JSON.parse(atob(d.session.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).x;
    return { idToken: d.session, exp: Math.floor(x / 1000) };
  } catch { return null; }
}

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
// onPick runs the moment Google hands back the account, so the page can show that MARSAD is opening.
export function renderGoogleButton(el, onPick) {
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
          const s = { email: p.email, name: p.given_name || p.name, picture: p.picture, idToken: credential, exp: p.exp };
          try { onPick?.(s); } catch { /* the sign-in goes on */ }
          resolve(longSession(credential).then(ls => keep(ls ? Object.assign(s, ls) : s)));
        }
      });
      google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', logo_alignment: 'left', width: 300 });
      try { google.accounts.id.prompt(); } catch { /* the button is enough */ }
    };
    document.head.appendChild(s);
  });
}
