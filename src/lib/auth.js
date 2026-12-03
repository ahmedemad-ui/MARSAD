// Company accounts only (gie.xyz / gie.ae) through Google Sign-In.
// The domain check here is for a friendly message; the real check is in the backend.
import { CONFIG } from '../config.js';

// Kept for this browser tab only (sessionStorage), so a reload does not sign the user out.
const SKEY = 'marsad.session';
let current = (() => { try { return JSON.parse(sessionStorage.getItem(SKEY)); } catch { return null; } })();
const keep = s => { current = s; try { s ? sessionStorage.setItem(SKEY, JSON.stringify(s)) : sessionStorage.removeItem(SKEY); } catch { /* memory only */ } return s; };

export const session = () => current;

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
        callback: ({ credential }) => {
          const p = decode(credential);
          if (!allowed(p.email)) return reject(new Error('Use your GIE account (gie.xyz or gie.ae).'));
          resolve(keep({ email: p.email, name: p.given_name || p.name, picture: p.picture, idToken: credential }));
        }
      });
      google.accounts.id.renderButton(el, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with' });
    };
    document.head.appendChild(s);
  });
}
