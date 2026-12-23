// The emails of the finals (Arab FinTech Challenge, More details): qualified + form, online session, program and travel, presentation,
// flight ticket, thank you + feedback form. English only. The coordinator edits the text here; the last text is saved for everybody.
//   [team name] · [year] · [what we cover] · [form link] · [survey link] are filled by MARSAD. Any other [ ] must be filled before the email can go to a team.
//   "Words: https://…" alone on a line becomes a button · "- " a list · "1. " a numbered list · a short line ending with ":" a heading.
// Sent from the signed-in coordinator's Gmail. The recipients are the teams that passed filtration: all of them, or one from the list. A ticket PDF goes straight from the computer to Gmail; MARSAD never keeps it.
import { teamsDataSent, teamsMailSave } from '../lib/api.js';
import { askGoogle, sendHtmlEmail } from './mail.js';
import { esc, num } from './ui.js';
import { session } from '../lib/auth.js';
import { mailShell, mailButton, mailP, mailList, seasonYear } from './teamsdata.js';

export const FINALS = [
  { kind: 'win', name: 'You qualified, and the form', when: 'After End filter', subject: 'Congratulations! Your team is in the finals', text: `Hello team [team name],

Congratulations! Your team has qualified for the finals of the Arab FinTech Challenge [year], in [place], from [date] to [date].

To complete your participation, please fill in the team data form once for the whole team before [deadline].

Open the form: [form link]

Have these ready before you start:
- Your idea in Arabic and in English
- Team logo and a group photo
- For each member: passport scan, number and expiry date
- For each member: a photo on a white background for the visa

Please reply to this email with a WhatsApp number for your team.

[what we cover]` },
  { kind: 'online', name: 'Online session', when: 'A week before the session', subject: 'You are invited: online orientation session', text: `Hello team [team name],

You are invited to the online orientation session. We will explain how the finals and the judging work, and answer your questions. At least one member of each team must attend.

- Date: [date]
- Time: [from] to [to], Cairo time

Join the session: [meeting link]` },
  { kind: 'program', name: 'Program, travel and hotel', when: 'When the hotel and flights are confirmed', subject: 'The finals: program, travel and hotel', text: `Hello team [team name],

Here is everything about the finals in [place]. Please read it all before you travel.

Program:
- [date]: arrival and hotel check-in
- [date]: booth exhibition, then pitching to the judges from [time] to [time] in [hall]
- [date]: booth exhibition, then the closing ceremony and the winners
- [date]: check-out and return

Travel:
- Your team receives its flight booking in a separate email
- We meet you at the airport and take you to the hotel
- On the way back, the car is at the hotel 3 hours before your flight
- Visa: carry [$100] in cash if you need a visa on arrival, and keep the receipt so we can refund you

Hotel:
- [hotel name], from [date] to [date], [minutes] from the venue

What we cover:
- Covered: transfers between the airport, hotel and venue, and daily breakfast at the hotel
- Not covered: personal trips, and lunch or dinner outside the program

Before you come:
- Dress code: smart casual or semi-formal
- Each team has a booth with its country's flag, its name and a screen
- Every member must register to receive an entry code

Register for the event: [registration link]` },
  { kind: 'pitch', name: 'Presentation rules and slides', when: 'Two weeks before travel', subject: 'Your presentation: slides, files and time', text: `Hello team [team name],

Please use the official slides in your presentation.

Download the slides: [slides link]

The slides:
1. First slide: exactly as it is, no changes
2. Second slide: write your presentation title only
3. Third slide: add your team name and logo only
4. Last slide: exactly as it is, no changes

Your own content goes between the third slide and the last one.

Files we need:
1. Your presentation in high quality (PowerPoint)
2. The same presentation in low quality, with a very small size (PowerPoint)
3. A low-quality MP4 video of the presentation, for the screen in your booth

Bring two USB flash drives, 32 GB or smaller each, with all three files on both.

Name your files: Team Name - Country. For example: Team Name - Egypt.

Please upload the three files before [deadline].

Upload your files: [upload link]

Time:
- 5 minutes to present, with an alert one minute before the end and another when time is up
- 3 minutes for the judges' questions` },
  { kind: 'ticket', name: 'Flight ticket', when: 'When the tickets are booked, one team at a time', subject: 'Your flight booking for the finals', text: `Hello team [team name],

Your flight booking for the finals of the Arab FinTech Challenge [year] is attached to this email as a PDF.

Please check it today:
- Each name is written exactly as in the passport
- The dates, times and airports are right
- The baggage allowance

If anything is wrong, reply to this email right away so we can correct it.

On the day you travel:
- Be at the airport 3 hours before your flight
- Carry your passport and a copy of this ticket
- We meet you when you arrive and take you to the hotel

Have a safe trip!` },
  { kind: 'thanks', name: 'Thank you, and the feedback form', when: 'After the finals', subject: 'Thank you for being part of the Arab FinTech Challenge', text: `Hello team [team name],

Thank you for taking part in the Arab FinTech Challenge [year]. Your ideas, energy and hard work made this edition.

Congratulations to the winners. Every project on that stage earned its place there, and we look forward to seeing where you take yours.

Please tell us how it was for you. The form takes about three minutes, and your answers shape the next edition.

Give your feedback: [survey link]

We hope to see you again.` }
];

const URL_ = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]]/g;
const inline = t => { let o = '', at = 0; for (const m of t.matchAll(URL_)) { o += esc(t.slice(at, m.index)) + `<a href="${esc(m[0])}" style="color:#0B6B43">${esc(m[0])}</a>`; at = m.index + m[0].length; } return o + esc(t.slice(at)); };
export const fill = (t, v) => String(t).replace(/\[([^\]\n]+)\]/g, (m, k) => v[k.trim().toLowerCase()] || m);
export const missing = t => [...new Set(String(t).match(/\[[^\]\n]+\]/g) || [])];
export function textHtml(text) {
  const out = []; let list = null, para = [];
  const flush = () => { if (para.length) out.push(mailP(para.join('<br>'))); para = []; if (list) out.push(mailList(list.items, list.tag)); list = null; };
  for (const raw of String(text).split('\n')) {
    const l = raw.trim(), b = l.match(/^[-•*]\s+(.+)/), n = l.match(/^\d+[.)]\s+(.+)/), btn = l.match(/^([^:[\]]{2,60}):\s*(https?:\/\/\S+)$/);
    if (!l) { flush(); continue; }
    if (b || n) { const tag = b ? 'ul' : 'ol'; if (para.length || (list && list.tag !== tag)) flush(); (list ||= { tag, items: [] }).items.push(inline((b || n)[1])); continue; }
    if (list) flush();
    if (btn) { flush(); out.push(mailButton(btn[2], btn[1])); continue; }
    if (/^[^.!?]{2,60}:$/.test(l)) { flush(); out.push(mailP(`<b>${esc(l.slice(0, -1))}</b>`)); continue; }
    para.push(inline(l));
  }
  flush(); return out.join('');
}

// Somebody whose email is wrong or missing: the mobile opens WhatsApp, and the teammates' addresses are there as a second way.
const wa = t => { let n = String(t).replace(/[^\d+]/g, '').replace(/^00/, '+'); n = n.startsWith('+') ? n.slice(1) : /^01\d{9}$/.test(n) ? '2' + n : ''; return /^\d{9,15}$/.test(n) ? `https://wa.me/${n}` : ''; };
export const badHtml = x => `<ul class="tm-bad">${x.bad.map(b => { const u = wa(b.phone); return `<li><b>${esc(b.name)}</b> <span>${esc(x.team)}</span><br>${esc(b.why)}${b.email ? `: ${esc(b.email)}` : ''}<br>${b.phone ? `Mobile: ${u ? `<a href="${u}" target="_blank" rel="noopener">${esc(b.phone)}</a>` : esc(b.phone)}` : 'No mobile written'}${x.to.filter(e => e !== b.email).length ? ` · Teammate: ${x.to.filter(e => e !== b.email).map(esc).join(', ')}` : ' · No other email in this team'}</li>`; }).join('')}</ul>`;

export function mailsCardBody(d) {
  if (!d) return '<p class="fine">Reading the teams…</p>';
  if (d.error) return `<p class="err">✕ ${esc(d.error)}</p>`;
  const line = f => { const l = (d.teams || []).filter(x => x.to.length), s = l.filter(x => x.sent?.[f.kind]).length, w = 'teams'; return !s ? 'Not sent' : s === l.length ? `Sent to all ${num(s)} ${w}` : `Sent to ${num(s)} of ${num(l.length)} ${w}`; };
  const off = (d.teams || []).filter(x => x.bad.length);
  return `<ol class="td-list tm-list">${FINALS.map((f, i) => `<li><div><b>${i + 1}. ${esc(f.name)}</b><span class="of">${esc(f.when)}</span></div><div class="td-tag"><span class="of">${line(f)}</span><button class="ghost" type="button" data-tm="${f.kind}">Open</button></div></li>`).join('')}</ol>
    ${d.notYet ? `<p class="fine">You can prepare the texts now. Sending opens when the teams of ${d.notYet} pass filtration.</p>` : ''}
    ${off.length ? `<h4 class="td-h">People to reach by phone</h4><p class="fine">Their email is wrong or missing, so an email may not reach them. The rest of the team still gets it.</p>${off.map(badHtml).join('')}` : ''}`;
}

const MAX_PDF = 3 * 1024 * 1024; // all the PDFs of one email: Gmail takes this size in one request
// We pay for one traveler of each team, two for a team from Egypt; the form still asks for two people, because the second one replaces the first
// when he cannot travel (Ahmed, Dec 23). Each team reads its own rule only: this sentence is written per team and cannot be left out of the email.
export const travelers = x => (/egypt|مصر/i.test(x.country || '') ? 2 : 1);
export const covered = x => (travelers(x) === 2 ? 'We cover the flight tickets and hotel for two members of your team.'
  : 'We cover the flight ticket and hotel for one member of your team only. Please fill in the data of both members anyway: if the first one cannot travel, the second can go instead.');
const COVER = '[what we cover]';
const latin = s => String(s).normalize('NFKD').replace(/[^A-Za-z0-9 _-]+/g, '').trim().slice(0, 50) || 'Ticket';
async function readPdf(f) {
  const b = new Uint8Array(await f.arrayBuffer()); if (String.fromCharCode(...b.slice(0, 5)) !== '%PDF-') throw new Error(`“${f.name}” is not a PDF.`);
  let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s);
}

export function openFinalsMail({ id, kind, data, done = '', onDone }) {
  document.querySelector('.compose')?.remove();
  const F = FINALS.find(f => f.kind === kind), ticket = kind === 'ticket', all = data.teams || [], year = data.notYet || seasonYear(done), me = session()?.email || '', by = session()?.name || me, el = document.createElement('div');
  const first = { subject: F.subject, text: F.text }, saved = { ...first, ...(data.mails?.[kind] || {}) }; let files = [], one = null;
  el.className = 'compose'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'tm-t');
  el.innerHTML = `<div class="dw-veil" data-x></div><form class="cm-panel tm-panel" novalidate><header><h2 id="tm-t">${esc(F.name)}</h2><button class="ghost" type="button" data-x>Close</button></header>
    <div class="cm-row tm-to"><label for="tm-w">Send to</label><select id="tm-w">${ticket ? '<option value="">Choose a team</option>' : `<option value="all">All the teams that passed (${num(all.filter(x => x.to.length).length)})</option>`}${all.map((x, i) => `<option value="${i}">${esc(x.team)}${x.sent?.[kind] ? ' · already sent' : ''}</option>`).join('')}</select></div>
    <div id="tm-who"></div>
    <div class="cm-row tm-sub"><label for="tm-s">Subject</label><input id="tm-s" maxlength="200" value="${esc(saved.subject)}"></div>
    <label class="tm-lab" for="tm-m">Text</label><textarea id="tm-m" rows="13" dir="auto">${esc(saved.text)}</textarea>
    <p class="fine">MARSAD fills [team name]${kind === 'win' ? ' and [form link], and writes [what we cover] for each team: one member, or two for a team from Egypt' : kind === 'thanks' ? ' and [survey link]' : ''}. Write the rest of the [ ] yourself. A line like “Download the slides: https://…” becomes a button.</p>
    <p class="fil-actions td-act"><button class="ghost" type="button" id="tm-save">Save the text</button><button class="ghost" type="button" id="tm-first">Back to the first text</button><button class="ghost" type="button" id="tm-test">Send a test to me</button><span class="updated" id="tm-st" role="status"></span></p>
    <h3 class="td-h">How it looks</h3><iframe class="cm-frame fx-prev" id="tm-p" title="How the email looks" sandbox=""></iframe>
    <footer><p class="err" id="tm-e" role="alert"></p><button class="primary" type="submit" id="tm-go"></button></footer></form>`;
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  const $ = s => el.querySelector(s); let busy = false, base = saved.subject + '\n' + saved.text;
  // Who gets it: all the teams (untick one to leave it out), or one team with the addresses of all its members.
  const who = () => {
    const v = $('#tm-w').value, tag = x => { const t = x.sent?.[kind]; return (kind === 'win' ? ` <span>${x.country ? `${esc(x.country)}, we cover ${travelers(x)}` : 'No country in the sheet: we cover 1'}</span>` : '') + (t ? ` <span>already sent ${esc(t.on)}</span>` : ''); }; files = []; one = v === 'all' || v === '' ? null : all[+v];
    $('#tm-who').innerHTML = !all.length ? `<p class="fine">${data.notYet ? `The teams of ${data.notYet} appear here after they pass filtration.` : 'No team passed filtration yet.'}</p>`
      : one ? `<div class="tm-one"><ul>${one.to.map(e => `<li>${esc(e)}</li>`).join('') || '<li>No valid email in this team</li>'}</ul>${tag(one)}${ticket && one.to.length ? '<label class="ghost tm-file"><input type="file" accept="application/pdf,.pdf" multiple id="tm-f"><em>Attach the tickets (PDF)</em></label>' : ''}</div>${one.bad.length ? badHtml(one) : ''}`
      : v === 'all' ? `<ul class="td-pick tm-pick">${all.map((x, i) => `<li><label class="check"><input type="checkbox" value="${i}" ${x.sent?.[kind] || !x.to.length ? '' : 'checked'} ${x.to.length ? '' : 'disabled'}> ${esc(x.team)}${tag(x)}${x.bad.length ? ` <span class="warn">${num(x.bad.length)} wrong ${x.bad.length === 1 ? 'email' : 'emails'}</span>` : ''}</label></li>`).join('')}</ul><p class="fine">Each team gets its own email, sent to all its members.</p>`
      : '<p class="fine">Choose the team, then attach its tickets: one PDF or more.</p>';
  };
  const picked = () => one ? (!one.to.length || (ticket && !files.length) ? [] : [{ ...one, files }]) : [...el.querySelectorAll('.tm-pick input:checked')].map(i => all[+i.value]);
  const vals = x => ({ 'team name': x.team, year: String(year), 'what we cover': covered(x), 'form link': data.form, 'survey link': data.survey });
  const make = x => { const v = vals(x), t = fill($('#tm-m').value, v); return { subject: `${fill($('#tm-s').value.trim(), v)} · Arab FinTech Challenge ${year}`.replace(/(Arab FinTech Challenge) · \1/, '$1'), html: mailShell(textHtml(t), year, by), left: [...(kind === 'win' && !$('#tm-m').value.toLowerCase().includes(COVER) ? [COVER] : []), ...missing(fill($('#tm-s').value, v) + '\n' + t)] }; };
  const sample = () => one || all[0] || { team: 'Sample Team' };
  const draw = () => {
    const l = picked(), b = $('#tm-go'), x = l[0] || sample(), m = make(x); $('#tm-p').srcdoc = m.html;
    b.disabled = busy || !l.length || !!m.left.length || !$('#tm-s').value.trim(); b.textContent = `Send ${l.length} ${l.length === 1 ? 'email' : 'emails'} from my Gmail`;
    if (!busy) $('#tm-e').textContent = m.left.length ? `Still to write: ${m.left.join(' ')}` : '';
  };
  const dirty = () => $('#tm-s').value + '\n' + $('#tm-m').value !== base;
  const store = async () => { if (!dirty()) return; const s = $('#tm-s').value.trim(), t = $('#tm-m').value.trim(), same = s === first.subject && t === first.text; await teamsMailSave(id, kind, same ? '' : s, same ? '' : t); base = $('#tm-s').value + '\n' + $('#tm-m').value; (data.mails ||= {})[kind] = same ? undefined : { subject: s, text: t }; };
  const close = () => { el.classList.remove('on'); setTimeout(() => el.remove(), 250); };
  const say = t => { $('#tm-st').textContent = t; };
  who(); draw(); $('form').addEventListener('input', e => { if (e.target.id === 'tm-m' || e.target.id === 'tm-s') draw(); });
  el.addEventListener('change', async e => {
    if (e.target.id === 'tm-w') { who(); return draw(); }
    if (e.target.id !== 'tm-f') return draw();
    const lab = e.target.parentElement.querySelector('em'), list = [...e.target.files], team = one; files = []; lab.textContent = 'Attach the tickets (PDF)'; draw();
    try {
      if (list.reduce((n, f) => n + f.size, 0) > MAX_PDF) throw new Error('The PDFs are bigger than 3 MB together. Make them smaller first.');
      const b = await Promise.all(list.map(readPdf)); if (one !== team) return; // another team was chosen meanwhile
      files = b.map((base64, n) => ({ name: `Ticket ${b.length > 1 ? n + 1 + ' ' : ''}- ${latin(team.team)}.pdf`, base64 }));
      if (list.length) lab.textContent = list.map(f => f.name).join(' · '); draw();
    } catch (x) { e.target.value = ''; draw(); $('#tm-e').textContent = x.message; }
  });
  el.addEventListener('click', e => {
    if (!e.target.closest('[data-x]') || busy) return;
    if ($('#tm-m') && dirty() && !$('.tm-ask')) { const a = document.createElement('p'); a.className = 'fil-box tm-ask'; a.innerHTML = 'Save the text before closing? <button class="primary" type="button" data-keep>Save</button> <button class="ghost" type="button" data-drop>Close without saving</button>'; $('header').after(a); a.scrollIntoView({ block: 'nearest' });
      a.querySelector('[data-keep]').onclick = () => store().then(close).catch(x => { $('#tm-e').textContent = x.message; }); a.querySelector('[data-drop]').onclick = close; return; }
    if (!$('.tm-ask')) close();
  });
  $('#tm-save').onclick = () => { say('Saving…'); store().then(() => say('✓ Saved')).catch(x => say('✕ ' + x.message)); };
  $('#tm-first').onclick = () => { $('#tm-s').value = first.subject; $('#tm-m').value = first.text; draw(); say('The first text is back. Press Save to keep it.'); };
  $('#tm-test').onclick = async () => { const x = picked()[0] || sample(), m = make(x), b = $('#tm-test'); b.disabled = true; say('Sending…'); try { await askGoogle(); await sendHtmlEmail({ to: [me], subject: '[Test] ' + m.subject, html: m.html, files: x.files || [] }); say(`✓ Sent to ${me}`); } catch (y) { say('✕ ' + y.message); } b.disabled = false; };
  $('form').addEventListener('submit', async e => {
    e.preventDefault(); const list = picked(); if (busy || !list.length || $('#tm-go').disabled) return;
    const btn = $('#tm-go'), sent = []; let stop = ''; busy = true; btn.disabled = true; $('#tm-e').textContent = '';
    try {
      await askGoogle(); await store();
      for (const x of list) {
        btn.textContent = `Sending ${sent.length + 1} of ${list.length}…`; const m = make(x);
        try { await sendHtmlEmail({ to: x.to, subject: m.subject, html: m.html, files: x.files || [] }); sent.push({ key: x.key, team: x.team }); } catch (y) { stop = y.message; break; }
      }
      if (sent.length) { btn.textContent = 'Saving…'; const save = () => teamsDataSent(id, kind, sent); try { await save().catch(save); } catch (y) { stop ||= `The emails were sent, but MARSAD could not save it: ${y.message}`; } }
    } catch (x) { stop = x.message; }
    busy = false; if (sent.length) onDone?.();
    if (stop && !sent.length) { draw(); $('#tm-e').textContent = stop; return; }
    $('form').innerHTML = `<header><h2>Sent</h2><button class="ghost" type="button" data-x>Close</button></header><p class="fx-line">${sent.length} ${sent.length === 1 ? 'email' : 'emails'} sent from your Gmail.</p>${stop ? `<p class="err">It stopped before the end: ${esc(stop)}</p>` : ''}${ticket ? '<p class="fil-btns"><button class="primary" type="button" id="tm-next">Next team</button></p>' : ''}`;
    const nx = $('#tm-next'); if (nx) nx.onclick = () => { for (const x of sent) { const t = all.find(q => q.key === x.key); if (t) (t.sent ||= {})[kind] = { on: 'just now', times: 1 }; } openFinalsMail({ id, kind, data, done, onDone }); };
  });
}
