// Mac only: MARSAD is not signed by Apple, so it cannot replace itself. When a newer version is out,
// a small bar offers the download (Windows updates itself quietly and never shows this).
import { esc } from './ui.js';

export function mountUpdateBar() {
  const up = window.marsadShell?.update;
  if (!up) return;
  const show = u => {
    if (!u || document.querySelector('.upd')) return;
    document.body.insertAdjacentHTML('beforeend', `<div class="upd" role="status"><span>MARSAD ${esc(u.version)} is ready</span><button class="primary sm" type="button" data-dl>Download</button><button class="ghost sm" type="button" data-later>Later</button></div>`);
    const bar = document.querySelector('.upd');
    bar.querySelector('[data-dl]').onclick = () => { up.download(); bar.querySelector('span').textContent = 'Open the downloaded file and drag MARSAD to Applications.'; };
    bar.querySelector('[data-later]').onclick = () => bar.remove();
  };
  up.on(show);
  up.get().then(show).catch(() => {});
}
