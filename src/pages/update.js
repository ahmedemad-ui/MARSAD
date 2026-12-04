// Update bar, Windows and Mac alike: it appears as soon as a newer MARSAD is out and shows its progress.
// Windows: downloads by itself → "Restart now" installs it in a few seconds.
// Mac (not signed by Apple, cannot replace itself): "Download" saves the new dmg with a progress bar and opens it —
// then MARSAD is dragged to Applications.
import { esc } from './ui.js';

export function mountUpdateBar() {
  const up = window.marsadShell?.update;
  if (!up) return;
  let hidden = false;
  const draw = u => {
    if (!u?.version || (hidden && u.state !== 'ready')) return;
    let bar = document.querySelector('.updbar');
    if (!bar) { document.body.insertAdjacentHTML('beforeend', '<div class="updbar" role="status" aria-live="polite"></div>'); bar = document.querySelector('.updbar'); }
    const mac = u.os === 'darwin', pc = Math.max(0, Math.min(100, u.percent || 0));
    const v = `MARSAD ${esc(u.version)}`;
    let text, btns = '';
    if (u.state === 'ready') {
      text = mac ? `${v} is downloaded. Drag MARSAD to Applications, then open it again.` : `${v} is ready.`;
      btns = mac ? '<button class="primary sm" type="button" data-open>Open the download</button>' : '<button class="primary sm" type="button" data-install>Restart now</button><button class="ghost sm" type="button" data-later>Later</button>';
    } else if (u.state === 'downloading') {
      text = `Downloading ${v} · ${pc}%`;
    } else if (u.state === 'error') {
      text = mac ? `Could not download ${v} here — it opened in your browser.` : `Could not download ${v}. MARSAD will try again later.`;
      btns = '<button class="ghost sm" type="button" data-later>OK</button>';
    } else {
      text = `${v} is out.`;
      btns = mac ? '<button class="primary sm" type="button" data-dl>Download</button><button class="ghost sm" type="button" data-later>Later</button>' : '';
    }
    bar.innerHTML = `<span class="ub-t">${text}</span>${btns}${u.state === 'downloading' ? `<span class="ub-p" aria-hidden="true"><i style="width:${pc}%"></i></span>` : ''}`;
    bar.querySelector('[data-dl]')?.addEventListener('click', () => { up.download(); draw({ ...u, state: 'downloading', percent: 0 }); });
    bar.querySelector('[data-install]')?.addEventListener('click', e => { e.target.disabled = true; e.target.textContent = 'Restarting…'; up.install?.(); });
    bar.querySelector('[data-open]')?.addEventListener('click', () => up.open?.());
    bar.querySelector('[data-later]')?.addEventListener('click', () => { hidden = u.state !== 'ready'; bar.remove(); if (u.state === 'ready') setTimeout(() => draw(u), 30 * 60e3); });
  };
  up.on(draw);
  up.get().then(draw).catch(() => {});
}
