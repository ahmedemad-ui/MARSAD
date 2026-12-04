// One project's own page, in its competition theme.
// Overview = management: each card answers one question (description + takeaway), PMP-style:
// target vs actual, pace, variance, risk, next action. Every number opens the teams behind it.
// More details = the team: money (robotics only), kits and shipping, questions, follow-up lists with contacts.
// Overview-only people (e.g. senior management) never see More details — the backend doesn't send it either.
import { byId } from '../data/projects.js';
import { statusOf, targetOf } from '../lib/status.js';
import { getSettings } from '../lib/store.js';
import { getProject, peekProject, forget, getMe, markKit, getReport, confirmMatch, makePdf, visibleProjects, saveKitPlan, savePipeline } from '../lib/api.js';
import { topbar, wireTopbar, wireInfo, qcard, bar, esc, num } from './ui.js';
import { metrics, NOTES, beforeAfter, LEVEL_NAMES } from '../lib/insight.js';
import { infographic, infographicDoc, IG_CSS } from './infographic.js';
import { openDrawer, col, copyText } from './drawer.js';
import { openCompose, listTable } from './mail.js';
import { reportDoc, reportMessage, today } from '../lib/report.js';
import { session } from '../lib/auth.js';
import { showMessage, openReply } from './reply.js';
import { getAnalysis } from '../lib/api.js';

const DAY = 864e5;
const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
const fmtDay = s => new Date(s + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// Horizontal bars, one row per item; each row opens its teams when `drill` is given.
function rows(map, { last = {}, limit = 12, drill = '', sort = true } = {}) {
  const list = (sort ? Object.entries(map || {}).sort((a, b) => b[1] - a[1]) : Object.entries(map || {})).slice(0, limit);
  if (!list.length) return '<p class="ph">No registrations yet.</p>';
  const top = Math.max(...list.map(r => r[1]), ...Object.values(last), 1);
  return `<ul class="hbars">${list.map(([k, v]) => `<li${drill ? ` class="drill" tabindex="0" role="button" data-drill="${drill}" data-v="${esc(k)}" aria-label="Show ${esc(k)}"` : ''}><span class="k">${esc(k)}</span><span class="t"><i style="width:${v / top * 100}%"></i>${last[k] != null ? `<em style="left:${last[k] / top * 100}%" title="Last year ${num(last[k])}"></em>` : ''}</span><b>${num(v)}</b></li>`).join('')}</ul>`;
}

// Paid teams per day (last 21 days); each column opens that day's teams.
function daily(byDay) {
  const days = [], end = new Date(); end.setHours(0, 0, 0, 0);
  for (let i = 20; i >= 0; i--) { const d = new Date(end - i * DAY); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; days.push([k, byDay?.[k] || 0]); }
  const m = Math.max(1, ...days.map(d => d[1]));
  return `<div class="cols" role="group" aria-label="Teams per day, last 3 weeks">${days.map(([k, v]) => `<button type="button" class="drill" data-drill="day" data-v="${k}" title="${fmtDay(k)}: ${v}" aria-label="${fmtDay(k)}: ${v} teams"><i style="height:${v / m * 100}%"></i></button>`).join('')}</div>
    <p class="axis"><span>${fmtDay(days[0][0])}</span><span>Today</span></p>`;
}
const big = (v, drill, cls = '', val = '') => `<button type="button" class="big drill ${cls}" data-drill="${drill}"${val ? ` data-v="${esc(val)}"` : ''} aria-label="Show who">${v}</button>`;
// Bar against a target range: orange mark = low end, white = high end, grey = last year.
function rbar(v, lo, hi, last) {
  const max = Math.max(v, hi, last || 0, 1), at = x => Math.min(100, x / max * 100);
  return `<div class="bar rng" role="img" aria-label="${num(v)} of ${num(lo)} to ${num(hi)}"><i style="width:${at(v)}%"></i><em class="lo" style="left:${at(lo)}%" title="Low end ${num(lo)}"></em><em class="hi" style="left:${at(hi)}%" title="High end ${num(hi)}"></em>${last ? `<em class="ly" style="left:${at(last)}%" title="Last year ${num(last)}"></em>` : ''}</div>`;
}

export function renderProject(root, id) {
  const p = byId(id);
  if (!p) { location.hash = '/home'; return; }
  const st = statusOf(p), target = targetOf(p);
  let tab = 'overview', alive = true, data = {}, me = { viewer: true };
  const robo = p.kind === 'robotics', U = robo ? 'paid teams' : 'teams', UC = robo ? 'Paid teams' : 'Teams';

  root.innerHTML = topbar() + `<main class="page project th-${p.theme}">
    <header class="phead">
      <div class="art" aria-hidden="true"></div>
      <span class="logo"><img src="logos/${p.logo}" alt=""></span>
      <div class="ph-t"><h1>${esc(p.name)}</h1><p><span class="st st-${st.key}">${esc(st.label)}</span> <span class="updated" id="upd"></span></p></div>
      <button class="primary send" type="button" id="send">Send by email</button>
    </header>
    <div class="tabs">
      <div class="seg" role="tablist" id="tabs"><button role="tab" data-tab="overview" aria-selected="true">Overview</button>${p.hasFiltration ? '<button role="tab" data-tab="filtration" aria-selected="false">After filtration</button>' : ''}<button role="tab" data-tab="infographic" aria-selected="false">Infographic</button><button role="tab" data-tab="details" aria-selected="false" id="tab-details" hidden>More details</button></div>
    </div>
    <section id="view"><p class="loading">Loading…</p></section>
  </main>`;
  wireTopbar(root); wireInfo(root);

  root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; root.querySelectorAll('[data-tab]').forEach(o => o.setAttribute('aria-selected', o === b)); draw(); });

  const teams = () => data.lists?.teams || [];
  const paid = () => teams().filter(t => t.paid);
  const kitTeams = () => paid().filter(t => t.kit && t.kit !== 'Has a kit');

  // ---------- drill-downs ----------
  const baseCols = () => me.viewer ? [col.team, col.track, col.gov, col.date] : [col.team, col.supervisor, col.phone, col.email, col.org, col.track];
  // Every list can be emailed on its own: the rows on screen (after search) go into the email as a table.
  // Every list can be emailed on its own: exactly the rows on screen (after search), as a clean PDF.
  const sendList = (title, columns, desc = '') => ({ label: 'Send this list by email', run: list => {
    const cols = columns.map(c => c.key === 'shipped' ? { label: 'Shipped', text: r => r.shipped ? `Yes ${r.shippedOn || ''} ${r.shipNote || ''}`.trim() : 'Not yet' } : c).filter(c => c.key || c.text);
    const name = session()?.name || '';
    const html = reportDoc({ project: p.name, title, desc, facts: [{ v: list.length, l: "in this list" }], columns: cols, rows: list, by: session()?.email });
    openCompose({ title: `Send: ${title}`, subject: `${p.name} — ${title} · ${today()}`,
      text: reportMessage({ title, project: p.name, count: list.length, unit: 'rows', name }),
      file: () => makePdf(`${p.name} - ${title}`, html),
      note: me.viewer ? '' : 'This PDF may have names and mobiles. Send it to the team only.' });
  } });
  const contactActions = () => me.viewer ? [] : [
    { label: 'Email these', run: list => openCompose({ title: 'Email these supervisors', bcc: list.filter(r => r.email).map(r => ({ name: r.supervisor, email: r.email })), subject: `${p.name}: `, text: '' }) },
    { label: 'Copy mobiles', run: list => copyText(list.map(r => `${r.team}\t${r.supervisor}\t${r.phone}`).join('\n')).then(ok => toast(ok ? 'Copied' : 'Copy was blocked')) }
  ];
  const show = (title, desc, list, extra = {}) => { const columns = extra.columns || baseCols(); return openDrawer({ title, desc, rows: list, columns, actions: [sendList(title, columns, desc), ...(extra.actions || contactActions())], onClick: extra.onClick }); };

  const DRILLS = {
    teams: () => show(robo ? 'Paid teams' : 'Registered teams', robo ? 'Every team with an order ID.' : 'Every registered team (a team sent twice is counted once).', paid()),
    week: () => { const from = Date.now() - 7 * DAY; show('New this week', `${UC} registered in the last 7 days.`, paid().filter(t => new Date(t.date + 'T00:00') >= from)); },
    day: v => show(`Registered on ${fmtDay(v)}`, `${UC} that day.`, paid().filter(t => t.date === v)),
    track: v => show(`${v} class`, `${UC} in this class.`, paid().filter(t => t.track === v)),
    level: v => show(`${LEVEL_NAMES[v] || v} teams`, `${UC} at this level.`, paid().filter(t => t.level === v)),
    approved: () => show('Passed filtration', 'Teams in the after-filtration sheet (matched for sure).', paid().filter(t => t.stage && t.stage !== 'Registered')),
    gov: v => show(v, `${UC} from this governorate.`, paid().filter(t => t.governorate === v)),
    country: v => show(v, `${UC} from this country.`, paid().filter(t => t.country === v)),
    kitplan: v => kitPlanDrawer(v),
    pipeline: () => pipelineDrawer(),
    pending: () => show('Registered, not paid yet', 'No order ID yet — they have not finished the payment step.', teams().filter(t => !t.paid)),
    nomembers: () => show('Paid, team names not added yet', 'Call them to fill in their team members.', paid().filter(t => !t.members)),
    stage: v => { const st = data.funnel?.map(x => x.stage) || [], i = st.indexOf(v); show(i ? `Reached: ${v}` : 'All registered teams', 'Teams at this stage or further.', paid().filter(t => st.indexOf(t.stage) >= i)); },
    kit: v => kitDrawer(v === 'all' ? null : v, null),
    review: () => reviewDrawer(),
    notfound: () => { const nc = Object.keys(data.lists?.notFound?.[0]?.filtration || {}).map(k => ({ key: k, label: k, html: r => esc(r.filtration[k]), text: r => r.filtration[k] })).concat([{ key: 'reason', label: 'Why' }]);
      openDrawer({ title: 'In the filtration sheet, not found in registration', desc: 'Not counted. Check the spelling in the filtration sheet.', rows: data.lists?.notFound || [], columns: nc, actions: [sendList('Not found in registration', nc)] }); },
    kitleft: () => kitDrawer(null, false),
    kitsent: () => kitDrawer(null, true),
    questions: v => {
      const all = [...(data.lists?.questions || [])].sort((a, b) => (b.t || 0) - (a.t || 0) || (b.date || '').localeCompare(a.date || ''));
      const list = v === 'waiting' ? all.filter(q => !q.replied) : v === 'replied' ? all.filter(q => q.replied) : all;
      const short = q => { const t = [q.subject, q.message].filter(Boolean).join(' — '); return t.length > 110 ? t.slice(0, 110) + '…' : t; };
      const qc = [{ key: 'date', label: 'Date', cls: 'nowrap' }, { key: 'name', label: 'Name' }, col.email,
        { key: 'message', label: 'Message', html: r => `<span class="qmsg" dir="auto">${esc(short(r))}</span> <button class="qfull" type="button" data-full="${esc(r.id)}" title="Read the whole message" aria-label="Read the whole message">!</button>`, text: r => [r.subject, r.message].filter(Boolean).join(' — ') },
        { key: 'replied', label: 'Reply', html: r => r.replied ? `<span class="okb">✓ ${r.how === 'auto' ? 'Auto-replied' : 'Replied'}</span>${r.repliedOn ? `<small>${esc(r.repliedOn)}</small>` : ''}` : `<button class="primary sm" type="button" data-reply="${esc(r.id)}">Reply</button>`, text: r => r.replied ? (r.how === 'auto' ? 'Auto-replied' : 'Replied') : 'Waiting' }];
      const find = k => all.find(q => q.id === k);
      return openDrawer({ title: v === 'waiting' ? 'Messages waiting for a reply' : v === 'replied' ? 'Messages we answered' : 'Messages from the website', desc: 'From the Contact us form, newest first. Tap ! to read a whole message.', rows: list, columns: qc,
        actions: [sendList('Messages from the website', qc)],
        onClick: (e, shown, redraw) => {
          const f = e.target.closest('[data-full]'); if (f) return showMessage(find(f.dataset.full));
          const r = e.target.closest('[data-reply]'); if (!r) return;
          openReply(id, p.name, find(r.dataset.reply), msg => { const q = data.questions; if (q) { q.replied = (q.replied || 0) + 1; q.waiting = Math.max(0, (q.waiting || 1) - 1); } forget(id); redraw(); draw(); toast(msg); });
        } });
    }
  };

  // Uncertain matches between the after-filtration sheet and registrations: the team decides, MARSAD remembers.
  function reviewDrawer() {
    const rowsR = data.lists?.review || [];
    const det = o => Object.entries(o || {}).map(([k, v]) => `<small>${esc(k)}: <b>${esc(v || '—')}</b></small>`).join('');
    openDrawer({ title: 'Approved teams to check', desc: 'We are not 100% sure these are the same teams, so they are NOT counted yet. Pick the right team, or say it is not in registration.', rows: rowsR,
      columns: [{ key: 'reason', label: 'Why we are not sure' }, { key: 'f', label: 'In the filtration sheet', html: r => det(r.filtration) },
        { key: 'c', label: 'Closest registrations', html: r => r.candidates.map(c => `<div class="cand">${det(c.registration)}<small class="ok">Same: ${esc(c.same.join(', ') || '—')}</small>${c.differ.length ? `<small class="warnt">Different: ${esc(c.differ.join(', '))}</small>` : ''}<button class="ghost sm" type="button" data-same="${esc(r.id)}" data-reg="${esc(c.key)}">Same team</button></div>`).join('') + `<button class="link" type="button" data-same="${esc(r.id)}" data-reg="">None of these</button>` }],
      onClick: async (e, shown, redraw) => {
        const b = e.target.closest('[data-same]'); if (!b) return;
        b.disabled = true;
        try {
          await confirmMatch(id, b.dataset.same, b.dataset.reg);
          data.lists.review = data.lists.review.filter(r => r.id !== b.dataset.same);
          shown.splice(0, shown.length, ...data.lists.review); redraw(); toast(b.dataset.reg ? 'Saved — counted after the next refresh' : 'Saved as not in registration');
        } catch (x) { b.disabled = false; toast(x.message); }
      } });
  }

  // Kits: who needs which kit, shipped or not; mark shipped with an optional note (courier, tracking number).
  function kitDrawer(type, shipped) {
    const list = kitTeams().filter(t => (!type || t.kit === type) && (shipped == null || !!t.shipped === shipped));
    const title = type ? `${type}` : shipped === false ? 'Kits not shipped yet' : shipped ? 'Kits shipped' : 'Teams that need a kit';
    const kcols = [col.team, col.supervisor, col.phone, col.org, col.kit,
        { key: 'shipped', label: 'Shipped', html: r => r.shipped ? `<span class="okb">✓ ${esc(r.shippedOn ? fmtDay(r.shippedOn) : '')}</span>${r.shipNote ? `<small>${esc(r.shipNote)}</small>` : ''} <button class="link" type="button" data-unship="${esc(r.key)}">Undo</button>`
          : `<input class="note" data-note="${esc(r.key)}" placeholder="Courier / tracking (optional)" aria-label="Note for ${esc(r.team)}"><button class="ghost sm" type="button" data-ship="${esc(r.key)}">Mark shipped</button>` }];
    openDrawer({
      title, desc: 'Mark a kit as shipped when it leaves. Add the courier or tracking number if you have it.', rows: list,
      columns: kcols,
      actions: [sendList(title, kcols), ...contactActions()],
      onClick: async (e, shown, redraw) => {
        const b = e.target.closest('[data-ship],[data-unship]'); if (!b) return;
        const key = b.dataset.ship || b.dataset.unship, ship = !!b.dataset.ship;
        const note = ship ? (e.currentTarget.querySelector(`[data-note="${CSS.escape(key)}"]`)?.value || '') : '';
        b.disabled = true;
        try {
          await markKit(id, key, ship, note);
          const t = teams().find(x => x.key === key);
          if (t) { t.shipped = ship; t.shippedOn = ship ? new Date().toISOString().slice(0, 10) : ''; t.shipNote = note; }
          const left = kitTeams().filter(x => !x.shipped).length;
          data.kitShipping = { need: kitTeams().length, shipped: kitTeams().length - left, left };
          redraw(); draw(); toast(ship ? 'Marked as shipped' : 'Marked as not shipped');
        } catch (x) { b.disabled = false; toast(x.message); }
      }
    });
  }

  root.addEventListener('click', e => { const d = e.target.closest('[data-drill]'); if (d && DRILLS[d.dataset.drill]) DRILLS[d.dataset.drill](d.dataset.v); });
  root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('li[data-drill]')) { e.preventDefault(); e.target.click(); } });

  function overview() {
    const m = metrics(p, data), v = m.v, last = m.last;
    const topTrack = Object.entries(data.byTrack || {}).sort((a, b) => b[1] - a[1])[0];
    const cards = [];
    // ---- targets ----
    if (m.range) {
      const R = m.range, P = R.parts;
      cards.push(qcard({ q: 'Total target', desc: `All teams against this year’s range: ${num(R.low)}–${num(R.high)} (GP ${P.GP[0]}–${P.GP[1]} + STEM ${P.STEM[0]}–${P.STEM[1]}).`,
        body: `${big(num(v), 'teams')}<span class="of">of ${num(R.low)}–${num(R.high)} · ${pct(v, R.low)}% of the low end</span>${rbar(v, R.low, R.high, last)}`,
        info: `Total target = GP target + STEM target, so ${num(R.low)} to ${num(R.high)} teams. We track the low end; the high end is the stretch. The grey mark is last year (${num(last)} teams) — it is shown for comparison, it is not the target. A team sent twice is counted once.`,
        note: NOTES.target(m) }));
      ['GP', 'STEM'].forEach(k => {
        const r = P[k], lv = m.byLevel?.[k] || 0, ly = m.lastByLevel?.[k];
        cards.push(qcard({ q: `${k} target`, desc: k === 'GP' ? 'University teams (graduation projects).' : 'School teams (STEM).',
          body: `${big(num(lv), 'level', lv >= r[0] ? 'good' : '', k)}<span class="of">of ${r[0]}–${r[1]} · ${pct(lv, r[0])}% of the low end</span>${rbar(lv, r[0], r[1], ly)}`,
          info: `Teams whose “school or university” answer is ${k === 'GP' ? 'university' : 'school'}. Target this year ${r[0]}–${r[1]}.${ly ? ` Last year: ${num(ly)} (grey mark).` : ''} Tap the number to see the teams.`,
          note: NOTES.level(m, k) }));
      });
    } else {
      cards.push(qcard({ q: 'Are we on target?', desc: `${UC} against this year’s target. The white mark is last year.`,
        body: `${big(num(v), 'teams')}<span class="of">${m.target ? `of ${num(m.target)} target · ${pct(v, m.target)}%` : U}</span>${m.target ? bar(v, m.target, last) : ''}${m.promised ? `<p class="of">+ ${num(m.promised)} promised in the pipeline → <b>${num(v + m.promised)}</b> expected</p>` : ''}`,
        info: `${robo ? 'A team counts when it has an order ID (also 0 with a voucher).' : 'Every registered team counts; a team sent twice is counted once.'} Target = Settings, or the agreed target, or last year + 10%.${m.promised ? ' Promised = teams in the pipeline (More details) that have not registered yet.' : ''} Tap the number to see the teams.`,
        note: NOTES.target(m) }));
    }
    // ---- pace, in plain words ----
    cards.push(qcard({ q: 'How many teams register per day?', desc: 'Average of the last 7 days.',
      body: `<span class="big">${m.perDay}</span><span class="of">teams a day${m.needWeek != null ? ` · we need about ${num(Math.ceil(m.needWeek / 7))} a day` : ''}</span>`,
      info: 'Teams registered in the last 7 days (by the date in the sheet) ÷ 7.', note: NOTES.perDay(m) }));
    cards.push(qcard({ q: 'How many teams registered this week?', desc: 'The last 7 days, today included. Tap to see them.',
      body: `${big(num(m.weekNew), 'week')}<span class="of">teams${m.prev != null ? ` · week before: ${num(m.prev)}` : ''}</span>`,
      info: 'Counted from the registration date in the sheet: today and the 6 days before.', note: NOTES.week(m) }));
    cards.push(qcard({ q: 'Are we speeding up?', desc: 'Teams per day, last three weeks. Tap a day to see its teams.', body: daily(data.byDay),
      take: m.change == null ? '' : m.change > 0 ? `Yes — up ${m.change} on the week before.` : m.change < 0 ? `No — down ${-m.change} on the week before.` : 'Same as the week before.',
      info: 'This week (last 7 days) compared with the 7 days before.', note: NOTES.speed(m) }));
    cards.push(qcard({ q: 'How many teams do we need per week to hit the target?', desc: m.weeksLeft != null ? `${num(m.weeksLeft)} week${m.weeksLeft === 1 ? '' : 's'} left until registration closes.` : 'Needs the closing date (Settings).',
      body: m.needWeek != null ? `<div class="duo"><div><span class="big ${m.weekNew >= m.needWeek ? 'good' : 'warn'}">${num(m.needWeek)}</span><span class="of">needed per week</span></div><div><span class="big dim">${num(m.weekNew)}</span><span class="of">this week</span></div></div>` : '<p class="ph">Add the closing date in Settings.</p>',
      info: `(Target − teams so far) ÷ weeks left until registration closes.${m.range ? ' Target = the low end of the range.' : ''} Targets are often met at the last minute — this shows how much we need each week to be safe.`,
      note: NOTES.need(m) }));
    // ---- who and where ----
    if (!m.byLevel && topTrack) cards.push(qcard({ q: 'Which class is strongest?', desc: `${UC} per class this year. Tap a class to see its teams.`, body: rows(data.byTrack, { last: p.lastYear?.byTrack || {}, drill: 'track' }),
      take: `${topTrack[0]} leads with ${num(topTrack[1])} teams.`, info: 'From the class / track column. The white mark is last year.' }));
    if (data.funnel) cards.push(qcard({ q: 'How many ideas move up?', desc: 'Registered teams, then the teams approved in the after-filtration sheet, then later stages. Tap a stage to see its teams.',
      body: rows(Object.fromEntries(data.funnel.map(x => [x.stage, x.n])), { drill: 'stage', sort: false }),
      info: 'Approved = the team is in the after-filtration sheet and we are sure it is the same team (two details match).', note: NOTES.filtration(m) }));
    if (robo && data.pending != null) cards.push(qcard({ q: 'Who registered but did not pay?', desc: 'Teams with no order ID yet — they have not finished the payment step.',
      body: `${big(num(data.pending), 'pending', data.pending ? 'warn' : '')}<span class="of">teams waiting</span>`,
      take: data.pending ? 'Follow up with these supervisors this week — each one is a team we nearly have.' : 'No one is stuck at payment.',
      info: 'Rows in the registration sheet without an order ID. They are not counted as teams.' }));
    cards.push(qcard({ q: 'How many girls joined?', desc: `Share of girls among the members of ${U}.`,
      body: m.girlsPct != null ? `<span class="big">${m.girlsPct}%</span><span class="of">${num(m.girls)} girls of ${num(m.people)} members</span>` : '<p class="ph">Shows when members are registered.</p>',
      info: 'Girls ÷ members whose gender is filled in the form.', note: NOTES.girls(m) }));
    if (p.governorates === 'management') cards.push(qcard({ q: 'Where do teams come from?', desc: 'Teams by governorate. Tap one to see its teams.', body: rows(data.byGovernorate, { drill: 'gov' }),
      info: 'Arabic and English spellings are matched to one governorate name. Anything we cannot match shows as “Needs review”.', note: NOTES.govs(m) }));
    if (p.emirates) cards.push(qcard({ q: 'Which emirates joined?', desc: 'Teams by emirate.', body: rows(data.byEmirate), info: 'From the emirate column of the form.' }));
    if (p.kind === 'ideas') cards.push(qcard({ q: 'What are teams building?', desc: 'Ideas grouped by label (AI reads Arabic + English).', body: '<p class="ph">Ideas chart shows once labelling runs.</p>', info: 'Unclear ideas go to “Needs review” — the team picks the label with one click.' }));
    cards.push(`<section class="qcard wide ai-card" id="ai-card"><header><h3>AI Agent analysis</h3><button class="ghost sm" type="button" id="ai-redo" title="Write it again from today's numbers">↻</button></header>
      <p class="desc">Written by MARSAD's AI agent from this project's own numbers — no outside sources.</p>
      <div class="ai-speed"><p class="of">Speed — teams per day, last three weeks</p>${daily(data.byDay)}</div><div id="ai-body"><p class="ph">The AI agent is reading the numbers…</p></div></section>`);
    return `<div class="grid q-grid">${cards.join('')}</div>`;
  }
  function fillAnalysis(fresh = false) {
    const box = root.querySelector('#ai-body'); if (!box) return;
    if (fresh) box.innerHTML = '<p class="ph">The AI agent is reading the numbers again…</p>';
    getAnalysis(id, fresh).then(a => {
      const el = root.querySelector('#ai-body'); if (!el) return;
      if (!a) { el.innerHTML = '<p class="ph">Shows once the backend is connected.</p>'; return; }
      const list = (t, x, cls = '') => x?.length ? `<div class="ai-part ${cls}"><h4>${t}</h4><ul>${x.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>` : '';
      el.innerHTML = `${a.headline ? `<p class="ai-head">${esc(a.headline)}</p>` : ''}<div class="ai-grid">${list('Strengths', a.strengths, 'good')}${list('Legacy', a.legacy)}${list('Weaknesses', a.weaknesses, 'bad')}${list('How to fix them', a.fix)}${list('How to grow — more schools, students and sponsors', a.grow, 'wide')}</div>
        <p class="fine">Based on AI Agent analysis · ${a.at ? new Date(a.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</p>`;
    }).catch(e => { const el = root.querySelector('#ai-body'); if (el) el.innerHTML = `<p class="ph">The AI agent could not answer now (${esc(e.message)}). Press ↻ to try again.</p>`; });
  }

  // After filtration: the same blocks as registration, before and after side by side, then the summary.
  function filtration() {
    const m = metrics(p, data);
    if (m.approved == null) return `<div class="grid q-grid">${qcard({ q: 'What changed after filtration?', desc: 'Before and after for every block: teams, girls, governorates, GP and STEM, duplicates removed.', cls: 'wide',
      body: '<p class="ph">Add the after-filtration sheet link in Settings (with the column names). The comparison shows here as soon as it is read.</p>', note: NOTES.filtration(m) })}</div>`;
    const { before: b, after: a } = beforeAfter(data);
    const blk = (q, x, y, drillB, drillA, extra = '') => `<section class="qcard ba"><header><h3>${esc(q)}</h3></header>
      <div class="ba-n"><div>${drillB ? big(num(x), drillB, 'dim') : `<span class="big dim">${x == null ? '—' : num(x)}</span>`}<span class="of">before</span></div><span class="ba-arrow" aria-hidden="true">→</span>
      <div>${drillA ? big(num(y), drillA) : `<span class="big">${y == null ? '—' : num(y)}</span>`}<span class="of">after${x ? ` · ${pct(y || 0, x)}% kept` : ''}</span></div></div>${extra}</section>`;
    const girlsPct = o => (o.people ? Math.round((o.girls || 0) / o.people * 100) : null);
    const govRate = Object.entries(data.byGovernorate || {}).filter(([g, n]) => g !== 'Needs review' && n >= 3).map(([g, n]) => [g, Math.round(paid().filter(t => t.governorate === g && t.stage && t.stage !== 'Registered').length / n * 100), n]).sort((x, y) => y[1] - x[1]);
    const lvRate = k => (b[k] ? pct(a[k], b[k]) : null);
    const blocks = [
      blk('Teams', b.teams, a.teams, 'teams', 'approved'),
      blk('Members', b.people, a.people),
      blk('Girls', b.girls, a.girls, '', '', girlsPct(b) != null ? `<p class="of">${girlsPct(b)}% of members before · ${girlsPct(a) ?? '—'}% after</p>` : ''),
      blk('Governorates', b.govs, a.govs),
      ...(b.GP || b.STEM ? [blk('GP (university)', b.GP, a.GP), blk('STEM (school)', b.STEM, a.STEM)] : []),
      `<section class="qcard ba"><header><h3>Cleaned before counting</h3></header><ul class="list"><li><span>Duplicates removed</span><b>${num(data.duplicates || 0)}</b></li><li><span>Test registrations hidden</span><b>${num(data.hiddenTests || 0)}</b></li>${data.matching ? `<li class="drill" role="button" tabindex="0" data-drill="review"><span>Approved teams to check by hand</span><b class="${data.matching.review ? 'warnt' : ''}">${num(data.matching.review)}</b></li>` : ''}</ul></section>`
    ];
    const best = govRate[0], worst = govRate[govRate.length - 1];
    const summary = qcard({ q: 'Summary', cls: 'wide', desc: 'What filtration changed, in one place.',
      body: `<ul class="list"><li><span>Passed filtration</span><b>${num(a.teams)} of ${num(b.teams)} · ${m.passRate}%</b></li>
        ${lvRate('GP') != null ? `<li><span>GP pass rate</span><b>${lvRate('GP')}%</b></li><li><span>STEM pass rate</span><b>${lvRate('STEM') ?? '—'}%</b></li>` : ''}
        ${best ? `<li><span>Strongest governorate (3+ teams)</span><b>${esc(best[0])} · ${best[1]}%</b></li>` : ''}
        ${worst && worst !== best ? `<li><span>Weakest governorate (3+ teams)</span><b>${esc(worst[0])} · ${worst[1]}%</b></li>` : ''}</ul>`,
      info: 'Before = every counted registration. After = teams in the after-filtration sheet that we matched for sure (two details agree). Uncertain ones are not counted until the team checks them.',
      note: NOTES.filtration(m) });
    const govBA = Object.entries(data.byGovernorate || {}).filter(([g]) => g !== 'Needs review').sort((x, y) => y[1] - x[1]).slice(0, 10);
    const gtop = Math.max(1, ...govBA.map(g => g[1]));
    const govCard = govBA.length ? qcard({ q: 'Which governorates kept their teams?', cls: 'wide', desc: 'Light = registered, dark = passed filtration.',
      body: `<ul class="hbars ba-bars">${govBA.map(([g, n]) => { const k = paid().filter(t => t.governorate === g && t.stage && t.stage !== 'Registered').length; return `<li class="drill" tabindex="0" role="button" data-drill="gov" data-v="${esc(g)}"><span class="k">${esc(g)}</span><span class="t"><i class="bf" style="width:${n / gtop * 100}%"></i><i style="width:${k / gtop * 100}%"></i></span><b>${num(k)} / ${num(n)}</b></li>`; }).join('')}</ul>`,
      info: 'Per governorate: teams that passed ÷ teams that registered.' }) : '';
    return `<div class="grid ba-grid">${blocks.join('')}</div><div class="grid q-grid">${summary}${govCard}</div>`;
  }

  function infoTab() {
    return `<div class="ig-wrap"><style>${IG_CSS}</style><div class="ig-tools"><p>This sheet is exactly what gets emailed as a PDF.</p><button class="primary" type="button" id="send-ig">Send the infographic by email</button></div><div class="ig-paper">${infographic(p, data, session()?.email)}</div></div>`;
  }

  function details() {
    const s = getSettings(p.id), parts = [], ks = data.kitShipping;
    if (p.kind === 'robotics') {
      parts.push(qcard({ q: 'Income from registration', desc: 'Sum of payments of teams with an order ID. Ministry teams join free and are not in the sheet.',
        body: `<span class="big">${data.income != null ? num(Math.round(data.income)) : '—'}</span><span class="of">${esc(data.currency || '')} · ${num(data.teams)} paying teams${data.usdRate ? ` · $1 = ${data.usdRate} EGP` : ''}</span>${s.ministry ? `<p class="of">Ministry teams (added by hand): ${esc(s.ministry)}</p>` : ''}`,
        info: `Registration $250 per team. Kits: Drive pack $140 · Kit without battery $170 · Full kit $200. Paid in EGP at the dollar rate in Settings.` }));
    }
    if (p.pipeline) {
      const pl = data.pipeline || [], waiting = pl.filter(x => !x.registered);
      parts.push(qcard({ q: 'Teams pipeline', cls: 'wide', desc: 'Teams that told us they will register, but register late (after collecting the money). They count in our numbers as “promised” until they appear in the sheet.',
        body: `<div class="duo"><div>${big(num(data.promised || 0), 'pipeline', data.promised ? 'warn' : '')}<span class="of">teams promised, not registered yet</span></div><div><span class="big dim">${num(pl.length - waiting.length)}</span><span class="of">already registered</span></div></div>
          <form class="pipe-form" id="pipe-form" autocomplete="off"><input name="contact" placeholder="Contact name" aria-label="Contact name" required><input name="phone" placeholder="Phone" aria-label="Phone"><input name="email" type="email" placeholder="Email" aria-label="Email">
          <input name="team" placeholder="Team name" aria-label="Team name"><input name="center" placeholder="Center name" aria-label="Center name"><input name="teams" type="number" min="1" value="1" aria-label="Number of teams" title="Number of teams">
          <button class="primary" type="submit">Add to the pipeline</button></form><p class="fine">“Added by” is filled with your account. A row turns “Registered” by itself when the team name, center name or email shows up in the registration sheet.</p>`,
        info: 'Promised = the number of teams of every pipeline row that is not in the registration sheet yet. Registered rows stay in the list for the record.' }));
    }
    if (p.kitPlan) {
      const pr = planRows(), sum = k => pr.reduce((n, r) => n + (+r[k] || 0), 0);
      parts.push(qcard({ q: 'Kits plan', desc: robo ? 'Per team: kit type, how many are needed, what is missing, and who we must call. Mark done when the team has everything.' : 'Kits are free in this competition. Per team: kit type, how many are needed, what is missing, and who we must call.',
        body: `<div class="duo"><div>${big(num(sum('missing')), 'kitplan', sum('missing') ? 'warn' : 'good', 'missing')}<span class="of">kits missing</span></div><div>${big(num(pr.filter(r => r.contact && !r.done).length), 'kitplan', 'dim', 'call')}<span class="of">teams to call</span></div></div>
          <p class="of">${num(pr.filter(r => r.done).length)} of ${num(pr.length)} teams done · ${num(sum('needed'))} kits needed</p><button class="ghost" type="button" data-drill="kitplan" data-v="">Open the kits plan</button>`,
        info: `One row per ${p.kitsForApproved ? 'approved ' : ''}team. Needed and missing are typed by the team here; saved for everyone in MARSAD — Data → KitPlan.` }));
    }
    if (ks && ks.need) {
      parts.push(qcard({ q: 'Kits: who is still waiting?', desc: p.kind === 'robotics' ? 'Paid teams that asked for a kit. Tap to see who, and mark kits as shipped.' : 'Approved teams get a kit. Tap to see who, and mark kits as shipped.',
        body: `<div class="duo"><div>${big(num(ks.left), 'kitleft', ks.left ? 'warn' : 'good')}<span class="of">not shipped yet</span></div><div>${big(num(ks.shipped), 'kitsent', 'dim')}<span class="of">shipped of ${num(ks.need)}</span></div></div>${bar(ks.shipped, ks.need)}`,
        take: ks.left ? `${num(ks.left)} kits still to ship.` : 'Every kit has been shipped.' }));
      parts.push(qcard({ q: 'Which kits do we need?', desc: 'Kits by type. Tap a type to see the teams.', body: rows(Object.fromEntries(Object.entries(data.kits || {}).filter(([k]) => k !== 'Has a kit')), { drill: 'kit' }),
        info: 'Kit type comes from the form, or from the amount paid: (registration + kit) × dollar rate. If it cannot be told apart it shows as Kit type unknown.' }));
    }
    if (data.questions) {
      const qd = data.questions;
      parts.push(qcard({ q: 'Messages from the website', desc: 'The Contact us form. Tap a number to read the messages and reply.',
        body: `<div class="duo"><div>${big(num(qd.week), 'questions', qd.week ? 'warn' : '')}<span class="of">this week</span></div><div>${big(num(qd.total), 'questions', 'dim')}<span class="of">in total</span></div></div>
          <div class="duo"><div>${big(num(qd.waiting ?? 0), 'questions', qd.waiting ? 'warn' : 'good', 'waiting')}<span class="of">waiting for a reply</span></div><div>${big(num(qd.replied ?? 0), 'questions', 'dim', 'replied')}<span class="of">answered${qd.auto ? ` · ${num(qd.auto)} automatically` : ''}</span></div></div>`,
        info: 'The form has no date column, so a message counts from the day MARSAD first saw it. Answered = replied from MARSAD (by hand or automatically). Automatic replies need the facts box and the sending address in Settings.',
        take: qd.waiting ? `${num(qd.waiting)} message${qd.waiting === 1 ? '' : 's'} still need an answer.` : 'Every message has an answer.' }));
    }
    const nm = paid().filter(t => !t.members).length, np = teams().filter(t => !t.paid).length;
    if (data.funnel) parts.push(qcard({ q: 'Selected teams', desc: 'Teams that passed review. Tap a stage to see names, mobiles and emails.', body: rows(Object.fromEntries(data.funnel.slice(1).map(x => [x.stage, x.n])), { drill: 'stage', sort: false }) }));
    parts.push(qcard({ q: 'Who should we call?', desc: 'Tap a line to see names, mobiles and emails.', cls: 'wide', body: `<ul class="list calls">
      ${data.people != null || p.kind === 'robotics' ? `<li class="drill" role="button" tabindex="0" data-drill="nomembers"><span>${p.kind === 'robotics' ? 'Paid' : 'Registered'}, but team names not added yet</span><b>${num(nm)}</b></li>` : ''}
      ${p.kind === 'robotics' ? `<li class="drill" role="button" tabindex="0" data-drill="pending"><span>Registered, but not paid yet</span><b>${num(np)}</b></li>` : ''}
      ${ks?.need ? `<li class="drill" role="button" tabindex="0" data-drill="kitleft"><span>Kit not shipped yet</span><b>${num(ks.left)}</b></li>` : ''}
      ${data.questions ? `<li class="drill" role="button" tabindex="0" data-drill="questions" data-v="waiting"><span>Sent a message on the website, not answered yet</span><b>${num(data.questions.waiting ?? data.questions.total)}</b></li>` : ''}</ul>` }));
    if (p.governorates === 'details') parts.push(qcard({ q: 'Teams by governorate', desc: 'Egyptian teams. Arabic or English spellings are matched to one name.', body: rows(data.byGovernorate, { drill: 'gov' }) }));
    if (data.byCountry && Object.keys(data.byCountry).length) parts.push(qcard({ q: 'Teams by country', desc: 'Where paid teams registered from.', body: rows(data.byCountry, { drill: 'country' }) }));
    parts.push(qcard({ q: 'Data checks', desc: 'Things to clean in the sheet.', body: `<ul class="list">
      ${data.matching ? `<li><span>Approved teams matched for sure (${esc(data.matching.keys.join(' + '))})</span><b>${num(data.matching.sure)}</b></li>
      <li class="drill" role="button" tabindex="0" data-drill="review"><span>Approved teams to check by hand</span><b class="${data.matching.review ? 'warnt' : ''}">${num(data.matching.review)}</b></li>
      <li class="drill" role="button" tabindex="0" data-drill="notfound"><span>In the filtration sheet but not in registration</span><b>${num(data.matching.notFound)}</b></li>` : ''}
      <li><span>Governorate needs review</span><b>${num(data.byGovernorate?.['Needs review'] || 0)}</b></li>
      <li><span>Kit type unknown</span><b>${num(data.kits?.['Kit type unknown'] || 0)}</b></li>
      <li><span>Test registrations hidden</span><b>${num(data.hiddenTests || 0)}</b></li></ul>` }));
    return `<div class="grid q-grid">${parts.join('')}</div>`;
  }

  // ---------- kits plan ----------
  function planRows() {
    const base = p.kitsForApproved ? paid().filter(t => t.stage && t.stage !== 'Registered') : paid();
    const saved = Object.fromEntries((data.kitPlan || []).map(r => [String(r['Team key']), r]));
    return base.map(t => { const r = saved[t.key] || {};
      return { key: t.key, team: t.team, supervisor: t.supervisor, phone: t.phone, email: t.email, kit: r['Kit type'] || (t.kit && t.kit !== 'Has a kit' ? t.kit : ''),
        needed: r.Needed ?? '', missing: r.Missing ?? '', contact: r['Contact needed'] === true || r['Contact needed'] === 'TRUE', done: r.Done === true || r.Done === 'TRUE', note: r.Note || '', by: r.By || '', on: r.On || '' }; });
  }
  function kitPlanDrawer(filter) {
    const all = planRows(), list = filter === 'missing' ? all.filter(r => +r.missing > 0) : filter === 'call' ? all.filter(r => r.contact && !r.done) : all;
    const types = [...new Set(Object.keys(p.fee?.kits || {}).concat(all.map(r => r.kit)).filter(Boolean))];
    const k = r => esc(r.key);
    const pc = [col.team, col.supervisor, col.phone,
      { key: 'kit', label: 'Kit type', html: r => `<input class="note" list="kp-types" data-f="kit" value="${esc(r.kit)}" aria-label="Kit type for ${esc(r.team)}">`, text: r => r.kit },
      { key: 'needed', label: 'Needed', html: r => `<input class="num" type="number" min="0" data-f="needed" value="${esc(r.needed)}" aria-label="Kits needed">`, text: r => r.needed },
      { key: 'missing', label: 'Missing', html: r => `<input class="num" type="number" min="0" data-f="missing" value="${esc(r.missing)}" aria-label="Kits missing">`, text: r => r.missing },
      { key: 'contact', label: 'Call?', html: r => `<label class="tick"><input type="checkbox" data-f="contact" ${r.contact ? 'checked' : ''}> call</label>`, text: r => r.contact ? 'Yes' : '' },
      { key: 'done', label: 'Done', html: r => `<label class="tick"><input type="checkbox" data-f="done" ${r.done ? 'checked' : ''}> done</label>`, text: r => r.done ? 'Done' : '' },
      { key: 'save', label: '', html: r => `<button class="ghost sm" type="button" data-kp="${k(r)}">Save</button>${r.by ? `<small>${esc(r.by.split('@')[0])} · ${esc(r.on)}</small>` : ''}` }];
    const d = openDrawer({ title: filter === 'missing' ? 'Kits missing' : filter === 'call' ? 'Teams to call about kits' : 'Kits plan', desc: 'Change a row, then Save. Everyone sees the same plan.', rows: list, columns: pc,
      actions: [sendList('Kits plan', pc.filter(c => c.key !== 'save')), ...contactActions()],
      onClick: async (e, shown, redraw) => {
        const b = e.target.closest('[data-kp]'); if (!b) return;
        const tr = b.closest('tr'), val = f => tr.querySelector(`[data-f="${f}"]`), r = list.find(x => x.key === b.dataset.kp);
        const row = { key: r.key, team: r.team, kit: val('kit').value.trim(), needed: +val('needed').value || 0, missing: +val('missing').value || 0, contact: val('contact').checked, done: val('done').checked };
        b.disabled = true;
        try {
          await saveKitPlan(id, row);
          const keep = (data.kitPlan || []).filter(x => String(x['Team key']) !== r.key);
          data.kitPlan = [...keep, { 'Team key': r.key, Team: r.team, 'Kit type': row.kit, Needed: row.needed, Missing: row.missing, 'Contact needed': row.contact, Done: row.done, By: session()?.email || '', On: new Date().toISOString().slice(0, 10) }];
          Object.assign(r, row); forget(id); draw(); toast('Saved'); b.disabled = false;
        } catch (x) { b.disabled = false; toast(x.message); }
      } });
    if (!document.getElementById('kp-types')) d.el.insertAdjacentHTML('beforeend', `<datalist id="kp-types">${types.map(t => `<option value="${esc(t)}">`).join('')}</datalist>`);
  }

  // ---------- teams pipeline (robotics) ----------
  function pipelineDrawer() {
    const pcols = [{ key: 'contact', label: 'Contact' }, col.phone, col.email, { key: 'team', label: 'Team' }, { key: 'center', label: 'Center' }, { key: 'teams', label: 'Teams' },
      { key: 'by', label: 'Added by', html: r => esc(String(r.by || '').split('@')[0]), text: r => r.by }, { key: 'on', label: 'Added', cls: 'nowrap' },
      { key: 'registered', label: 'Status', html: r => r.registered ? '<span class="okb">✓ Registered</span>' : `Waiting <button class="link" type="button" data-unpipe="${esc(r.id)}">Remove</button>`, text: r => r.registered ? 'Registered' : 'Waiting' }];
    openDrawer({ title: 'Teams pipeline', desc: 'Teams that told us they will register. Waiting rows count as promised.', rows: [...(data.pipeline || [])].sort((a, b) => a.registered - b.registered), columns: pcols,
      actions: [sendList('Teams pipeline', pcols), { label: 'Email these', run: list => openCompose({ title: 'Email these contacts', bcc: list.filter(r => r.email).map(r => ({ name: r.contact, email: r.email })), subject: `${p.name}: registration`, text: '' }) }],
      onClick: async (e, shown, redraw) => {
        const b = e.target.closest('[data-unpipe]'); if (!b) return;
        b.disabled = true;
        try { await savePipeline(id, { id: b.dataset.unpipe }, true); data.pipeline = data.pipeline.filter(x => x.id !== b.dataset.unpipe); recount(); shown.splice(0, shown.length, ...data.pipeline); redraw(); draw(); toast('Removed'); }
        catch (x) { b.disabled = false; toast(x.message); }
      } });
  }
  const recount = () => { data.promised = (data.pipeline || []).filter(x => !x.registered).reduce((n, x) => n + (+x.teams || 1), 0); forget(id); };
  root.addEventListener('submit', async e => {
    if (e.target.id !== 'pipe-form') return;
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target)), btn = e.target.querySelector('button');
    if (!f.contact.trim() || !(f.team.trim() || f.center.trim())) return toast('Add the contact name and the team or center name.');
    btn.disabled = true;
    try {
      const r = await savePipeline(id, f);
      const names = new Set(teams().flatMap(t => [String(t.team).toLowerCase().trim(), String(t.org).toLowerCase().trim()]));
      (data.pipeline ||= []).push({ ...f, id: r.id, teams: +f.teams || 1, by: session()?.email || '', on: new Date().toISOString().slice(0, 10), registered: names.has(f.team.toLowerCase().trim()) || (!!f.center && names.has(f.center.toLowerCase().trim())) });
      recount(); draw(); toast('Added to the pipeline');
    } catch (x) { btn.disabled = false; toast(x.message); }
  });

  function draw() {
    const view = root.querySelector('#view');
    if (me.viewer && tab === 'details') tab = 'overview';
    view.innerHTML = tab === 'details' ? details() : tab === 'filtration' ? filtration() : tab === 'infographic' ? infoTab() : overview();
    view.querySelector('#send-ig')?.addEventListener('click', sendInfographic);
    if (view.querySelector('#ai-body')) { fillAnalysis(); view.querySelector('#ai-redo').onclick = () => fillAnalysis(true); }
  }

  function sendInfographic() {
    const name = session()?.name || '';
    openCompose({ title: 'Send the infographic', subject: `${p.name} — registration infographic · ${today()}`,
      text: reportMessage({ title: 'registration infographic', project: p.name, count: data.teams, unit: U, name }),
      file: () => makePdf(`${p.name} - Infographic`, infographicDoc(p, data, session()?.email)) });
  }

  // Send by email: the overview (anyone), the infographic, or More details (team only), as a PDF.
  root.querySelector('#send').onclick = () => {
    if (tab === 'infographic') return sendInfographic();
    const part = tab === 'details' && !me.viewer ? 'details' : 'overview';
    const when = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    openCompose({
      title: part === 'details' ? 'Send More details' : 'Send the management overview',
      subject: `${p.name} — ${part === 'details' ? 'details' : 'registration overview'} · ${when}`,
      text: reportMessage({ title: part === 'details' ? 'project details' : 'registration overview', project: p.name, count: data.teams, unit: U, name: session()?.name || '' }),
      file: () => getReport([id], part),
      note: part === 'details' ? 'This PDF has names and mobiles. Send it to the team only.' : ''
    });
  };

  // The voice assistant (or a link) can open a drill-down: "marsad:drill" { key, value }, or one waiting from the page before.
  const openDrill = d => { if (!d?.key || !DRILLS[d.key]) return; if (me.viewer && !['teams', 'week', 'day', 'track', 'level', 'approved', 'gov', 'stage'].includes(d.key)) return; DRILLS[d.key](d.value); };
  let loaded = false;
  const onDrill = e => { if (loaded) openDrill(e.detail); else sessionStorage.setItem('marsad.drill', JSON.stringify(e.detail)); };
  addEventListener('marsad:drill', onDrill);

  // Shown at once from the last answer (if any), then refreshed when the new one arrives.
  const shown = peekProject(id);
  const apply = (m, d) => {
    me = m; data = d || {};
    root.querySelector('#tab-details').hidden = !!me.viewer; // overview-only people don't see that More details exists
    if (data.updated) root.querySelector('#upd').textContent = 'Updated ' + new Date(data.updated).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    draw();
  };
  if (shown) getMe().then(m => { if (alive && !loaded && visibleProjects(m).some(x => x.id === id)) apply(m, JSON.parse(JSON.stringify(shown))); }).catch(() => {});
  let loadErr = '';
  Promise.all([getMe().catch(() => ({ viewer: true })), getProject(id).catch(e => { loadErr = e.message; return null; })]).then(([m, d]) => {
    setTimeout(() => dispatchEvent(new Event('marsad:loaded')));
    if (!alive) return;
    if (!visibleProjects(m).some(x => x.id === id)) { location.hash = '/'; return; } // closed projects: super admin only
    loaded = true;
    if (d !== shown || !Object.keys(data).length) apply(m, d && JSON.parse(JSON.stringify(d)));
    // Never show zeros as if they were real: say why the numbers did not load.
    if (loadErr) root.querySelector('#view').insertAdjacentHTML('afterbegin', `<p class="loaderr" role="alert"><b>The numbers could not be loaded.</b> ${esc(loadErr)}</p>`);
    const waiting = sessionStorage.getItem('marsad.drill'); sessionStorage.removeItem('marsad.drill');
    if (waiting) try { openDrill(JSON.parse(waiting)); } catch { /* ignore */ }
  });
  return () => { alive = false; removeEventListener('marsad:drill', onDrill); };
}

function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('p'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200);
}
