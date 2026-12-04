// Website messages: read the whole message, and answer it from the competition's own address.
// The AI writes the reply from the facts in Settings; the person only checks it and presses Send.
import { esc } from './ui.js';
import { draftReply, sendReply, markReplied } from '../lib/api.js';
import { getSettings } from '../lib/store.js';

function modal(html) {
  const el = document.createElement('div');
  el.className = 'rp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="rp-veil" data-x></div><div class="rp-box">${html}</div>`;
  document.body.appendChild(el);
  const close = () => { el.remove(); removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', key);
  el.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); });
  return { el, close };
}

/** The full message, in a pop-up that closes with ✕, Esc or a click outside. */
export function showMessage(q) {
  modal(`<header><div><h2>${esc(q.name || 'Message')}</h2><p>${esc(q.email || '')}${q.phone ? ' · ' + esc(q.phone) : ''}${q.date ? ' · ' + esc(q.date) : ''}</p></div><button class="ghost" type="button" data-x aria-label="Close">✕</button></header>
    ${q.subject ? `<p class="rp-sub">${esc(q.subject)}</p>` : ''}<div class="rp-msg" dir="auto">${esc(q.message || '').replace(/\n/g, '<br>')}</div>`);
}

/** Reply: the AI draft is ready to send; subject follows the person's message. */
export function openReply(projectId, projectName, q, onDone) {
  const s = getSettings(projectId);
  const m = modal(`<header><div><h2>Reply to ${esc(q.name || q.email)}</h2><p>From <b>${esc(s.replyFrom || 'your Gmail')}</b>${s.replyCc ? ` · CC ${esc(s.replyCc)}` : ''}</p></div><button class="ghost" type="button" data-x aria-label="Close">✕</button></header>
    <details class="rp-orig"><summary>Their message</summary><div class="rp-msg" dir="auto">${esc(q.message || '').replace(/\n/g, '<br>')}</div></details>
    <p class="rp-ai" id="rp-ai">The AI is writing the reply from the facts in Settings…</p>
    <label>To<input id="rp-to" value="${esc(q.email || '')}" readonly></label>
    <label>Subject<input id="rp-s" value="${esc('Re: ' + (q.subject || 'Your message to ' + projectName))}"></label>
    <label>Message<textarea id="rp-b" rows="12" dir="auto"></textarea></label>
    <footer><button class="primary" type="button" id="rp-send">Send</button><button class="ghost" type="button" id="rp-done" title="Already answered somewhere else">Mark as replied</button><span id="rp-st" role="status"></span></footer>`);
  const $ = id => m.el.querySelector('#' + id), st = $('rp-st');
  draftReply(projectId, q).then(d => {
    $('rp-s').value = d.subject || $('rp-s').value; $('rp-b').value = d.body || '';
    $('rp-ai').innerHTML = d.sure ? '✓ The facts in Settings answer this message. Check it and press Send.' : `<b>Check this one:</b> ${esc(d.why || 'the facts in Settings do not fully answer it')}. Edit the reply before sending.`;
    $('rp-ai').classList.toggle('warn', !d.sure);
  }).catch(e => { $('rp-ai').textContent = 'The AI could not write a draft (' + e.message + '). Write the reply here.'; $('rp-ai').classList.add('warn'); });
  $('rp-send').onclick = async e => {
    const b = e.currentTarget, body = $('rp-b').value.trim();
    if (!body) { st.textContent = 'Write the reply first.'; return; }
    b.disabled = true; st.textContent = 'Sending…';
    try { await sendReply(projectId, q, $('rp-s').value.trim(), body); q.replied = true; q.how = 'by hand'; m.close(); onDone?.('Sent'); }
    catch (x) { b.disabled = false; st.textContent = x.message; }
  };
  $('rp-done').onclick = async e => {
    e.currentTarget.disabled = true;
    try { await markReplied(projectId, q.id); q.replied = true; q.how = 'by hand'; m.close(); onDone?.('Marked as replied'); }
    catch (x) { e.currentTarget.disabled = false; st.textContent = x.message; }
  };
}
