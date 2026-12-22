// Settlement (التسوية) in More details: Create, Update and End, for coordinators and project managers only.
// MARSAD reads the files each approved team uploads and compares them with the registration. People take the final decision:
// nothing here emails or removes a team by itself.
import { settlementGet, settlementCreate, settlementUpdate, settlementEnd, settlementDecide } from '../lib/api.js';
import { FILES, RESULT, filesFor, foundOf, resultOf, countsOf, openTeams } from '../lib/settlement.js';
import { openDrawer } from './drawer.js';
import { openCompose } from './mail.js';
import { qcard, esc, num } from './ui.js';

const WORD = { ok: 'Correct', wrong: 'Wrong', review: 'Need review', missing: 'Not uploaded', waiting: 'Being checked' };
const WHAT = { correct: 'Every file is right.', wrong: 'At least one file has a clear mistake.', review: 'MARSAD could not be sure. Open the files and decide.', waiting: 'Uploaded. MARSAD is reading the files now.', missing: 'At least one required file has not been uploaded.' };
const when = s => (s ? new Date(s).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const link = u => (/^https:\/\//.test(u || '') ? u : '');
const teamsN = n => `${num(n)} ${n === 1 ? 'team' : 'teams'}`;

export const settlementSlot = '<section class="wide stl-slot" id="stl" aria-live="polite"></section>';

export function mountSettlement(slot, { id, project, state, setState, toast }) {
  let s = state, busy = '', ask = '', err = '', mode = 'blank';
  const alive = () => slot.isConnected;
  const put = x => { s = x; setState(x); };
  const card = (body, info) => { slot.innerHTML = qcard({ q: 'Settlement', cls: 'wide stl', desc: 'Checks the ID cards, contract and university letter of every approved team.', body, info }); };
  const btn = (act, label, cls = 'ghost') => `<button class="${cls}" type="button" data-stl="${act}"${busy ? ' disabled' : ''}>${busy === act ? 'Working…' : label}</button>`;

  function draw() {
    if (!alive()) return;
    if (!s) {
      card(`<fieldset class="stl-mode"><legend>Which contract do the teams get?</legend>
          <label><input type="radio" name="stl-m" value="blank"${mode === 'blank' ? ' checked' : ''}><span><b>Blank</b>The team writes its names and National IDs by hand.</span></label>
          <label><input type="radio" name="stl-m" value="prefilled"${mode === 'prefilled' ? ' checked' : ''}><span><b>Filled in by MARSAD</b>Names, National IDs and team code are already printed. The team only signs.</span></label></fieldset>
        <div class="fil-actions">${btn('create', 'Create Settlement', 'primary')}</div>
        <p class="fine">Makes a settlement folder on your Google Drive. After that, MARSAD checks each team's files by itself when they are uploaded.</p>${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}`);
      return;
    }
    const c = countsOf(s.teams), ended = s.status === 'ended', left = openTeams(s.teams).length;
    const w = k => (c.total ? c[k] / c.total * 100 : 0);
    const tile = (k, cls) => `<button type="button" class="stl-n ${cls}" data-stl-list="${k}"><b>${num(c[k])}</b><span>${RESULT[k]}</span></button>`;
    const levels = ['GP', 'STEM'].map(l => [l, countsOf(s.teams, l)]).filter(x => x[1].total);
    card(`<p class="stl-prog"><b>${num(c.checked)}</b> of ${teamsN(c.total)} checked</p>
      <div class="stl-bar" role="img" aria-label="${c.correct} correct, ${c.wrong} wrong, ${c.review} need review, out of ${c.total}"><i class="ok" style="width:${w('correct')}%"></i><i class="bad" style="width:${w('wrong')}%"></i><i class="rev" style="width:${w('review')}%"></i></div>
      <div class="stl-nums">${tile('correct', 'ok')}${tile('wrong', 'bad')}${tile('review', 'rev')}${c.waiting ? tile('waiting', '') : ''}${tile('missing', '')}</div>
      <ul class="list">${levels.map(([l, x]) => `<li><span>${l === 'GP' ? 'GP (university)' : 'STEM (school)'}</span><b>${num(x.checked)} of ${num(x.total)} checked · ${num(x.correct)} correct</b></li>`).join('')}
        <li><span>Contract</span><b>${s.contract === 'prefilled' ? 'Filled in by MARSAD' : 'Blank, filled in by hand'}</b></li></ul>
      ${ask ? `<div class="fil-box fil-warn" role="alert"><p><b>End the settlement?</b></p><p>${left ? `${teamsN(left)} ${left === 1 ? 'is' : 'are'} not correct yet and will not be in the final sheet.` : 'Every team is correct.'} Checking stops, and MARSAD makes the final sheet and the combined PDFs from the ${teamsN(c.correct)} marked Correct.</p>
        <p class="fil-btns">${btn('end', 'End Settlement', 'primary')}<button class="ghost" type="button" data-stl="keep"${busy ? ' disabled' : ''}>Keep it open</button></p></div>` : ''}
      <div class="fil-actions">${ended
        ? `<span class="okb">Ended ${esc(when(s.endedOn))}</span>${link(s.finalSheet) ? `<a class="primary" href="${esc(s.finalSheet)}" target="_blank" rel="noopener">Open the final sheet</a>` : ''}${link(s.pdfs) ? `<a class="ghost" href="${esc(s.pdfs)}" target="_blank" rel="noopener">Open the combined PDFs</a>` : ''}`
        : `${btn('update', 'Update Settlement', 'primary')}${ask ? '' : btn('ask', 'End Settlement')}`}${link(s.folder) ? `<a class="ghost" href="${esc(s.folder)}" target="_blank" rel="noopener">Open the folder</a>` : ''}</div>
      <p class="fine">${ended ? 'This settlement is closed. Results can no longer be changed.' : `New files are checked by themselves. Update checks them now.${s.lastCheck ? ` Last check: ${esc(when(s.lastCheck))}.` : ''}`}</p>${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}`,
    'Handwritten numbers that do not match go to Need review, never straight to Wrong. Your decision always replaces what MARSAD found.');
  }

  function list(kind) {
    const rows = s.teams.filter(t => resultOf(t) === kind), ended = s.status === 'ended', can = !ended && ['correct', 'wrong', 'review'].includes(kind);
    const reasons = t => (t.reasons || []).join(' · ');
    const cols = [
      { key: 'code', label: 'Code', cls: 'nowrap' }, { key: 'team', label: 'Team' },
      { key: 'files', label: 'Files', text: t => filesFor(t.level).map(k => FILES[k] + ' ' + WORD[t.files?.[k] || 'missing']).join(' '),
        html: t => `<ul class="stl-files">${filesFor(t.level).map(k => { const v = t.files?.[k] || 'missing', u = link(t.links?.[k]); return `<li class="f-${v}">${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${FILES[k]}</a>` : FILES[k]}<b>${WORD[v]}</b></li>`; }).join('')}</ul>` },
      { key: 'reasons', label: 'What MARSAD found', text: reasons, html: t => `${t.reasons?.length ? `<ul class="stl-why">${t.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : foundOf(t) === 'missing' ? 'Waiting for the team.' : 'No problems.'}${t.decision?.v ? `<small>Marked ${RESULT[t.decision.v]} by ${esc(String(t.decision.by || '').split('@')[0])}, ${esc(when(t.decision.on))}</small>` : ''}` }
    ];
    if (can) cols.push({ key: 'act', label: 'Your decision', text: () => '', html: t => `<div class="stl-act">${kind !== 'correct' ? `<button class="ghost sm" type="button" data-dec="correct" data-code="${esc(t.code)}">Mark correct</button>` : ''}${kind !== 'wrong' ? `<button class="ghost sm" type="button" data-dec="wrong" data-code="${esc(t.code)}">Mark wrong</button>` : ''}${t.decision?.v ? `<button class="link" type="button" data-dec="" data-code="${esc(t.code)}">Undo</button>` : ''}</div>` });
    if (!ended && (kind === 'wrong' || kind === 'missing')) cols.push({ key: 'mail', label: 'Tell the team', text: () => '', html: t => (t.email ? `<button class="ghost sm" type="button" data-mail="${esc(t.code)}">Write email</button>` : 'No email') });
    openDrawer({ title: RESULT[kind], desc: WHAT[kind], rows, columns: cols, onClick: async (e, shown, redraw) => {
      const m = e.target.closest('[data-mail]'), d = e.target.closest('[data-dec]');
      if (m) return write(s.teams.find(t => t.code === m.dataset.mail));
      if (!d) return;
      d.disabled = true;
      try {
        put(await settlementDecide(id, d.dataset.code, d.dataset.dec));
        rows.splice(0, rows.length, ...s.teams.filter(t => resultOf(t) === kind));
        shown.splice(0, shown.length, ...rows); redraw(); draw();
        toast(d.dataset.dec ? `✓ Marked ${RESULT[d.dataset.dec]}` : '✓ Back to what MARSAD found');
      } catch (x) { d.disabled = false; toast(x.message); }
    } });
  }
  // Opens a draft only. The coordinator reads it, changes it and presses Send.
  function write(t) {
    const miss = filesFor(t.level).filter(k => (t.files?.[k] || 'missing') === 'missing').map(k => FILES[k]);
    const points = [...miss.map(x => `${x}: not received yet`), ...(t.reasons || [])];
    openCompose({ title: `Write to ${t.team}`, to: [{ name: t.team, email: t.email }], subject: `${project}: files needed from team ${t.code}`,
      text: `Hello ${t.team},\n\nWe checked the files you uploaded for ${project}. To complete your team's settlement we still need the following:\n\n${points.map(x => '- ' + x).join('\n')}\n\nPlease upload the corrected files using the same form, with your team code ${t.code}. If something here looks wrong to you, reply to this email and we will check it together.\n\nThank you,\nGIE` });
  }

  const RUN = {
    create: async () => { put(await settlementCreate(id, mode)); toast('✓ Settlement created'); },
    update: async () => { put(await settlementUpdate(id)); toast('✓ Settlement updated'); },
    end: async () => { put(await settlementEnd(id)); ask = ''; toast('✓ Settlement ended'); }
  };
  slot.addEventListener('change', e => { if (e.target.name === 'stl-m') mode = e.target.value; });
  slot.addEventListener('click', async e => {
    const l = e.target.closest('[data-stl-list]'), b = e.target.closest('[data-stl]');
    if (l) return list(l.dataset.stlList);
    if (!b || busy) return;
    const act = b.dataset.stl; err = '';
    if (act === 'ask' || act === 'keep') { ask = act === 'ask' ? 'end' : ''; return draw(); }
    busy = act; draw();
    try { await RUN[act](); } catch (x) { err = x.message; }
    busy = ''; draw();
  });

  if (s !== undefined) return draw();
  // Not on the server yet (or not for this account): the section stays hidden instead of showing an error.
  settlementGet(id).then(x => { if (!alive()) return; put(x); draw(); }).catch(() => { slot.remove(); });
}
