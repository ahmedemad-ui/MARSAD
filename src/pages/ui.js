// Shared bits: escaping, the top bar, and the "question card" every number lives in.
// Rule for the management tab: title is a question + a description line + a takeaway + ⓘ for the extra detail.
import { isDemo } from '../lib/api.js';
import { session, signOut } from '../lib/auth.js';
import { getMe, resetMe, setViewAs, VIEW_NAMES } from '../lib/api.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const num = n => (n ?? 0).toLocaleString('en');

export function topbar(active = '') {
  const u = session();
  return `<header class="top">
    <a class="brand" href="#/home"><b>MARSAD</b><span>See every project. Decide faster.</span></a>
    <nav class="links">
      <a href="#/" ${active === 'globe' ? 'aria-current="page"' : ''}>Globe</a>
      <a href="#/home" ${active === 'home' ? 'aria-current="page"' : ''}>Home</a>
      <a href="#/settings" id="nav-set" hidden ${active === 'settings' ? 'aria-current="page"' : ''}>Settings</a>
    </nav>
    <div class="who">
      ${isDemo() ? '<span class="tag">Demo numbers</span>' : ''}
      <label class="viewas" id="viewas" hidden><span>View</span><select aria-label="View the app as">${Object.entries(VIEW_NAMES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <img class="gie" src="logos/giew.png" alt="GIE">
      <button class="ghost" id="signout" type="button" title="${esc(u?.email)}">Sign out</button>
    </div>
  </header>`;
}

export function wireTopbar(root) {
  root.querySelector('#signout')?.addEventListener('click', () => { signOut(); resetMe(); location.hash = '/login'; });
  getMe().then(m => {
    const a = root.querySelector('#nav-set'); if (a) a.hidden = !m.admin;
    // Super admin only: switch the whole app to the Management or Team view to try it.
    const box = root.querySelector('#viewas'); if (!box || !m.superAdmin) return;
    box.hidden = false; box.classList.toggle('trying', m.view !== 'admin');
    const sel = box.querySelector('select'); sel.value = m.view;
    sel.onchange = () => { setViewAs(sel.value); if (location.hash === '#/home') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '/home'; };
  }).catch(() => {});
}

// q: question title · desc: always-visible line · take: takeaway · info: extra detail behind ⓘ · body: the number/infographic
export function qcard({ q, desc, take, info, body, cls = '' }) {
  return `<section class="qcard ${cls}">
    <header><h3>${esc(q)}</h3>${info ? `<button class="info" type="button" aria-label="More about this" data-info="${esc(info)}">i</button>` : ''}</header>
    <p class="desc">${esc(desc)}</p>
    <div class="body">${body}</div>
    ${take ? `<p class="take"><b>Takeaway</b> ${esc(take)}</p>` : ''}
  </section>`;
}

// Phone layout: label each table cell with its column name.
new MutationObserver(() => { for (const c of document.querySelectorAll('.stack td:not([data-l])')) { const t = c.closest('table'); c.dataset.l = t.rows[0].cells[c.cellIndex]?.textContent || ''; } }).observe(document.documentElement, { childList: true, subtree: true });

export function wireInfo(root) {
  root.addEventListener('click', e => {
    const b = e.target.closest('.info'); if (!b) return;
    const open = b.parentElement.parentElement.querySelector('.more');
    if (open) return open.remove();
    const p = document.createElement('p'); p.className = 'more'; p.textContent = b.dataset.info;
    b.parentElement.after(p);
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
