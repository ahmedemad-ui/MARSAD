// Side panel that opens when a number or bar is clicked: who is behind that number.
// Optimized for 1,000–20,000+ rows: pre-indexes search text once and renders in fast 120-row batches on scroll.
import { esc } from './ui.js';

let current = null;
const PAGE = 120;

export function closeDrawer() {
  if (!current) return;
  current.io?.disconnect();
  current.el.classList.remove('on');
  const el = current.el, back = current.back;
  setTimeout(() => el.remove(), 250);
  removeEventListener('keydown', current.key);
  back?.focus?.();
  current = null;
}

/**
 * openDrawer({ title, desc, rows, columns:[{key,label,html?:(row)=>string,cls}], actions:[{label, run:(rows)=>void}], onClick:(e,rows)=>void })
 */
export function openDrawer(opt) {
  closeDrawer();
  const el = document.createElement('aside');
  el.className = 'drawer'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'dw-t');
  el.innerHTML = `<div class="dw-veil" data-close></div><div class="dw-panel">
    <header><div><h2 id="dw-t">${esc(opt.title)}</h2>${opt.desc ? `<p>${esc(opt.desc)}</p>` : ''}</div><button class="ghost" type="button" data-close aria-label="Close">Close</button></header>
    <div class="dw-tools"><input type="search" id="dw-q" placeholder="Search" aria-label="Search this list"><span class="dw-n" id="dw-n"></span>
      ${(opt.actions || []).map((a, i) => `<button class="ghost" type="button" data-act="${i}">${esc(a.label)}</button>`).join('')}</div>
    <div class="dw-body" id="dw-b"></div></div>`;
  document.body.appendChild(el);
  const back = document.activeElement, body = el.querySelector('#dw-b');
  let shown = opt.rows, rendered = 0, io = null;

  // Pre-build lowercase search haystacks once so filtering 20,000 rows takes < 10ms.
  const hayMap = new WeakMap();
  const hayOf = r => {
    let h = hayMap.get(r);
    if (h == null) {
      h = opt.columns.map(c => (c.text ? c.text(r) : r[c.key] ?? '')).join('\t').toLowerCase();
      hayMap.set(r, h);
    }
    return h;
  };
  const renderRows = slice => slice.map(r => `<tr>${opt.columns.map(c => `<td class="${c.cls || ''}" data-l="${esc(c.label)}">${c.html ? c.html(r) : esc(r[c.key] ?? '')}</td>`).join('')}</tr>`).join('');

  const appendBatch = () => {
    const tbody = body.querySelector('tbody'), more = body.querySelector('#dw-more');
    if (!tbody || rendered >= shown.length) return;
    const next = shown.slice(rendered, rendered + PAGE);
    tbody.insertAdjacentHTML('beforeend', renderRows(next));
    rendered += next.length;
    if (more) {
      if (rendered >= shown.length) { io?.disconnect(); more.remove(); }
      else more.querySelector('button').textContent = `Show more (${rendered} of ${shown.length} shown)`;
    }
  };

  const draw = () => {
    io?.disconnect();
    const q = el.querySelector('#dw-q').value.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    shown = !terms.length ? opt.rows : opt.rows.filter(r => { const h = hayOf(r); return terms.every(t => h.includes(t)); });
    el.querySelector('#dw-n').textContent = `${shown.length.toLocaleString('en')} of ${opt.rows.length.toLocaleString('en')}`;
    if (!shown.length) { body.innerHTML = '<p class="ph">Nobody here.</p>'; return; }

    rendered = Math.min(PAGE, shown.length);
    const first = shown.slice(0, rendered);
    body.innerHTML = `<table class="tbl stack" data-l="1"><thead><tr>${opt.columns.map(c => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${renderRows(first)}</tbody></table>`
      + (rendered < shown.length ? `<div class="dw-more" id="dw-more"><button class="ghost sm" type="button">Show more (${rendered} of ${shown.length} shown)</button></div>` : '');

    const more = body.querySelector('#dw-more');
    if (more) {
      more.querySelector('button').onclick = appendBatch;
      if ('IntersectionObserver' in window) {
        io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) appendBatch(); }, { root: body, rootMargin: '240px' });
        io.observe(more);
      }
      if (current) current.io = io;
    }
  };

  draw();
  let qt = 0; el.querySelector('#dw-q').addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(draw, 110); });
  el.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return closeDrawer();
    const a = e.target.closest('[data-act]'); if (a) return opt.actions[+a.dataset.act].run(shown);
    opt.onClick?.(e, shown, draw);
  });
  const key = e => { if (e.key === 'Escape') closeDrawer(); };
  addEventListener('keydown', key);
  current = { el, key, back, redraw: draw, opt, io };
  requestAnimationFrame(() => { el.classList.add('on'); el.querySelector('#dw-q').focus(); });
  return current;
}

// Common column renderers
export const col = {
  phone: { key: 'phone', label: 'Mobile', cls: 'nowrap', html: r => r.phone ? telLink(r.phone) : '' },
  email: { key: 'email', label: 'Email', html: r => r.email ? `<a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : '' },
  team: { key: 'team', label: 'Team' },
  supervisor: { key: 'supervisor', label: 'Supervisor' },
  org: { key: 'org', label: 'School / organisation' },
  track: { key: 'track', label: 'Category' },
  gov: { key: 'governorate', label: 'Governorate' },
  date: { key: 'date', label: 'Registered', cls: 'nowrap' },
  kit: { key: 'kit', label: 'Kit' }
};

export function copyText(text) {
  return navigator.clipboard?.writeText(text).then(() => true, () => false) ?? Promise.resolve(false);
}

// Some forms keep the 0 after +20 ("+20 01144467487"): show and dial it without that 0.
export function telLink(n) { const t = String(n).replace(/^\+20\s*0(1\d)\s*/, '+20 $1 '); return `<a href="tel:${esc(t.replace(/[^+\d]/g, ''))}">${esc(t)}</a>`; }
