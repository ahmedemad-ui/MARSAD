// Send from the user's own Gmail: the dashboard as a one-page PDF, or a list from More details.
// Recipients autocomplete from the first letter, like Gmail: the GIE directory, the user's contacts,
// people they emailed before ("other contacts"), and recent MARSAD recipients.
import { CONFIG } from '../config.js';
import { session, isDesktop, desktopAccessToken } from '../lib/auth.js';
import { esc } from './ui.js';
import { emailHtml, regreet } from '../lib/report.js';

// Only real addresses ever reach the To / Cc / Bcc boxes or the suggestions (no stray words like "url").
const EMAIL = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i;
const okPerson = p => p && EMAIL.test(String(p.email || '').trim());

const SCOPES = 'https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/contacts.readonly https://www.googleapis.com/auth/contacts.other.readonly https://www.googleapis.com/auth/directory.readonly';
const RKEY = 'marsad.recentRecipients';
let token = null, tokenUntil = 0, warmed = false;

// ---------- Google access (asked once, only when the user sends or searches) ----------
const canGoogle = () => (isDesktop() && session()?.desktop) || !!CONFIG.GOOGLE_CLIENT_ID;
function accessToken() {
  if (session()?.desktop) return desktopAccessToken().then(t => (token = t));
  if (token && Date.now() < tokenUntil) return Promise.resolve(token);
  if (!CONFIG.GOOGLE_CLIENT_ID || !window.google?.accounts?.oauth2) return Promise.reject(new Error('Google is not set up yet (preview mode).'));
  return new Promise((resolve, reject) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.GOOGLE_CLIENT_ID, scope: SCOPES, hint: session()?.email,
      callback: r => { if (r.error) return reject(new Error('Google did not allow access.')); token = r.access_token; tokenUntil = Date.now() + (r.expires_in - 60) * 1000; resolve(token); }
    });
    c.requestAccessToken({ prompt: token ? '' : 'consent' });
  });
}
async function gapi(url, opt = {}) {
  const t = await accessToken();
  const r = await fetch(url, { ...opt, headers: { Authorization: `Bearer ${t}`, ...(opt.headers || {}) } });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error?.message || `Google error ${r.status}`);
  return r.json();
}

// ---------- recipient search ----------
const recents = () => { try { return JSON.parse(localStorage.getItem(RKEY) || '[]').filter(okPerson); } catch { return []; } };
function remember(list) {
  const all = [...list.filter(okPerson), ...recents()].filter((p, i, a) => a.findIndex(o => o.email.toLowerCase() === p.email.toLowerCase()) === i).slice(0, 60);
  try { localStorage.setItem(RKEY, JSON.stringify(all)); } catch { /* fine */ }
}
const fromPeople = list => (list || []).flatMap(x => { const p = x.person || x; const n = p.names?.[0]?.displayName || ''; return (p.emailAddresses || []).map(e => ({ name: n, email: String(e.value || '').trim() })); }).filter(okPerson);

async function search(q) {
  const local = recents().filter(p => (p.name + ' ' + p.email).toLowerCase().includes(q.toLowerCase()));
  if (!canGoogle() || (!token && !session()?.desktop)) return local; // no Google yet: recents only (no pop-up while typing)
  const mask = 'readMask=names,emailAddresses';
  if (!warmed) { warmed = true; await Promise.allSettled([gapi(`https://people.googleapis.com/v1/people:searchContacts?query=&${mask}`), gapi(`https://people.googleapis.com/v1/otherContacts:search?query=&${mask}`)]); }
  const qq = encodeURIComponent(q);
  const [dir, con, oth] = await Promise.allSettled([
    gapi(`https://people.googleapis.com/v1/people:searchDirectoryPeople?query=${qq}&${mask}&sources=DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE&pageSize=8`),
    gapi(`https://people.googleapis.com/v1/people:searchContacts?query=${qq}&${mask}&pageSize=8`),
    gapi(`https://people.googleapis.com/v1/otherContacts:search?query=${qq}&${mask}&pageSize=8`)
  ]);
  const all = [...local, ...fromPeople(dir.value?.people), ...fromPeople(con.value?.results), ...fromPeople(oth.value?.results)];
  return all.filter((p, i, a) => a.findIndex(o => o.email.toLowerCase() === p.email.toLowerCase()) === i).slice(0, 8);
}

// ---------- message building ----------
const b64url = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const utf8b64 = s => btoa(unescape(encodeURIComponent(s)));
const wrap = s => s.replace(/.{1,76}/g, '$&\r\n');
function mime({ to, cc, bcc, subject, html, file, files = file ? [file] : [] }) {
  const B = 'marsad_' + Math.random().toString(36).slice(2);
  const head = [to.length && `To: ${to.join(', ')}`, cc.length && `Cc: ${cc.join(', ')}`, bcc.length && `Bcc: ${bcc.join(', ')}`,
    `Subject: =?UTF-8?B?${utf8b64(subject)}?=`, 'MIME-Version: 1.0'].filter(Boolean);
  if (!files.length) return [...head, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', wrap(utf8b64(html))].join('\r\n');
  return [...head, `Content-Type: multipart/mixed; boundary="${B}"`, '', `--${B}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', wrap(utf8b64(html)),
    ...files.flatMap(f => [`--${B}`, `Content-Type: application/pdf; name="${f.name}"`, `Content-Disposition: attachment; filename="${f.name}"`, 'Content-Transfer-Encoding: base64', '', wrap(f.base64)]), `--${B}--`].join('\r\n');
}

// ---------- the compose window ----------
/**
 * openCompose({ title, to:[{name,email}], bcc:[...], subject, text, html (added under the message, e.g. a table), file: () => Promise<{name, base64}> | null, note })
 */
export function openCompose(o) {
  document.querySelector('.compose')?.remove();
  const el = document.createElement('div');
  el.className = 'compose'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'cm-t');
  el.innerHTML = `<div class="dw-veil" data-x></div><form class="cm-panel" novalidate>
    <header><h2 id="cm-t">${esc(o.title || 'Send by email')}</h2><button class="ghost" type="button" data-x>Close</button></header>
    ${['to', 'cc', 'bcc'].map(f => `<div class="cm-row" data-f="${f}"><label for="cm-${f}">${f === 'to' ? 'To' : f === 'cc' ? 'Cc' : 'Bcc'}</label><div class="chips"><input id="cm-${f}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="cm-list"></div></div>`).join('')}
    <ul class="cm-list" id="cm-list" role="listbox" hidden></ul>
    <div class="cm-row"><label for="cm-s">Subject</label><input id="cm-s" value="${esc(o.subject || '')}"></div>
    <textarea id="cm-m" rows="9" dir="auto" aria-label="Message">${esc(o.text || '')}</textarea>
    ${o.html ? `<details class="cm-inc"><summary>${esc(o.htmlLabel || 'Included in the email')}</summary><div class="cm-prev">${o.html}</div></details>` : ''}
    <div class="cm-file" id="cm-file">${o.file ? '<span>Preparing the PDF…</span>' : ''}</div>
    ${o.note ? `<p class="fine">${esc(o.note)}</p>` : ''}
    <footer><p class="err" id="cm-err" role="alert"></p><button class="primary" type="submit" id="cm-send">Send from my Gmail</button></footer>
  </form>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));

  const lists = { to: [], cc: [], bcc: [] }, $ = s => el.querySelector(s), listEl = $('#cm-list');
  let file = null, active = null, hits = [], pick = 0, timer = 0;

  // The greeting follows the To list: one person by name ("Dear Tarek Salah,"), two or more → "Dear all," (plural wording).
  let edited = false;
  const greet = () => { const m = $('#cm-m'); if (m && !edited && o.text) m.value = regreet(m.value, lists.to); };
  const chip = (f, p) => {
    p = { name: String(p.name || '').trim(), email: String(p.email || '').trim() };
    if (!okPerson(p) || lists[f].some(x => x.email.toLowerCase() === p.email.toLowerCase())) return false;
    lists[f].push(p); if (f === 'to') greet();
    const s = document.createElement('span'); s.className = 'chip-p'; s.title = p.email;
    s.innerHTML = `${esc(p.name || p.email)}<button type="button" aria-label="Remove ${esc(p.email)}">×</button>`;
    s.querySelector('button').onclick = () => { lists[f] = lists[f].filter(x => x !== p); s.remove(); if (f === 'to') greet(); };
    el.querySelector(`[data-f=${f}] .chips`).insertBefore(s, $(`#cm-${f}`));
    return true;
  };
  (o.to || []).forEach(p => chip('to', p)); (o.bcc || []).forEach(p => chip('bcc', p));
  $('#cm-m').addEventListener('input', () => { edited = true; });

  const show = () => {
    listEl.hidden = !hits.length;
    listEl.innerHTML = hits.map((p, i) => `<li role="option" id="cm-o${i}" aria-selected="${i === pick}" data-i="${i}"><b>${esc(p.name || p.email)}</b><span>${esc(p.email)}</span></li>`).join('');
    if (active) { const r = active.getBoundingClientRect(), pr = el.querySelector('.cm-panel').getBoundingClientRect(); listEl.style.top = (r.bottom - pr.top + 4) + 'px'; active.setAttribute('aria-expanded', String(!!hits.length)); }
  };
  const take = i => { if (!active || !hits[i]) return; chip(active.id.slice(3), hits[i]); active.value = ''; hits = []; show(); active.focus(); };

  ['to', 'cc', 'bcc'].forEach(f => {
    const inp = $(`#cm-${f}`);
    inp.addEventListener('input', () => {
      active = inp; clearTimeout(timer);
      const q = inp.value.trim();
      if (!q) { hits = []; return show(); }
      timer = setTimeout(async () => { hits = await search(q).catch(() => []); pick = 0; if (active === inp) show(); }, 140);
    });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' && hits.length) { e.preventDefault(); pick = (pick + 1) % hits.length; show(); }
      else if (e.key === 'ArrowUp' && hits.length) { e.preventDefault(); pick = (pick - 1 + hits.length) % hits.length; show(); }
      else if ((e.key === 'Enter' || e.key === 'Tab') && hits.length && inp.value) { e.preventDefault(); take(pick); }
      else if ((e.key === 'Enter' || e.key === ',' || e.key === ';') && inp.value.trim()) { e.preventDefault(); if (chip(f, { name: '', email: inp.value.trim().replace(/[,;]$/, '') })) inp.value = ''; else $('#cm-err').textContent = `“${inp.value.trim()}” is not an email address.`; }
      else if (e.key === 'Backspace' && !inp.value && lists[f].length) { lists[f].pop(); inp.previousElementSibling?.remove(); }
    });
    inp.addEventListener('blur', () => setTimeout(() => { if (inp.value.trim() && chip(f, { name: '', email: inp.value.trim() })) inp.value = ''; }, 150));
  });
  listEl.addEventListener('mousedown', e => { const li = e.target.closest('li'); if (li) { e.preventDefault(); take(+li.dataset.i); } });

  // The PDF is made while the user types. It never waits forever: after 60 s it says so and offers "Try again".
  const makeFile = () => {
    $('#cm-file').innerHTML = '<span class="prep"><i></i>Preparing the PDF…</span>';
    const t0 = Date.now(), tick = setInterval(() => { const s = $('#cm-file .prep'); if (!s) return clearInterval(tick); s.lastChild.textContent = `Preparing the PDF… ${Math.round((Date.now() - t0) / 1000)} s`; }, 1000);
    return Promise.race([o.file(), new Promise((_, no) => setTimeout(() => no(new Error('The PDF is taking too long.')), 60000))]).finally(() => clearInterval(tick));
  };
  const loadFile = () => makeFile().then(f => {
    if (!f?.base64) throw new Error('The PDF came back empty.');
    file = f;
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(f.base64), c => c.charCodeAt(0))], { type: 'application/pdf' }));
    $('#cm-file').innerHTML = `<span class="pdf">PDF</span><b>${esc(f.name)}</b><button class="ghost" type="button" id="cm-pv">Preview</button>`;
    $('#cm-pv').onclick = () => { const fr = $('#cm-frame'); if (fr) return fr.remove(); $('#cm-file').insertAdjacentHTML('afterend', `<iframe id="cm-frame" class="cm-frame" title="PDF preview" src="${url}"></iframe>`); };
  }).catch(e => { $('#cm-file').innerHTML = `<span class="err">${esc(e.message)}</span> <button class="ghost sm" type="button" id="cm-retry">Try again</button>`; $('#cm-retry').onclick = loadFile; });
  if (o.file) loadFile();

  const close = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 250); };
  el.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); });
  el.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('#cm-err'), btn = $('#cm-send');
    const to = lists.to.map(p => p.email), cc = lists.cc.map(p => p.email), bcc = lists.bcc.map(p => p.email);
    if (!to.length && !bcc.length) { err.textContent = 'Add at least one person.'; return; }
    if (o.file && !file) { err.textContent = 'Wait a moment — the PDF is not ready yet.'; return; }
    btn.disabled = true; btn.textContent = 'Sending…'; err.textContent = '';
    try {
      const raw = b64url(mime({ to, cc, bcc, subject: $('#cm-s').value, html: emailHtml($('#cm-m').value, o.html || ''), file }));
      await gapi('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ raw }) });
      remember([...lists.to, ...lists.cc]);
      el.querySelector('form').innerHTML = `<header><h2>Sent</h2><button class="ghost" type="button" data-x>Close</button></header><p>Sent from your Gmail to ${esc([...to, ...cc].join(', ') || `${bcc.length} people (Bcc)`)}. You will find it in Gmail → Sent.</p>`;
    } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = 'Send from my Gmail'; }
  });
  // Focus without the browser's own suggestions popping into the box.
  ['to', 'cc', 'bcc'].forEach(f => { const i = $(`#cm-${f}`); i.setAttribute('autocomplete', 'off'); i.setAttribute('autocorrect', 'off'); i.setAttribute('spellcheck', 'false'); i.setAttribute('name', 'marsad-' + f + '-' + Math.random().toString(36).slice(2, 6)); i.value = ''; });
  setTimeout(() => $(o.to?.length || o.bcc?.length ? '#cm-s' : '#cm-to').focus(), 50);
  // Ask Google once when the window opens, so suggestions come from Gmail while typing.
  if (canGoogle() && !token) accessToken().catch(() => {});
}

// A list as an email-safe HTML table (inline styles, plain text cells).
export function listTable(columns, rows) {
  const th = 'style="text-align:left;padding:6px 8px;border-bottom:2px solid #14161a;font:600 12px Arial,sans-serif"';
  const td = 'style="padding:6px 8px;border-bottom:1px solid #ddd;font:13px Arial,sans-serif;vertical-align:top"';
  return `<table cellspacing="0" style="border-collapse:collapse;min-width:60%"><thead><tr>${columns.map(c => `<th ${th}>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${columns.map(c => `<td ${td}>${esc(c.text ? c.text(r) : r[c.key] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

// ---------- used by the voice assistant (no window) ----------
// True when sending needs no Google pop-up now (desktop, or a fresh web token). A pop-up only opens from a tap.
const googleReady = () => !!session()?.desktop || (!!token && Date.now() < tokenUntil);
export { search as findPeople, canGoogle, googleReady };
export async function sendEmail({ to = [], cc = [], bcc = [], subject, text, html = '', file = null }) {
  [to, cc, bcc] = [to, cc, bcc].map(l => l.filter(e => EMAIL.test(String(e).trim())));
  if (!to.length && !bcc.length) throw new Error('No recipient.');
  const raw = b64url(mime({ to, cc, bcc, subject, html: emailHtml(text, html), file }));
  await gapi('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ raw }) });
  remember([...to, ...cc].map(email => ({ name: '', email })));
}

// One finished HTML email (its own layout) from the signed-in person's Gmail. Used by the National ID correction.
export const askGoogle = () => accessToken();
export async function sendHtmlEmail({ to, cc = [], subject, html, files = [] }) {
  const raw = b64url(mime({ to, cc, bcc: [], subject, html, files }));
  await gapi('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ raw }) });
}
