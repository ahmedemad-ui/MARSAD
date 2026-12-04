// Google sign-in for the desktop app (loopback + PKCE, same as GIE Pulse). Runs in the main process.
// Google's web sign-in does not work inside a desktop window, so the browser opens, the user picks their
// GIE account, and Google sends the answer back to a small local address the app listens on for a moment.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { app, shell, safeStorage } = require('electron');

// { client_id, client_secret, backend_url } — written by CI from repo secrets (local: copy oauth.example.json)
let cfg;
try { cfg = require('./oauth.json'); } catch { cfg = { client_id: '', client_secret: '', backend_url: '' }; }
const ALLOWED = ['gie.xyz', 'gie.ae'];
const SCOPES = [
  'openid', 'email', 'profile',
  'https://www.googleapis.com/auth/gmail.send',                 // send reports from your own Gmail
  'https://www.googleapis.com/auth/contacts.readonly',           // suggestions while typing an address
  'https://www.googleapis.com/auth/contacts.other.readonly',
  'https://www.googleapis.com/auth/directory.readonly'
];

let tokens = null; // { access_token, refresh_token, id_token, expires_at, email, name, picture }
const file = () => path.join(app.getPath('userData'), 'session.bin');
function save() {
  if (!tokens) { try { fs.unlinkSync(file()); } catch { /* none */ } return; }
  const raw = JSON.stringify(tokens);
  fs.writeFileSync(file(), safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(raw) : Buffer.from(raw));
}
function load() {
  try { const b = fs.readFileSync(file()); tokens = JSON.parse(safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(b) : b.toString()); }
  catch { tokens = null; }
}

const b64url = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const claimsOf = jwt => { try { return JSON.parse(Buffer.from(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString()); } catch { return {}; } };
const domainOk = email => ALLOWED.includes(String(email || '').split('@')[1]?.toLowerCase());

async function tokenRequest(params) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: cfg.client_id, client_secret: cfg.client_secret, ...params })
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error === 'invalid_client' ? 'invalid_client: this MARSAD build has an old Google key — install the latest version.' : (json.error_description || json.error || 'token_error ' + res.status));
  return json;
}
function apply(t) {
  const c = t.id_token ? claimsOf(t.id_token) : {};
  tokens = {
    ...tokens, access_token: t.access_token, refresh_token: t.refresh_token || tokens?.refresh_token,
    id_token: t.id_token || tokens?.id_token, expires_at: Date.now() + (t.expires_in || 3600) * 1000,
    email: c.email || tokens?.email, name: c.given_name || c.name || tokens?.name, picture: c.picture || tokens?.picture
  };
}
async function fresh() {
  if (!tokens) load();
  if (!tokens) throw new Error('Not signed in.');
  const idExp = tokens.id_token ? claimsOf(tokens.id_token).exp * 1000 : 0;
  if (Date.now() > tokens.expires_at - 60000 || idExp < Date.now() + 60000) {
    try { apply(await tokenRequest({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token })); save(); }
    catch (e) {
      // Google no longer accepts this sign-in (revoked, expired, or the app key changed): start clean.
      if (/invalid_grant|invalid_client|unauthorized|expired|revoked/i.test(e.message)) { tokens = null; save(); throw new Error('SESSION_ENDED'); }
      throw e;
    }
  }
  return tokens;
}

function signIn() {
  if (!cfg.client_id) return Promise.reject(new Error('Sign-in is not set up in this build.'));
  return new Promise((resolve, reject) => {
    const verifier = b64url(crypto.randomBytes(32));
    const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
    const state = b64url(crypto.randomBytes(16));
    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname !== '/callback') { res.writeHead(404); return res.end(); }
      const done = (ok, msg) => {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<html><body style="margin:0;font-family:sans-serif;background:#05061A;color:#EEF0FF;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center"><div><p style="letter-spacing:.4em;font-weight:200;font-size:28px;margin:0 0 16px">MARSAD</p><h2 style="font-weight:400">${ok ? 'You are signed in.' : 'Sign-in failed'}</h2><p style="color:#A3A8CF">${msg}</p></div></body></html>`);
        server.close();
      };
      try {
        if (url.searchParams.get('state') !== state) throw new Error('state_mismatch');
        const code = url.searchParams.get('code');
        if (!code) throw new Error(url.searchParams.get('error') || 'no_code');
        const port = server.address().port;
        const t = await tokenRequest({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: `http://127.0.0.1:${port}/callback` });
        const c = claimsOf(t.id_token);
        if (!c.email_verified || !domainOk(c.email)) {
          tokens = null; save(); done(false, 'Only gie.xyz and gie.ae accounts can use MARSAD.');
          return reject(new Error('Use your GIE account (gie.xyz or gie.ae).'));
        }
        tokens = null; apply(t); save();
        done(true, 'You can close this tab and go back to MARSAD.');
        resolve(status());
      } catch (e) { done(false, e.message); reject(e); }
    });
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      auth.search = new URLSearchParams({
        client_id: cfg.client_id, redirect_uri: `http://127.0.0.1:${port}/callback`, response_type: 'code',
        scope: SCOPES.join(' '), code_challenge: challenge, code_challenge_method: 'S256', state,
        access_type: 'offline', prompt: 'consent', hd: '*'
      }).toString();
      shell.openExternal(auth.toString());
    });
    setTimeout(() => { try { server.close(); } catch { /* closed */ } reject(new Error('Sign-in took too long. Try again.')); }, 5 * 60 * 1000);
  });
}

function status() {
  if (!tokens) load();
  return tokens ? { signedIn: true, email: tokens.email, name: tokens.name, picture: tokens.picture } : { signedIn: false };
}
async function signOut() {
  // Only forget the sign-in on this device. Never call Google's /revoke: it ends the whole grant for this OAuth client,
  // which signs Ahmed out of every other GIE app or device that uses the same client (GIE Pulse lost its sign-in this way).
  tokens = null; save();
  return { signedIn: false };
}
const idToken = async () => (await fresh()).id_token;
const accessToken = async () => (await fresh()).access_token;
const backendUrl = () => cfg.backend_url || '';

module.exports = { signIn, signOut, status, idToken, accessToken, backendUrl };
