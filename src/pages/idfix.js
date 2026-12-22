// "Send email" in Who should we call? → National ID wrong or missing.
// Each person gets their own email with a private link, from the signed-in coordinator's Gmail, supervisor in copy.
import { idfixPrepare, idfixSent } from '../lib/api.js';
import { askGoogle, sendHtmlEmail } from './mail.js';
import { esc } from './ui.js';
import { session } from '../lib/auth.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
const good = e => EMAIL.test(String(e || '').trim());
export const FIX_TEXT = { none: 'Not sent', sent: 'Waiting', fixed: 'Fixed ✓' };
export const fixHtml = r => { const s = r.fix?.status || 'none'; return `<span class="fix-tag ${s}">${FIX_TEXT[s]}</span>${r.fix?.on ? `<small class="fix-on">${esc(r.fix.on)}</small>` : ''}`; };
export const canReach = r => good(r.email) || good(r.supervisorEmail);

const arDate = d => new Date(d + 'T12:00').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
const enDate = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export const fixSubject = p => `تصحيح الرقم القومي · Correct a National ID: ${p}`;
export function fixEmail({ project, person, by, date = '' }) {
  const { name, team, url, toSupervisor } = person, who = name || 'the team member';
  const ar = toSupervisor
    ? `الرقم القومي المسجل لـ <b>${esc(name || 'أحد أعضاء الفريق')}</b> في فريق <b>${esc(team)}</b> ناقص أو فيه خطأ، ولا يوجد لدينا بريد إلكتروني صحيح له. نرجو كتابة رقمه الصحيح من الزر التالي.`
    : `الرقم القومي المسجل باسمك في فريق <b>${esc(team)}</b> ناقص أو فيه خطأ. نرجو كتابة الرقم الصحيح من الزر التالي.`;
  const en = toSupervisor
    ? `The National ID we have for <b>${esc(who)}</b> in team <b>${esc(team)}</b> is missing or wrong, and we have no valid email for them. Please enter their correct number using the button.`
    : `The National ID we have for you in team <b>${esc(team)}</b> is missing or wrong. Please enter the correct number using the button.`;
  const p = 'margin:0 0 14px;font:16px/1.7 Tahoma,Arial,sans-serif;color:#17183A';
  return `<div style="max-width:560px;margin:0 auto;padding:24px 8px">
<div dir="rtl" style="text-align:right"><p style="${p}">مرحبًا${name && !toSupervisor ? ' ' + esc(name) : ''}،</p><p style="${p}">${ar}</p><p style="${p}">${date ? `برجاء التصحيح قبل <b>${arDate(date)}</b>` : 'برجاء التصحيح في أقرب وقت'} حتى يكتمل تسجيل الفريق في ${esc(project)}.</p></div>
<p style="margin:22px 0;text-align:center"><a href="${esc(url)}" style="display:inline-block;background:#5A3FD6;color:#ffffff;text-decoration:none;font:bold 16px Tahoma,Arial,sans-serif;padding:14px 28px;border-radius:8px">تصحيح الرقم · Correct the number</a></p>
<div dir="ltr" style="text-align:left"><p style="${p}">Hello${name && !toSupervisor ? ' ' + esc(name) : ''},</p><p style="${p}">${en}</p><p style="${p}">${date ? `Please do this before <b>${enDate(date)}</b>` : 'Please do this as soon as you can'} so the team's registration in ${esc(project)} is complete.</p></div>
<p style="margin:22px 0 0;padding-top:14px;border-top:1px solid #D9D7EA;font:13px/1.7 Tahoma,Arial,sans-serif;color:#5B5E82"><span dir="rtl" style="display:block;text-align:right">هذا الرابط خاص بهذا الرقم فقط، ولا نطلب كلمة سر أو صورة بطاقة. إذا لم تفتح الصفحة، افتح الرابط من نافذة خاصة (التصفح المتخفي) أو رد على هذا البريد.</span>This link is only for this number. We never ask for a password or a photo of the card. If the page does not open, use a private (incognito) window or reply to this email.<br><br>${esc(by)}<br>GIE</p></div>`;
}

export function openIdFix({ id, project, rows, onDone }) {
  document.querySelector('.compose')?.remove();
  const left = rows.filter(r => r.fix && r.fix.status !== 'fixed'), list = left.filter(canReach), none = left.length - list.length;
  const again = list.filter(r => r.fix.status === 'sent').length, by = session()?.name || session()?.email || '';
  const el = document.createElement('div');
  el.className = 'compose'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'fx-t');
  const first = list[0], sample = first && { name: first.name, team: first.team, url: '#', toSupervisor: !good(first.email) && first.who !== 'Supervisor' };
  el.innerHTML = `<div class="dw-veil" data-x></div><form class="cm-panel" novalidate>
    <header><h2 id="fx-t">Send email</h2><button class="ghost" type="button" data-x>Close</button></header>
    ${list.length ? `<p class="fx-line"><b>${list.length}</b> ${list.length === 1 ? 'person gets' : 'people get'} their own email with a private link. The supervisor is in copy.${again ? ` ${again} of them already got one, so this is a reminder with the same link.` : ''}${none ? ` ${none} ${none === 1 ? 'has' : 'have'} no valid email, and neither does the supervisor: call them.` : ''}</p>
    <div class="cm-row fx-date"><label for="fx-d">Deadline</label><input id="fx-d" type="date" min="${new Date().toISOString().slice(0, 10)}"></div><p class="fine">Optional. Leave it empty and the email says “as soon as you can”.</p>
    <iframe class="cm-frame fx-prev" id="fx-p" title="How the email looks" sandbox=""></iframe>` : `<p class="fx-line">${left.length ? 'Nobody in this list has a valid email, and neither do their supervisors. Call them instead.' : 'Everybody in this list has corrected their number.'}</p>`}
    <footer><p class="err" id="fx-e" role="alert"></p>${list.length ? `<button class="primary" type="submit" id="fx-s">Send ${list.length} ${list.length === 1 ? 'email' : 'emails'} from my Gmail</button>` : ''}</footer></form>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  const $ = s => el.querySelector(s);
  let busy = false;
  const draw = () => { if ($('#fx-p')) $('#fx-p').srcdoc = fixEmail({ project, person: sample, by, date: $('#fx-d').value }); };
  draw(); $('#fx-d')?.addEventListener('change', draw);
  el.addEventListener('click', e => { if (e.target.closest('[data-x]') && !busy) { el.classList.remove('on'); setTimeout(() => el.remove(), 250); } });
  el.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy || !list.length) return;
    const btn = $('#fx-s'), err = $('#fx-e'), date = $('#fx-d').value, label = btn.textContent;
    busy = true; btn.disabled = true; err.textContent = ''; btn.textContent = 'Preparing the links…';
    const sent = []; let stop = '', note = '';
    try {
      await askGoogle();                                        // the web version asks Google here, on the press
      const people = await idfixPrepare(id, list.map(r => r.fixKey));
      for (const x of people) {
        btn.textContent = `Sending ${sent.length + 1} of ${people.length}…`;
        try { await sendHtmlEmail({ to: [x.to], cc: x.cc ? [x.cc] : [], subject: fixSubject(project), html: fixEmail({ project, person: x, by, date }) }); sent.push(x.key); }
        catch (x2) { stop = x2.message; break; }                 // Gmail's daily limit, for example: the rest stay "Not sent"
      }
      if (sent.length) {
        btn.textContent = 'Saving…';
        const save = () => idfixSent(id, sent);
        try { const r = await save().catch(save); if (r.review === false) note = ' Generate the filtration sheet to get the “National ID review” tab.'; }
        catch (x3) { stop ||= `The emails were sent, but MARSAD could not save it: ${x3.message}`; }
      }
    } catch (x) { stop = x.message; }
    busy = false;
    if (sent.length) { onDone?.(sent); document.body.append(el); } // the refreshed list opens on top: bring "Sent" back in front
    if (stop && !sent.length) { err.textContent = stop; btn.disabled = false; btn.textContent = label; return; }
    el.querySelector('form').innerHTML = `<header><h2>Sent</h2><button class="ghost" type="button" data-x>Close</button></header><p class="fx-line">${sent.length} ${sent.length === 1 ? 'email' : 'emails'} sent from your Gmail.${esc(note)}</p>${stop ? `<p class="err">It stopped before the end: ${esc(stop)}</p>` : ''}`;
  });
}
