// Side panel that opens when a number or bar is clicked: who is behind that number.
// Columns are chosen by the caller, so overview-only people never get contact columns.
import { esc } from './ui.js';

let current = null;

export function closeDrawer() {
  if (!current) return;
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
  const back = document.activeElement;
  let shown = opt.rows;

  const draw = () => {
    const q = el.querySelector('#dw-q').value.trim().toLowerCase();
    shown = !q ? opt.rows : opt.rows.filter(r => opt.columns.some(c => String(r[c.key] ?? '').toLowerCase().includes(q)));
    el.querySelector('#dw-n').textContent = `${shown.length} of ${opt.rows.length}`;
    el.querySelector('#dw-b').innerHTML = shown.length
      ? `<table class="tbl stack"><thead><tr>${opt.columns.map(c => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${shown.map(r => `<tr>${opt.columns.map(c => `<td class="${c.cls || ''}">${c.html ? c.html(r) : esc(r[c.key] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`
      : '<p class="ph">Nobody here.</p>';
  };
  draw();
  let qt = 0; el.querySelector('#dw-q').addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(draw, 160); });
  el.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) return closeDrawer();
    const a = e.target.closest('[data-act]'); if (a) return opt.actions[+a.dataset.act].run(shown);
    opt.onClick?.(e, shown, draw);
  });
  const key = e => { if (e.key === 'Escape') closeDrawer(); };
  addEventListener('keydown', key);
  current = { el, key, back, redraw: draw, opt };
  requestAnimationFrame(() => { el.classList.add('on'); el.querySelector('#dw-q').focus(); });
  return current;
}

// Common column renderers
export const col = {
  phone: { key: 'phone', label: 'Mobile', cls: 'nowrap', html: r => r.phone ? `<a href="tel:${esc(String(r.phone).replace(/[^+\d]/g, ''))}">${esc(r.phone)}</a>` : '' },
  email: { key: 'email', label: 'Email', html: r => r.email ? `<a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : '' },
  team: { key: 'team', label: 'Team' },
  supervisor: { key: 'supervisor', label: 'Supervisor' },
  org: { key: 'org', label: 'School / organisation' },
  track: { key: 'track', label: 'Class' },
  gov: { key: 'governorate', label: 'Governorate' },
  date: { key: 'date', label: 'Registered', cls: 'nowrap' },
  kit: { key: 'kit', label: 'Kit' }
};

export function copyText(text) {
  return navigator.clipboard?.writeText(text).then(() => true, () => false) ?? Promise.resolve(false);
}
