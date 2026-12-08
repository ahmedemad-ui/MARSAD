// Website messages: read the incoming message cleanly (3-line preview + Read more ▾),
// review fast AI suggestion (approve/use or edit), and send strictly from the competition email with green Sent feedback.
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

/** Reply: incoming message visible at top (clamped + Read more ▾), fast AI suggestion, strict competition From + CC, green Sent screen. */
export function openReply(projectId, projectName, q, onDone) {
  const s = getSettings(projectId);
  const msgText = String(q.message || '').trim();
  const isLong = msgText.length > 180 || msgText.split('\n').length > 3;

  const m = modal(`<header><div><h2>Reply to ${esc(q.name || q.email)}</h2><p>From <b>${esc(s.replyFrom || 'competition email (set in Settings)')}</b>${s.replyCc ? ` · CC <b>${esc(s.replyCc)}</b>` : ''}</p></div><button class="ghost" type="button" data-x aria-label="Close">✕</button></header>
    <div class="rp-orig-card">
      <div class="rp-orig-hd"><b>Their message</b>${isLong ? '<button class="link rp-more-btn" type="button" id="rp-more">Read more ▾</button>' : ''}</div>
      ${q.subject ? `<p class="rp-orig-sub">${esc(q.subject)}</p>` : ''}
      <div class="rp-msg clamp" id="rp-orig-txt" dir="auto">${esc(msgText).replace(/\n/g, '<br>') || '<em>(empty message)</em>'}</div>
    </div>
    <p class="rp-ai" id="rp-ai">Preparing AI suggested reply…</p>
    <label>To<input id="rp-to" value="${esc(q.email || '')}" readonly></label>
    <label>Subject<input id="rp-s" value="${esc('Re: ' + (q.subject || 'Your message to ' + projectName))}"></label>
    <label>Message<textarea id="rp-b" rows="9" dir="auto" placeholder="AI suggestion will appear here — or type your reply…"></textarea></label>
    <div id="rp-alert" role="alert"></div>
    <footer><button class="primary" type="button" id="rp-send">Send</button><button class="ghost" type="button" id="rp-done" title="Already answered somewhere else">Mark as replied</button></footer>`);

  const $ = id => m.el.querySelector('#' + id);
  const moreBtn = $('rp-more'), origTxt = $('rp-orig-txt');
  if (moreBtn && origTxt) {
    moreBtn.onclick = () => {
      const open = origTxt.classList.toggle('clamp');
      moreBtn.textContent = open ? 'Read more ▾' : 'Show less ▴';
    };
  }

  draftReply(projectId, q).then(d => {
    $('rp-s').value = d.subject || $('rp-s').value;
    if (!$('rp-b').value.trim()) $('rp-b').value = d.body || '';
    $('rp-ai').innerHTML = d.sure
      ? '✓ <b>Suggested reply ready</b> (matches Settings facts). Review or edit below, then press <b>Send</b>.'
      : `<b>Suggested draft ready:</b> ${esc(d.why || 'check details before sending')}. Edit if needed, then press <b>Send</b>.`;
    $('rp-ai').classList.toggle('warn', !d.sure);
  }).catch(e => {
    $('rp-ai').textContent = 'AI draft unavailable (' + e.message + '). Type your reply below.';
    $('rp-ai').classList.add('warn');
  });

  $('rp-send').onclick = async e => {
    const b = e.currentTarget, body = $('rp-b').value.trim(), subj = $('rp-s').value.trim(), alertEl = $('rp-alert');
    alertEl.className = ''; alertEl.textContent = '';
    if (!body) { alertEl.className = 'rp-err'; alertEl.textContent = 'Write a reply first.'; return; }
    b.disabled = true; b.textContent = 'Sending…';
    try {
      const res = await sendReply(projectId, q, subj, body);
      q.replied = true; q.how = 'by hand'; q.repliedOn = new Date().toISOString().slice(0, 10);
      m.el.querySelector('.rp-box').innerHTML = `<header><div><h2 class="ok">✓ Sent</h2><p>Your reply was delivered.</p></div><button class="ghost" type="button" data-x aria-label="Close">✕</button></header>
        <div class="rp-sent-ok">
          <div><b>From:</b> ${esc(res.from || s.replyFrom || '—')}</div>
          <div><b>To:</b> ${esc(res.to || q.email || '—')}</div>
          ${(res.cc || s.replyCc) ? `<div><b>CC:</b> ${esc(res.cc || s.replyCc)}</div>` : ''}
          <div><b>Subject:</b> ${esc(subj)}</div>
        </div>
        <footer><button class="primary" type="button" data-x>Done</button></footer>`;
      onDone?.('✓ Sent');
    } catch (x) {
      b.disabled = false; b.textContent = 'Send';
      alertEl.className = 'rp-err';
      alertEl.textContent = x.message || 'Could not send email.';
    }
  };

  $('rp-done').onclick = async e => {
    const b = e.currentTarget, alertEl = $('rp-alert');
    b.disabled = true; alertEl.className = ''; alertEl.textContent = '';
    try {
      await markReplied(projectId, q.id);
      q.replied = true; q.how = 'by hand'; q.repliedOn = new Date().toISOString().slice(0, 10);
      m.close();
      onDone?.('✓ Marked as replied');
    } catch (x) {
      b.disabled = false;
      alertEl.className = 'rp-err';
      alertEl.textContent = x.message || 'Failed to update status.';
    }
  };
}
