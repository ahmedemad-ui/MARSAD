// Settings, per project: structured into clear sections (Sheets, Targets & Dates, Kits, Automated Replies).
import { PROJECTS } from '../data/projects.js';
import { getSettings, setSettings, getApp, setApp } from '../lib/store.js';
import { saveProjectSettings, getMe, isDemo, nasaStatus, nasaPull } from '../lib/api.js';
import { topbar, wireTopbar, esc } from './ui.js';
import { statusOf } from '../lib/status.js';
import { logoImg, logoSrc, shapeLogo, uploadLogo, resetLogo, hasCustomLogo } from '../lib/logos.js';
import { highDayOf } from '../lib/highDays.js';

// Which copy of MARSAD this is: the version, where it runs and when it was built (Ahmed, Dec 13).
function appVersionLine() {
  const v = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '?';
  const at = typeof __BUILT_AT__ !== 'undefined' ? new Date(__BUILT_AT__) : null;
  const where = window.marsadShell ? (/Mac/i.test(navigator.platform) ? 'Mac' : 'Windows') : window.Capacitor ? 'Android' : 'Web';
  const when = at && !isNaN(at) ? at.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  return `MARSAD version <b>${esc(v)}</b> · ${where}${when ? ` · updated ${esc(when)}` : ''}`;
}

export function renderSettings(root) {
  getMe().then(m => { const canSet = isDemo() ? !!m.admin : !!(m.owner ?? (m.superAdmin && m.view === 'admin')); if (!canSet) location.hash = '/home'; else if (m.open?.length) root.querySelectorAll('#open input').forEach(c => { c.checked = m.open.includes(c.value); }); }).catch(() => {});
  const a = getApp();
  root.innerHTML = topbar('settings') + `<main class="page settings">
    <h1>Settings</h1>
    <section class="panel"><h2>App</h2>
      <p class="fine app-ver">${appVersionLine()}</p>
      <div class="set-grid">
        <label>Quote every (seconds) on intro / loading<input type="number" min="2" id="qi" value="${a.quoteSecondsIntro}"></label>
        <label>Quote every (seconds) on Home<input type="number" min="5" id="qh" value="${a.quoteSecondsHome}"></label>
      </div>
      <label class="set-blk">Overview only — these people see the overview and nothing else. Tarek Salah and Mohamed Abboud are always included. Add more, one email per line<textarea id="vw" rows="3" placeholder="name@gie.xyz">${esc((a.viewers || []).join('\n'))}</textarea></label>
      <fieldset class="opennow" id="open"><legend>Shown to everyone — Management and the Team can open only these projects. A closed project ticked here shows its numbers with “Registration is closed”. You (super admin) see all of them.</legend>
        ${PROJECTS.map(p => `<label class="check"><input type="checkbox" value="${p.id}" ${statusOf(p).key === 'live' ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</fieldset>
      <label class="check"><input type="checkbox" id="ht" ${a.hideTests !== false ? 'checked' : ''}> Hide test registrations <span>GIE emails, and teams or schools named "test" or "GIE". On unless you turn it off (turn it off only while IT is testing).</span></label>
    </section>
    ${PROJECTS.map(p => {
      const s = getSettings(p.id), d = { ...(p.dates || {}), ...(s.dates || {}) };
      return `<details class="panel" data-id="${p.id}"><summary>${logoImg(p)} ${esc(p.name)}</summary>
        <div class="set-sections">
          <fieldset class="set-sec lg-sec"><legend>Logo</legend>
            <div class="lg-row">
              <div class="lg-now"><span class="lg-tile">${logoImg(p)}</span><span class="fine">${hasCustomLogo(p.id) ? 'Uploaded logo' : 'Original logo'}</span></div>
              <div class="lg-act">
                <p class="fine">MARSAD shapes every logo the same way: it trims the empty margin, removes a white background and sizes it like the other logos. A logo that would look bad is refused, with the reason.</p>
                <label class="ghost lg-pick">Upload new logo<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label>
                ${hasCustomLogo(p.id) ? '<button class="ghost lg-reset" type="button">Use the original logo</button>' : ''}
              </div>
            </div>
            <div class="lg-check" hidden></div>
          </fieldset>
          <fieldset class="set-sec"><legend>Sheets &amp; Columns</legend>
            <div class="set-grid">
              <label>${p.levels ? 'STEM / High Schools sheet link' : 'Registration sheet link'}<input type="url" name="regSheet" value="${esc(s.regSheet || '')}" placeholder="https://docs.google.com/spreadsheets/…"></label>
              <label>Registration tab name (optional)<input type="text" name="teamsTab" value="${esc(s.teamsTab || '')}" placeholder="first tab if empty"></label>
              ${p.levels ? `<label>GP / Graduation Projects sheet link (optional)<input type="url" name="regSheetGp" value="${esc(s.regSheetGp || '')}" placeholder="https://docs.google.com/spreadsheets/…"></label>
              <label>GP tab name (optional)<input type="text" name="gpTab" value="${esc(s.gpTab || '')}" placeholder="first tab if empty"></label>` : ''}
              <label>Last-year sheet link (optional)<input type="url" name="lastSheet" value="${esc(s.lastSheet || '')}"></label>
              ${p.levels ? `<label>School / university column (STEM vs GP)<input type="text" name="level" value="${esc(s.level || '')}" placeholder="found by name if empty"></label>` : ''}
              ${p.hasFiltration ? `<label class="${p.levels ? '' : 'wide'}">${p.levels ? 'STEM After-filtration sheet link' : 'After-filtration sheet link (approved teams)'}<input type="url" name="filSheet" value="${esc(s.filSheet || '')}"></label>
              ${p.levels ? `<label>GP After-filtration sheet link<input type="url" name="filSheetGp" value="${esc(s.filSheetGp || '')}"></label>` : ''}
              <p class="fine wide">To match a team across both sheets, at least two columns must match:</p>
              <label>Team name — in filtration sheet<input type="text" name="filTeam" value="${esc(s.filTeam || '')}" placeholder="Team Name"></label>
              <label>Supervisor email — in filtration sheet<input type="text" name="filEmail" value="${esc(s.filEmail || '')}" placeholder="Email"></label>
              <label>First member email — in registration<input type="text" name="member1Email" value="${esc(s.member1Email || '')}" placeholder="Member 1 Email"></label>
              <label>First member email — in filtration<input type="text" name="filMember1Email" value="${esc(s.filMember1Email || '')}" placeholder="Member 1 Email"></label>` : ''}
            </div>
          </fieldset>

          ${p.id === 'nasa' ? `<fieldset class="set-sec nasa-sec"><legend>Automatic update from NASA’s site</legend>
            <div class="set-grid"><label class="wide">Accounts sheet link (City, Username, Password)<input type="url" name="nasaAccounts" value="${esc(s.nasaAccounts || '')}" placeholder="https://docs.google.com/spreadsheets/…"></label></div>
            <p class="fine">MARSAD signs in to each city and brings the registrations every 6 hours, even when MARSAD is closed. The passwords stay in your sheet only. Share that sheet with nobody who does not need it.</p>
            <p class="lg-btns"><button class="ghost nasa-now" type="button">Save and update now</button><span class="saved" role="status"></span></p><ul class="lg-list nasa-list"></ul>
          </fieldset>` : ''}
          ${p.teamsForm ? `<fieldset class="set-sec"><legend>Teams data form</legend>
            <div class="set-grid"><label>Form link (the one the teams open)<input type="url" name="teamsForm" value="${esc(s.teamsForm || '')}" placeholder="https://docs.google.com/forms/… or https://forms.gle/…"></label>
              <label>Answers sheet link<input type="url" name="teamsSheet" value="${esc(s.teamsSheet || '')}" placeholder="https://docs.google.com/spreadsheets/…"></label>
              <label class="wide">Flights &amp; rooms sheet link<input type="url" name="teamsTravel" value="${esc(s.teamsTravel || '')}" placeholder="https://docs.google.com/spreadsheets/…"></label>
              <label class="wide">Feedback form link (for the thank-you email)<input type="url" name="teamsSurvey" value="${esc(s.teamsSurvey || '')}" placeholder="https://docs.google.com/forms/…"></label>
              <label>Feedback answers sheet, this edition<input type="url" name="teamsSurveySheet" value="${esc(s.teamsSurveySheet || '')}" placeholder="https://docs.google.com/spreadsheets/…"></label>
              <label>Feedback answers sheet, last edition<input type="url" name="teamsSurveyLast" value="${esc(s.teamsSurveyLast || '')}" placeholder="https://docs.google.com/spreadsheets/…"></label></div>
            <p class="fine">More details then shows who still has to answer and which passports need a correction, and sends both emails with this link.</p>
          </fieldset>` : ''}
          <fieldset class="set-sec"><legend>Targets, Dates${p.kind === 'robotics' ? ' &amp; Kits' : ''}</legend>
            <div class="set-grid">
              <label>Target (teams)<input type="number" name="target" value="${esc(s.target || '')}" placeholder="${p.target?.total || (p.lastYear?.total ? Math.round(p.lastYear.total * 1.1) : '')}"></label>
              <label>High day from (teams)<input type="number" min="1" name="highDay" value="${esc(s.highDay || '')}" placeholder="${highDayOf(p) || 'No number yet'}"></label>
              <label>Opens<input type="date" name="opens" value="${esc(d.opens || '')}"></label>
              <label>Closes<input type="date" name="closes" value="${esc(d.closes || '')}"></label>
              <label>Event / done<input type="date" name="done" value="${esc(d.done || '')}"></label>
              ${p.kind === 'robotics' ? `<label>Dollar rate (EGP for $1)<input type="number" step="0.01" name="usdRate" value="${esc(s.usdRate || (p.id === 'seaperch-na' ? 54 : ''))}"></label>
              <label>Ministry teams (added by hand)<input type="text" name="ministry" value="${esc(s.ministry || '')}" placeholder="e.g. High 3, Middle 2"></label>
              <label class="wide">Kit numbers — option code to kit name (one per line)<textarea name="kitNumbers" rows="3" placeholder="1385 = Drive pack&#10;1386 = Kit without battery&#10;1387 = Full kit">${esc(s.kitNumbers || (p.id === 'seaperch-na' ? '1385 = Drive pack\n1386 = Kit without battery\n1387 = Full kit' : ''))}</textarea></label>` : ''}
            </div>
          </fieldset>

          <fieldset class="set-sec"><legend>Website Messages &amp; Auto-Reply</legend>
            <div class="set-grid">
              <label>Send replies from (competition email)<input type="email" name="replyFrom" value="${esc(s.replyFrom || '')}" placeholder="info@…"></label>
              <label>Always CC (one or more emails)<input type="text" name="replyCc" value="${esc(s.replyCc || '')}" placeholder="name@gie.xyz, …"></label>
              <label class="wide">Facts the AI uses to answer (handbook, links, dates, prices, contacts)<textarea name="knowledge" rows="6" placeholder="Handbook: https://…&#10;Website: https://…&#10;Registration closes: …&#10;Fees: …">${esc(s.knowledge || '')}</textarea></label>
            </div>
            <label class="check"><input type="checkbox" name="autoReply" ${s.autoReply ? 'checked' : ''}> Answer automatically, even at night — only messages the facts fully answer. The rest wait for you.</label>
          </fieldset>

          ${p.flex ? `<p class="fine">New season: paste the new sheet link and save. If the same sheet is used again, also write the date registration opens: older rows are then left out. MARSAD finds the tabs and columns by itself. An Excel file must first be saved as Google Sheets.</p>` : ''}
          <div class="set-foot"><button class="primary save" type="button">Save ${esc(p.short)}</button><span class="saved" role="status"></span></div>
        </div>
      </details>`;
    }).join('')}
  </main>`;
  wireTopbar(root);

  root.querySelector('#qi').onchange = e => setApp({ ...getApp(), quoteSecondsIntro: +e.target.value || 4 });
  root.querySelector('#ht').onchange = async e => {
    setApp({ ...getApp(), hideTests: e.target.checked });
    try { await saveProjectSettings('_app', { hideTests: e.target.checked }); } catch { /* saved on this device */ }
  };
  root.querySelector('#vw').onchange = async e => {
    const viewers = e.target.value.split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(x => /@/.test(x));
    setApp({ ...getApp(), viewers });
    try { await saveProjectSettings('_app', { viewers }); } catch { /* saved on this device */ }
  };
  root.querySelector('#open').onchange = async () => {
    const open = [...root.querySelectorAll('#open input:checked')].map(c => c.value);
    setApp({ ...getApp(), open });
    try { await saveProjectSettings('_app', { open }); } catch { /* saved on this device */ }
  };
  root.querySelector('#qh').onchange = e => setApp({ ...getApp(), quoteSecondsHome: +e.target.value || 15 });

  // Logo upload: shape it here, show it in the real tiles, save only when every check passed.
  root.querySelectorAll('.lg-sec').forEach(sec => {
    const panel = sec.closest('.panel'), id = panel.dataset.id, p = PROJECTS.find(x => x.id === id), box = sec.querySelector('.lg-check');
    const tiles = src => `<div class="lg-prev"><figure><span class="lg-tile">${src}</span><figcaption>Home &amp; project page</figcaption></figure>
      <figure><span class="lg-chip">${src}</span><figcaption>Globe</figcaption></figure>
      <figure><span class="lg-mini">${src}</span><figcaption>Menus</figcaption></figure></div>`;
    sec.querySelector('input[type=file]').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      box.hidden = false; box.innerHTML = '<p class="fine">Checking the logo…</p>';
      const r = await shapeLogo(f).catch(err => ({ ok: false, checks: [{ ok: false, msg: err.message }] }));
      const list = `<ul class="lg-list">${r.checks.map(c => `<li class="${c.ok ? 'ok' : 'bad'}">${c.ok ? '✓' : '✕'} ${esc(c.msg)}</li>`).join('')}</ul>`;
      if (!r.ok) { box.innerHTML = list; return; }
      box.innerHTML = `${list}${tiles(`<img src="${r.png}" alt="">`)}
        <p class="lg-btns"><button class="primary lg-save" type="button">Save this logo for everyone</button><button class="ghost lg-cancel" type="button">Cancel</button><span class="saved" role="status"></span></p>`;
      box.querySelector('.lg-cancel').onclick = () => { box.hidden = true; box.innerHTML = ''; };
      box.querySelector('.lg-save').onclick = async ev => {
        const st = box.querySelector('.saved'); ev.target.disabled = true; st.textContent = 'Saving…';
        try { await uploadLogo(id, r.png); st.textContent = '✓ Saved — every screen uses it now'; sec.querySelector('.lg-now .fine').textContent = 'Uploaded logo'; }
        catch (err) { st.textContent = '✕ ' + err.message; ev.target.disabled = false; }
      };
    };
    const rs = sec.querySelector('.lg-reset');
    if (rs) rs.onclick = async () => {
      rs.disabled = true;
      try { await resetLogo(id); rs.remove(); sec.querySelector('.lg-now .fine').textContent = 'Original logo'; box.hidden = true; }
      catch (err) { rs.disabled = false; box.hidden = false; box.innerHTML = `<p class="fine bad">✕ ${esc(err.message)}</p>`; }
    };
  });

  // NASA: save the accounts sheet, bring every city now, and show how each one went.
  root.querySelectorAll('.nasa-sec').forEach(sec => {
    const st = sec.querySelector('.saved'), list = sec.querySelector('.nasa-list'), btn = sec.querySelector('.nasa-now'), inp = sec.querySelector('[name=nasaAccounts]');
    const when = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const show = o => { list.innerHTML = Object.entries(o.cities || {}).map(([c, x]) => `<li class="${x.error ? 'bad' : 'ok'}">${x.error ? '✕' : '✓'} ${esc(c)}: ${x.at ? `${x.people} people (${x.year}), updated ${esc(when(x.at))}` : 'no numbers yet'}${x.error ? `. ${esc(x.error)}` : ''}</li>`).join(''); };
    sec.closest('details').addEventListener('toggle', async e => { if (e.target.open && !list.children.length && !isDemo()) try { show(await nasaStatus()); } catch { /* an older server: nothing to show */ } });
    btn.onclick = async () => {
      const link = inp.value.trim(); if (!/\/spreadsheets\/d\//.test(link)) { st.textContent = '✕ Paste the link of the accounts sheet.'; return; }
      btn.disabled = true; st.textContent = 'Bringing the four cities… about a minute';
      try { setSettings('nasa', { nasaAccounts: link }); await saveProjectSettings('nasa', { nasaAccounts: link }); const o = await nasaPull(); show(o); st.textContent = Object.values(o.cities).some(x => x.error) ? 'Some cities need a look' : '✓ Updated'; }
      catch (e) { st.textContent = '✕ ' + e.message; }
      btn.disabled = false;
    };
  });

  root.querySelectorAll('.save').forEach(btn => btn.onclick = async () => {
    const box = btn.closest('[data-id]'), id = box.dataset.id, f = n => box.querySelector(`[name=${n}]`)?.value || '';
    const dates = { opens: f('opens'), closes: f('closes'), done: f('done') };
    Object.keys(dates).forEach(k => { if (!dates[k]) delete dates[k]; });
    const patch = { filTeam: f('filTeam') || undefined, filEmail: f('filEmail') || undefined, member1Email: f('member1Email') || undefined, filMember1Email: f('filMember1Email') || undefined, level: f('level') || undefined, teamsTab: f('teamsTab') || undefined, gpTab: f('gpTab') || undefined, usdRate: +f('usdRate') || undefined, regSheet: f('regSheet'), regSheetGp: f('regSheetGp'), filSheet: f('filSheet'), filSheetGp: f('filSheetGp'), lastSheet: f('lastSheet'), target: +f('target') || null, highDay: +f('highDay') || null, ministry: f('ministry'), dates: Object.keys(dates).length ? dates : undefined };
    if (box.querySelector('[name=teamsForm]')) Object.assign(patch, { teamsForm: f('teamsForm').trim(), teamsSheet: f('teamsSheet').trim(), teamsTravel: f('teamsTravel').trim(), teamsSurvey: f('teamsSurvey').trim(), teamsSurveySheet: f('teamsSurveySheet').trim(), teamsSurveyLast: f('teamsSurveyLast').trim() });
    Object.assign(patch, { replyFrom: f('replyFrom').trim(), replyCc: f('replyCc').trim(), knowledge: f('knowledge'), kitNumbers: f('kitNumbers') || undefined, autoReply: !!box.querySelector('[name=autoReply]')?.checked });
    setSettings(id, patch);
    const msg = box.querySelector('.saved');
    try { await saveProjectSettings(id, patch); msg.textContent = 'Saved ✓'; } catch (e) { msg.textContent = 'Saved on this device only — ' + e.message; }
  });
}
