// Shared bits: escaping, the top bar, and the "question card" every number lives in.
// Rule for the management tab: title is a question + a description line + a takeaway + ⓘ for the extra detail.
import { isDemo } from '../lib/api.js';
import { session, signOut } from '../lib/auth.js';
import { getMe, resetMe, setViewAs, VIEW_NAMES, refreshAll } from '../lib/api.js';
import { syncLogos } from '../lib/logos.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = n => (n ?? 0).toLocaleString('en');

// When the data was last refreshed (the Refresh data button). Kept on this device, and the newer
// time from the backend wins, so a refresh made on another device shows here too.
const REF_KEY = 'marsad.lastRefresh';
const BY_KEY = 'marsad.lastRefreshBy', AUTO_MIN = 15; // the backend refreshes by itself every AUTO_MIN minutes
function setLastRef(t, onlyIfNewer, by) {
  const v = t ? new Date(t) : new Date(); if (isNaN(v)) return;
  try { const old = new Date(localStorage.getItem(REF_KEY) || 0); if (onlyIfNewer && old >= v) return; localStorage.setItem(REF_KEY, v.toISOString()); localStorage.setItem(BY_KEY, by || ''); } catch { /* this page only */ }
}
// The automatic refresh moves the line under Refresh data too (one listener for the whole app), so it never looks stuck.
addEventListener('marsad:refreshed', e => {
  setLastRef(e.detail?.at, true, e.detail?.by);
  const at = document.getElementById('ref-at');
  if (at && !at.classList.contains('bad') && !document.getElementById('refresh')?.disabled) at.textContent = lastRefText();
});
export function lastRefText() {
  let t = null; try { t = localStorage.getItem(REF_KEY); } catch {}
  if (!t) return `Updates by itself every ${AUTO_MIN} min`;
  let by = ''; try { by = localStorage.getItem(BY_KEY) || ''; } catch {}
  const d = new Date(t), today = d.toDateString() === new Date().toDateString();
  const when = (today ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ') + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const every = /^auto:(\d+)$/.exec(by || '')?.[1] || AUTO_MIN;
  return `Last update ${when} · ` + (by === 'button' ? 'Refresh button' : `auto, every ${every} min`);
}

export function topbar(active = '') {
  const u = session();
  return `<header class="top">
    <a class="brand" href="#/home"><b>MARSAD</b><span>See every project. Decide faster.</span></a>
    <button class="menu-btn" id="menu-btn" type="button" aria-expanded="false" aria-controls="top-menu" aria-label="Menu"><i></i><i></i><i></i></button>
    <nav class="links">
      <a href="#/" class="globe-link" ${active === 'globe' ? 'aria-current="page"' : ''}>Globe</a>
      <a href="#/home" ${active === 'home' ? 'aria-current="page"' : ''}>Home</a>
      <a href="#/settings" id="nav-set" hidden ${active === 'settings' ? 'aria-current="page"' : ''}>Settings</a>
    </nav>
    <div class="refbox">
      <button class="refresh" id="refresh" type="button" title="Read every sheet again, run the filtering again and recount every number now">↻ <span>Refresh data</span></button>
      <small class="ref-at" id="ref-at" aria-live="polite">${lastRefText()}</small>
    </div>
    <div class="who">
      ${isDemo() ? '<span class="tag">Demo numbers</span>' : ''}
      <span class="sync-pill" id="sync-pill" hidden aria-live="polite"></span>
      <label class="viewas" id="viewas" hidden><span>View</span><select aria-label="View the app as">${Object.entries(VIEW_NAMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <img class="gie" src="logos/giew.png" alt="GIE">
      <button class="ghost" id="signout" type="button" title="${esc(u?.email)}">Sign out</button>
    </div>
  </header>`;
}

export function wireTopbar(root) {
  // Phones: the links and buttons fold into one menu under the ☰ button.
  const top = root.querySelector('header.top'), mb = root.querySelector('#menu-btn');
  mb?.addEventListener('click', () => { const on = !top.classList.contains('open'); top.classList.toggle('open', on); mb.setAttribute('aria-expanded', on); });
  top?.querySelectorAll('.links a').forEach(a => a.addEventListener('click', () => top.classList.remove('open')));
  // The button always says "Refresh data"; the line under it always says when the data was last refreshed.
  root.querySelector('#refresh')?.addEventListener('click', async e => {
    const b = e.currentTarget; if (b.disabled) return;
    const at = () => document.getElementById('ref-at');
    b.disabled = true; b.classList.add('busy');
    if (at()) at().textContent = 'Reading sheets and filtering…';
    let err = '';
    try { const r = await refreshAll(); setLastRef(r && r.at, false, 'button'); }
    catch (x) { err = String(x.message || x).slice(0, 60); }
    const nb = document.getElementById('refresh') || b; nb.disabled = false; nb.classList.remove('busy');
    if (at()) { at().textContent = lastRefText() + (err ? ' · Not refreshed now: ' + err : ''); at().classList.toggle('bad', !!err); }
  });
  const pill = root.querySelector('#sync-pill');
  const onSync = e => {
    if (!pill || !document.contains(pill)) return removeEventListener('marsad:sync', onSync);
    const { state, detail } = e.detail || {};
    pill.hidden = false;
    pill.className = 'sync-pill ' + (state || '');
    pill.textContent = state === 'syncing' ? '↻ Syncing…' : state === 'error' ? '⚠ Offline / stale' : '✓ Live ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (detail) pill.title = detail;
  };
  addEventListener('marsad:sync', onSync);
  root.querySelector('#signout')?.addEventListener('click', () => { signOut(); resetMe(); location.hash = '/login'; });
  syncLogos();
  getMe().then(m => {
    if (m.lastRefresh) { setLastRef(m.lastRefresh, true, m.lastRefreshBy); const at = root.querySelector('#ref-at'); if (at && !at.classList.contains('bad')) at.textContent = lastRefText(); }
    // Settings: Super admin only (Ahmed), in the Super admin view. Older backends do not send `owner`.
    const canSet = isDemo() ? !!m.admin : !!(m.owner ?? (m.superAdmin && m.view === 'admin'));
    const a = root.querySelector('#nav-set'); if (a) a.hidden = !canSet;
    // Super admin only: switch the whole app to the Management or Team view to try it.
    const box = root.querySelector('#viewas'); if (!box || !m.superAdmin) return;
    box.hidden = false; box.classList.toggle('trying', m.view !== 'admin');
    const sel = box.querySelector('select'); sel.value = m.view;
    sel.onchange = () => { setViewAs(sel.value); if (location.hash === '#/home') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '/home'; };
  }).catch(() => {});
}

// q: question title · desc: always-visible line · take: takeaway · info: how it is calculated (behind ⓘ) · body: the number/chart
// note: { miss, means, todo } — a small sheet under the chart: what we're missing · what it means · what to do.
export function qcard({ q, desc, take, info, body, note, cls = '' }) {
  // Dec 26 (Ahmed): every card with horizontal bars takes the full width, one under the other.
  if (/class="hbars/.test(body || '') && !/\bwide\b/.test(cls)) cls = (cls + ' wide').trim();
  return `<section class="qcard ${cls}">
    <header><h3>${esc(q)}</h3>${info ? `<button class="info" type="button" aria-label="How this is calculated" aria-expanded="false" data-info="${esc(info)}">i</button>` : ''}</header>
    <p class="desc">${esc(desc)}</p>
    <div class="body">${body}</div>
    ${take ? `<p class="take"><b>Takeaway</b> ${esc(take)}</p>` : ''}
    ${note ? noteSheet(note) : ''}
  </section>`;
}
export const noteSheet = n => `<details class="nsheet-wrap">
  <summary class="nsheet-btn">
    <span class="nsheet-dot" aria-hidden="true"></span>
    <span class="nsheet-lbl"><b>Insights &amp; Next Actions</b><small>Gap · What it means · Next step</small></span>
    <span class="nsheet-chev" aria-hidden="true">▾</span>
  </summary>
  <dl class="nsheet"><div><dt>The gap</dt><dd>${esc(n.miss)}</dd></div><div><dt>What it means</dt><dd>${esc(n.means)}</dd></div><div><dt>Next step</dt><dd>${esc(n.todo)}</dd></div></dl>
</details>`;

// Mobile cell labels are stamped directly in drawer.js during rendering (no global DOM observer overhead).

export function wireInfo(root) {
  root.addEventListener('click', e => {
    const b = e.target.closest('.info'); if (!b) return;
    e.stopPropagation();
    const card = b.closest('.qcard') || b.parentElement.parentElement, open = card.querySelector(':scope > .more');
    b.setAttribute('aria-expanded', String(!open));
    if (open) return open.remove();
    const p = document.createElement('p'); p.className = 'more'; p.innerHTML = `<b>How it’s calculated</b> ${esc(b.dataset.info)}`;
    b.closest('header').after(p);
  });
}

// Simple progress bar against target, with last year marked.
export function bar(value, target, last) {
  const max = Math.max(value, target || 0, last || 0, 1);
  return `<div class="bar" role="img" aria-label="${num(value)} of ${num(target)}">
    <i style="width:${(value / max) * 100}%"></i>
    ${last ? `<em style="left:${(last / max) * 100}%" title="Last year ${num(last)}"></em>` : ''}
  </div>`;
}

// The loading screen: our projects orbiting MARSAD (CSS only, so it never slows anything down).
export const loader = (msg = 'Reading every project, live…', cls = 'in') => `<div class="splash ${cls}" role="status" aria-label="Loading MARSAD"><div class="sp-sky"><div class="sp-orbit o1"><i class="sp-t" style="--a:0deg"><img src="logos/iot.png" alt=""></i><i class="sp-t" style="--a:60deg"><img src="logos/dt.png" alt=""></i><i class="sp-t" style="--a:120deg"><img src="logos/spna.png" alt=""></i><i class="sp-t" style="--a:180deg"><img src="logos/mine.png" alt=""></i><i class="sp-t" style="--a:240deg"><img src="logos/mm.png" alt=""></i><i class="sp-t" style="--a:300deg"><img src="logos/fanni.png" alt=""></i></div><div class="sp-orbit o2"><i class="sp-d"></i><i class="sp-d b"></i></div><div class="sp-core"><p class="sp-word"><span style="--i:0">M</span><span style="--i:1">A</span><span style="--i:2">R</span><span style="--i:3">S</span><span style="--i:4">A</span><span style="--i:5">D</span></p><p class="sp-ar">مَرصد</p></div></div><p class="sp-msg">${msg}</p><span class="sp-bar"><i></i></span><p class="sp-by">Designed &amp; built by <b>Ahmed Emad</b> · GIE</p></div>`;
