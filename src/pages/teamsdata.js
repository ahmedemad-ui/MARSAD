// "Teams data & passports" (Arab FinTech Challenge, More details): who still has to fill the form, whose passport needs a fix,
// and the two emails that carry the form's link. Always from the signed-in coordinator's Gmail, after they see the email.
import { teamsData, teamsDataSent } from '../lib/api.js';
import { askGoogle, sendHtmlEmail } from './mail.js';
import { esc, num } from './ui.js';
import { session } from '../lib/auth.js';

const arDate = d => new Date(d + 'T12:00').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
const enDate = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const editionOf = (year, first = 2023) => `${ord(year - first + 1)} Edition ${year}`;
const seasonYear = done => done ? +String(done).slice(0, 4) : new Date().getFullYear() + (new Date().getMonth() >= 9 ? 1 : 0);

// The sheet writes what is wrong in English; the email says it in both languages.
const AR = [[/^Passport name is not complete/, 'الاسم كما في جواز السفر غير كامل'], [/^Passport name must/, 'يجب كتابة الاسم كما في جواز السفر بحروف إنجليزية'], [/^Name and passport/, 'الاسم المكتوب مختلف عن الاسم في جواز السفر'],
  [/^Passport number/, 'رقم جواز السفر يبدو غير صحيح'], [/^Same passport/, 'رقم جواز السفر نفسه مسجل لشخص آخر'], [/^Passport expiry/, 'تاريخ انتهاء جواز السفر غير موجود'], [/^Passport expires/, 'جواز السفر ينتهي قريبًا ويحتاج إلى تجديد'],
  [/^Passport scan/, 'صورة جواز السفر غير مرفوعة'], [/^Visa photo/, 'الصورة الشخصية للتأشيرة غير مرفوعة'], [/^Email/, 'البريد الإلكتروني غير صحيح'], [/^Mobile/, 'رقم الموبايل غير صحيح أو بدون كود الدولة'],
  [/^English idea/, 'وصف الفكرة بالإنجليزية غير مكتوب بالإنجليزية'], [/^Arabic idea/, 'وصف الفكرة بالعربية غير مكتوب بالعربية'], [/^Team logo/, 'لوجو الفريق غير مرفوع'], [/^Team group/, 'صورة الفريق غير مرفوعة']];
export const arabicOf = t => (AR.find(([re]) => re.test(t)) || [])[1] || t;

export const teamsSubject = (kind, year) => kind === 'fix' ? `Arab FinTech Challenge ${year}: please correct your data · برجاء تصحيح بياناتك` : `Arab FinTech Challenge ${year}: your team's data · بيانات فريقك`;
export function teamsEmail({ kind, row, form, by, date = '', year }) {
  const p = 'margin:0 0 14px;font:16px/1.7 Tahoma,Arial,sans-serif;color:#0B1F3A', li = 'margin:0 0 6px;font:16px/1.6 Tahoma,Arial,sans-serif;color:#0B1F3A';
  const list = f => `<ul style="margin:0 0 16px;padding:0 22px">${f.map(x => `<li style="${li}">${esc(x)}</li>`).join('')}</ul>`, fix = kind === 'fix', name = fix ? row.name : row.team;
  const ar = fix ? `<p style="${p}">مرحبًا ${esc(name)}،</p><p style="${p}">راجعنا بيانات فريق <b>${esc(row.team)}</b>، ووجدنا في بياناتك ما يحتاج إلى تصحيح:</p>${list(row.what.map(arabicOf))}<p style="${p}">نرجو ملء النموذج مرة أخرى كاملًا لكل الفريق ${date ? `قبل <b>${arDate(date)}</b>` : 'في أقرب وقت'}. نعتمد آخر إجابة فقط.</p>`
    : `<p style="${p}">مرحبًا فريق <b>${esc(name)}</b>،</p><p style="${p}">نحتاج إلى بيانات الفريق لتجهيز السفر والتأشيرات والمواد الخاصة بالنهائيات. نرجو ملء النموذج مرة واحدة عن الفريق كله ${date ? `قبل <b>${arDate(date)}</b>` : 'في أقرب وقت'}.</p><p style="${p}">جهّزوا قبل البدء:</p>${list(['وصف الفكرة بالعربية والإنجليزية', 'لوجو الفريق وصورة جماعية', 'لكل عضو: صورة جواز السفر، ورقمه، وتاريخ انتهائه', 'لكل عضو: صورة شخصية بخلفية بيضاء للتأشيرة'])}`;
  const en = fix ? `<p style="${p}">Hello ${esc(name)},</p><p style="${p}">We checked the data of team <b>${esc(row.team)}</b> and something in yours needs a correction:</p>${list(row.what)}<p style="${p}">Please fill in the whole form again for the team ${date ? `before <b>${enDate(date)}</b>` : 'as soon as you can'}. Only the latest answer counts.</p>`
    : `<p style="${p}">Hello team <b>${esc(name)}</b>,</p><p style="${p}">We need your team's data to prepare travel, visas and your material for the finals. Please fill in the form once for the whole team ${date ? `before <b>${enDate(date)}</b>` : 'as soon as you can'}.</p><p style="${p}">Have these ready before you start:</p>${list(['Your idea in Arabic and in English', 'Team logo and a group photo', 'For each member: passport scan, number and expiry date', 'For each member: a photo on a white background for the visa'])}`;
  return `<div style="max-width:600px;margin:0 auto">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#082344;border-radius:10px 10px 0 0"><tr><td style="padding:26px 28px"><div style="font:bold 13px Tahoma,Arial,sans-serif;letter-spacing:1px;color:#ffffff">ARAB FINTECH CHALLENGE</div><div style="margin-top:8px;font:bold 27px Arial,sans-serif;color:#74DF9F">${editionOf(year)}</div></td><td width="96" align="center" style="background:#3CC583;border-radius:0 10px 0 0;font:bold 60px Arial,sans-serif;color:#082344">${year - 2022}</td></tr></table>
<div style="padding:24px 28px;border:1px solid #DCE4ED;border-top:0;border-radius:0 0 10px 10px;background:#ffffff">
<div dir="rtl" style="text-align:right">${ar}</div>
<p style="margin:22px 0;text-align:center"><a href="${esc(form)}" style="display:inline-block;background:#082344;color:#ffffff;text-decoration:none;font:bold 16px Tahoma,Arial,sans-serif;padding:14px 30px;border-radius:8px">افتح النموذج · Open the form</a></p>
<div dir="ltr" style="text-align:left">${en}</div>
<p style="margin:20px 0 0;padding-top:14px;border-top:1px solid #DCE4ED;font:13px/1.7 Tahoma,Arial,sans-serif;color:#5B6B80">The form asks you to sign in with a Google account, because it has files to upload. We never ask for a password by email.<span dir="rtl" style="display:block;text-align:right">النموذج يطلب تسجيل الدخول بحساب Google لأن فيه ملفات للرفع. لا نطلب كلمة سر أبدًا في البريد.</span></p>
<p style="margin:14px 0 0;font:14px/1.6 Tahoma,Arial,sans-serif;color:#0B1F3A">${esc(by)}<br>Arab FinTech Challenge</p></div></div>`;
}

const sentTag = x => x.sent ? `<span class="fix-tag sent">Sent${x.times > 1 ? ` ${x.times} times` : ''}</span><small class="fix-on">${esc(x.sent)}</small>` : '<span class="fix-tag none">Not sent</span>';
export function teamsCardBody(d) {
  if (!d) return '<p class="fine">Reading the answers…</p>';
  if (d.error) return `<p class="err">✕ ${esc(d.error)}</p>`;
  if (!d.form || !d.sheet) return '<p class="of">Add the form link and its answers sheet link in Settings → Arab FinTech → Teams data form.</p>';
  const can = d.fix.filter(x => x.to);
  return `<div class="td-nums"><div><span class="big">${num(d.answered)}</span><span class="of">teams answered</span></div><div><span class="big ${d.waiting.length ? 'warn' : ''}">${num(d.waiting.length)}</span><span class="of">teams still to answer</span></div><div><span class="big good">${num(d.ready)}</span><span class="of">people ready to travel</span></div><div><span class="big ${d.fix.length ? 'warn' : ''}">${num(d.fix.length)}</span><span class="of">people with something to fix</span></div></div>
    <p class="fil-actions td-act"><button class="primary" type="button" data-td="form" ${d.waiting.length ? '' : 'disabled'}>Send the form</button><button class="ghost" type="button" data-td="fix" ${can.length ? '' : 'disabled'}>Ask for corrections</button><a class="ghost td-link" href="${esc(d.sheet)}" target="_blank" rel="noopener">Open the answers</a>${d.travel ? `<button class="ghost" type="button" data-td-travel ${d.answered ? '' : 'disabled'}>Update flights &amp; rooms</button><a class="ghost td-link" href="${esc(d.travel)}" target="_blank" rel="noopener">Open flights &amp; rooms</a>` : ''}<span class="updated" id="td-st" role="status"></span></p>
    ${d.notYet ? `<p class="of">Ready for ${d.notYet}. The teams of ${d.notYet} appear here after their filtration sheet is made.</p>` : ''}
    ${d.fix.length ? `<h4 class="td-h">Something to fix</h4><ul class="td-list">${d.fix.map(x => `<li><div><b>${esc(x.name || x.who + ' member')}</b> <span class="of">${esc(x.team)}</span>${x.what.map(esc).join(' · ')}${x.to ? '' : ' · No valid email, call them'}</div><div class="td-tag">${sentTag(x)}</div></li>`).join('')}</ul>` : ''}
    ${d.waiting.length ? `<h4 class="td-h">Still to answer</h4><ul class="td-list">${d.waiting.map(x => `<li><div><b>${esc(x.team)}</b></div><div class="td-tag">${sentTag(x)}</div></li>`).join('')}</ul>` : ''}
    ${d.noMail.length ? `<p class="fine">No valid email, call them: ${d.noMail.map(esc).join(' · ')}</p>` : ''}`;
}

export function openTeamsMail({ id, kind, data, done = '', onDone }) {
  document.querySelector('.compose')?.remove();
  const all = kind === 'fix' ? data.fix.filter(x => x.to) : data.waiting, year = seasonYear(done), by = session()?.name || session()?.email || '', el = document.createElement('div');
  el.className = 'compose'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'td-t');
  el.innerHTML = `<div class="dw-veil" data-x></div><form class="cm-panel" novalidate><header><h2 id="td-t">${kind === 'fix' ? 'Ask for corrections' : 'Send the form'}</h2><button class="ghost" type="button" data-x>Close</button></header>
    <p class="fx-line">${kind === 'fix' ? 'Each person gets their own email with what to correct. Their teammate is in copy.' : 'Each team gets one email. All its members are in copy.'} Untick anyone who should not get it.</p>
    <ul class="td-pick">${all.map((x, i) => `<li><label class="check"><input type="checkbox" value="${i}" checked> ${esc(kind === 'fix' ? `${x.name} · ${x.team}` : x.team)}${x.sent ? ` <span>already sent ${esc(x.sent)}</span>` : ''}</label></li>`).join('')}</ul>
    <div class="cm-row fx-date"><label for="td-d">Deadline</label><input id="td-d" type="date" min="${new Date().toISOString().slice(0, 10)}"></div><p class="fine">Optional. Leave it empty and the email says “as soon as you can”.</p>
    <iframe class="cm-frame fx-prev" id="td-p" title="How the email looks" sandbox=""></iframe>
    <footer><p class="err" id="td-e" role="alert"></p><button class="primary" type="submit" id="td-s"></button></footer></form>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  const $ = s => el.querySelector(s), picked = () => [...el.querySelectorAll('.td-pick input:checked')].map(i => all[+i.value]); let busy = false;
  const mail = row => teamsEmail({ kind, row, form: data.form, by, date: $('#td-d').value, year });
  const draw = () => { const l = picked(), b = $('#td-s'); b.disabled = !l.length; b.textContent = `Send ${l.length} ${l.length === 1 ? 'email' : 'emails'} from my Gmail`; $('#td-p').srcdoc = mail(l[0] || all[0]); };
  draw(); el.addEventListener('change', draw);
  el.addEventListener('click', e => { if (e.target.closest('[data-x]') && !busy) { el.classList.remove('on'); setTimeout(() => el.remove(), 250); } });
  $('form').addEventListener('submit', async e => {
    e.preventDefault(); const list = picked(); if (busy || !list.length) return;
    const btn = $('#td-s'), sent = []; let stop = ''; busy = true; btn.disabled = true; $('#td-e').textContent = '';
    try {
      await askGoogle();
      for (const x of list) {
        btn.textContent = `Sending ${sent.length + 1} of ${list.length}…`;
        try { await sendHtmlEmail({ to: [x.to], cc: x.cc, subject: teamsSubject(kind, year), html: mail(x) }); sent.push({ key: x.key, team: x.team }); }
        catch (x2) { stop = x2.message; break; }
      }
      if (sent.length) { btn.textContent = 'Saving…'; const save = () => teamsDataSent(id, kind, sent); try { await save().catch(save); } catch (x3) { stop ||= `The emails were sent, but MARSAD could not save it: ${x3.message}`; } }
    } catch (x) { stop = x.message; }
    busy = false; if (sent.length) onDone?.();
    if (stop && !sent.length) { $('#td-e').textContent = stop; draw(); return; }
    $('form').innerHTML = `<header><h2>Sent</h2><button class="ghost" type="button" data-x>Close</button></header><p class="fx-line">${sent.length} ${sent.length === 1 ? 'email' : 'emails'} sent from your Gmail.</p>${stop ? `<p class="err">It stopped before the end: ${esc(stop)}</p>` : ''}`;
  });
}
