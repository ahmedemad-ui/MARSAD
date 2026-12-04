// One project's own page, in its competition theme.
// Overview = management: each card answers one question (description + takeaway), PMP-style:
// target vs actual, pace, variance, risk, next action. Every number opens the teams behind it.
// More details = the team: money (robotics only), kits and shipping, questions, follow-up lists with contacts.
// Overview-only people (e.g. senior management) never see More details — the backend doesn't send it either.
import { byId } from '../data/projects.js';
import { statusOf, targetOf } from '../lib/status.js';
import { getSettings } from '../lib/store.js';
import { getProject, getMe, markKit, getReport, confirmMatch, makePdf, visibleProjects } from '../lib/api.js';
import { topbar, wireTopbar, wireInfo, qcard, bar, esc, num } from './ui.js';
import { openDrawer, col, copyText } from './drawer.js';
import { openCompose, listTable } from './mail.js';
import { reportDoc, reportMessage, today } from '../lib/report.js';
import { session } from '../lib/auth.js';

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
const big = (v, drill, cls = '') => `<button type="button" class="big drill ${cls}" data-drill="${drill}" aria-label="Show who">${v}</button>`;

export function renderProject(root, id) {
  const p = byId(id);
  if (!p) { location.hash = '/home'; return; }
  const st = statusOf(p), target = targetOf(p);
  let tab = 'overview', stage = 'registration', alive = true, data = {}, me = { viewer: true };

  root.innerHTML = topbar() + `<main class="page project th-${p.theme}">
    <header class="phead">
      <div class="art" aria-hidden="true"></div>
      <span class="logo"><img src="logos/${p.logo}" alt=""></span>
      <div class="ph-t"><h1>${esc(p.name)}</h1><p><span class="st st-${st.key}">${esc(st.label)}</span> <span class="upd" id="upd"></span></p></div>
      <button class="primary send" type="button" id="send">Send by email</button>
    </header>
    <div class="tabs">
      ${p.hasFiltration ? `<div class="seg" role="group" aria-label="Stage"><button data-stage="registration" aria-pressed="true">Registration overview</button><button data-stage="filtration" aria-pressed="false">Filtration overview</button></div>` : ''}
      <div class="seg" role="tablist" id="tabs" hidden><button role="tab" data-tab="overview" aria-selected="true">Overview</button><button role="tab" data-tab="details" aria-selected="false">More details</button></div>
    </div>
    <section id="view"><p class="loading">Loading…</p></section>
  </main>`;
  wireTopbar(root); wireInfo(root);

  root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; root.querySelectorAll('[data-tab]').forEach(o => o.setAttribute('aria-selected', o === b)); draw(); });
  root.querySelectorAll('[data-stage]').forEach(b => b.onclick = () => { stage = b.dataset.stage; root.querySelectorAll('[data-stage]').forEach(o => o.setAttribute('aria-pressed', o === b)); draw(); });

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
    teams: () => show('Paid teams', 'Every team with an order ID.', paid()),
    week: () => { const from = Date.now() - 7 * DAY; show('New this week', 'Paid teams registered in the last 7 days.', paid().filter(t => new Date(t.date + 'T00:00') >= from)); },
    day: v => show(`Registered on ${fmtDay(v)}`, 'Paid teams that day.', paid().filter(t => t.date === v)),
    track: v => show(`${v} class`, 'Paid teams in this class.', paid().filter(t => t.track === v)),
    gov: v => show(v, 'Paid teams from this governorate.', paid().filter(t => t.governorate === v)),
    country: v => show(v, 'Paid teams from this country.', paid().filter(t => t.country === v)),
    pending: () => show('Registered, not paid yet', 'No order ID yet — they have not finished the payment step.', teams().filter(t => !t.paid)),
    nomembers: () => show('Paid, team names not added yet', 'Call them to fill in their team members.', paid().filter(t => !t.members)),
    stage: v => { const st = data.funnel?.map(x => x.stage) || [], i = st.indexOf(v); show(i ? `Reached: ${v}` : 'All registered teams', 'Teams at this stage or further.', paid().filter(t => st.indexOf(t.stage) >= i)); },
    kit: v => kitDrawer(v === 'all' ? null : v, null),
    review: () => reviewDrawer(),
    notfound: () => { const nc = Object.keys(data.lists?.notFound?.[0]?.filtration || {}).map(k => ({ key: k, label: k, html: r => esc(r.filtration[k]), text: r => r.filtration[k] })).concat([{ key: 'reason', label: 'Why' }]);
      openDrawer({ title: 'In the filtration sheet, not found in registration', desc: 'Not counted. Check the spelling in the filtration sheet.', rows: data.lists?.notFound || [], columns: nc, actions: [sendList('Not found in registration', nc)] }); },
    kitleft: () => kitDrawer(null, false),
    kitsent: () => kitDrawer(null, true),
    questions: () => { const qc = [{ key: 'date', label: 'Date', cls: 'nowrap' }, { key: 'name', label: 'Name' }, col.email, col.phone, { key: 'message', label: 'Message', html: r => esc([r.subject, r.message].filter(Boolean).join(' — ')), text: r => [r.subject, r.message].filter(Boolean).join(' — ') }];
      return openDrawer({ title: 'Questions from the website', desc: 'Messages from the Contact us form, newest first.', rows: [...(data.lists?.questions || [])].sort((a, b) => (b.date || '').localeCompare(a.date || '')),
      columns: qc,
      actions: [sendList('Questions from the website', qc), { label: 'Reply to these', run: list => openCompose({ title: 'Reply to these people', bcc: list.filter(r => r.email).map(r => ({ name: r.name, email: r.email })), subject: `${p.name}: your question`, text: '' }) }] }); }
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

  function pace() {
    const v = data.teams || 0, closes = st.closes || p.dates?.closes;
    if (!target || !closes) return null;
    const weeksLeft = Math.max(.1, (new Date(closes) - Date.now()) / (7 * DAY));
    return { need: Math.max(0, Math.ceil((target - v) / weeksLeft)), now: data.weekNew || 0, weeksLeft: Math.ceil(weeksLeft), gap: Math.max(0, target - v) };
  }

  function overview() {
    const v = data.teams || 0, last = p.lastYear?.total, pc = pace();
    const onPace = pc && pc.now >= pc.need;
    const trend = data.prevWeekNew != null ? (data.weekNew || 0) - data.prevWeekNew : null;
    const topTrack = Object.entries(data.byTrack || {}).sort((a, b) => b[1] - a[1])[0];
    const cards = [
      qcard({ q: 'Are we on target?', desc: 'Paid teams (with an order ID) against this year’s target. The white mark is last year.',
        body: `${big(num(v), 'teams')}<span class="of">${target ? `of ${num(target)} target · ${pct(v, target)}%` : 'teams'}</span>${target ? bar(v, target, last) : ''}`,
        take: !target ? '' : v >= target ? 'Target reached.' : `${num(target - v)} teams to go${last ? ` · last year ended at ${num(last)}` : ''}.`,
        info: 'Target = Settings, or last year + 10% when none is set. Tap the number to see the teams.' }),
      pc ? qcard({ q: 'Are we moving fast enough?', desc: `Teams needed per week to reach the target before registration closes (${pc.weeksLeft} weeks left).`,
        body: `<div class="duo"><div>${big(num(pc.now), 'week', onPace ? 'good' : 'warn')}<span class="of">this week</span></div><div><span class="big dim">${num(pc.need)}</span><span class="of">needed per week</span></div></div>`,
        take: pc.gap === 0 ? 'Target reached — keep the pace for a safe margin.' : onPace ? 'On pace. Keep the current outreach.' : `Behind pace by ${num(pc.need - pc.now)} teams a week. Push outreach to schools now.`,
        info: trend == null ? '' : `Week before: ${num(data.prevWeekNew)} teams (${trend >= 0 ? '+' : ''}${trend}).` })
        : qcard({ q: 'How many joined this week?', desc: 'Paid teams in the last 7 days.', body: `${big(num(data.weekNew || 0), 'week')}<span class="of">new teams</span>`, take: trend == null ? '' : trend >= 0 ? `Up ${trend} on the week before.` : `Down ${-trend} on the week before.`, info: 'Set the closing date in Settings to see the pace needed.' }),
      qcard({ q: 'Is registration speeding up?', desc: 'Paid teams per day, last three weeks. Tap a day to see its teams.', body: daily(data.byDay),
        take: trend == null ? '' : trend > 0 ? `Up ${trend} on the week before.` : trend < 0 ? `Down ${-trend} on the week before.` : 'Same as the week before.' }),
      qcard({ q: 'Which class is strongest?', desc: 'Paid teams per class this year. Tap a class to see its teams.', body: rows(data.byTrack, { last: p.lastYear?.byTrack || {}, drill: 'track' }),
        take: topTrack ? `${topTrack[0]} leads with ${num(topTrack[1])} teams.` : '' }),
      data.funnel ? qcard({ q: 'How many ideas move up?', desc: 'Registered teams, then the teams approved in the after-filtration sheet, then later stages. Tap a stage to see its teams.',
        body: rows(Object.fromEntries(data.funnel.map(x => [x.stage, x.n])), { drill: 'stage', sort: false }),
        take: (() => { const f = data.funnel, a = f[0]?.n || 0, b = f[1]?.n || 0; return a ? `${pct(b, a)}% of registered teams were approved.` : ''; })() }) : '',
      p.kind === 'robotics' && data.pending != null ? qcard({ q: 'Who registered but did not pay?', desc: 'Teams with no order ID yet — they have not finished the payment step.',
        body: `${big(num(data.pending), 'pending', data.pending ? 'warn' : '')}<span class="of">teams waiting</span>`,
        take: data.pending ? 'Follow up with these supervisors this week — each one is a team we nearly have.' : 'No one is stuck at payment.',
        info: 'They are not counted as teams.' }) : '',
      qcard({ q: 'How many girls joined?', desc: 'Share of girls among the members of paid teams.',
        body: data.girlsPct != null ? `<span class="big">${data.girlsPct}%</span><span class="of">${num(data.girls)} girls of ${num(data.people)} members</span>` : '<p class="ph">Shows when members are registered.</p>' })
    ];
    if (p.governorates === 'management') cards.push(qcard({ q: 'Where do teams come from?', desc: 'Teams by governorate.', body: rows(data.byGovernorate, { drill: 'gov' }) }));
    if (p.emirates) cards.push(qcard({ q: 'Which emirates joined?', desc: 'Teams by emirate.', body: rows(data.byEmirate) }));
    if (p.kind === 'ideas') cards.push(qcard({ q: 'What are teams building?', desc: 'Ideas grouped by label (AI reads Arabic + English).', body: '<p class="ph">Ideas chart shows once labelling runs.</p>', info: 'Unclear ideas go to “Needs review” — the team picks the label with one click.' }));
    return `<div class="grid q-grid">${cards.join('')}</div>`;
  }

  function details() {
    const s = getSettings(p.id), parts = [], ks = data.kitShipping;
    if (p.kind === 'robotics') {
      parts.push(qcard({ q: 'Income from registration', desc: 'Sum of payments of teams with an order ID. Ministry teams join free and are not in the sheet.',
        body: `<span class="big">${data.income != null ? num(Math.round(data.income)) : '—'}</span><span class="of">${esc(data.currency || '')} · ${num(data.teams)} paying teams${data.usdRate ? ` · $1 = ${data.usdRate} EGP` : ''}</span>${s.ministry ? `<p class="of">Ministry teams (added by hand): ${esc(s.ministry)}</p>` : ''}`,
        info: `Registration $250 per team. Kits: Drive pack $140 · Kit without battery $170 · Full kit $200. Paid in EGP at the dollar rate in Settings.` }));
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
      parts.push(qcard({ q: 'Questions from the website', desc: 'Messages from the Contact us form. Tap to read them and reply.',
        body: `<div class="duo"><div>${big(num(qd.today), 'questions', qd.today ? 'warn' : '')}<span class="of">today</span></div><div>${big(num(qd.yesterday), 'questions', 'dim')}<span class="of">yesterday</span></div></div><p class="of">${num(qd.week)} this week · ${num(qd.total)} in total</p>`,
        take: qd.today ? 'Answer today’s questions before the end of the day.' : 'No new questions today.' }));
    }
    const nm = paid().filter(t => !t.members).length, np = teams().filter(t => !t.paid).length;
    if (data.funnel) parts.push(qcard({ q: 'Selected teams', desc: 'Teams that passed review. Tap a stage to see names, mobiles and emails.', body: rows(Object.fromEntries(data.funnel.slice(1).map(x => [x.stage, x.n])), { drill: 'stage', sort: false }) }));
    parts.push(qcard({ q: 'Who should we call?', desc: 'Tap a line to see names, mobiles and emails.', cls: 'wide', body: `<ul class="list calls">
      ${data.people != null || p.kind === 'robotics' ? `<li class="drill" role="button" tabindex="0" data-drill="nomembers"><span>${p.kind === 'robotics' ? 'Paid' : 'Registered'}, but team names not added yet</span><b>${num(nm)}</b></li>` : ''}
      ${p.kind === 'robotics' ? `<li class="drill" role="button" tabindex="0" data-drill="pending"><span>Registered, but not paid yet</span><b>${num(np)}</b></li>` : ''}
      ${ks?.need ? `<li class="drill" role="button" tabindex="0" data-drill="kitleft"><span>Kit not shipped yet</span><b>${num(ks.left)}</b></li>` : ''}
      ${data.questions ? `<li class="drill" role="button" tabindex="0" data-drill="questions"><span>Asked a question on the website</span><b>${num(data.questions.total)}</b></li>` : ''}</ul>` }));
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

  function draw() {
    const view = root.querySelector('#view');
    if (me.viewer) tab = 'overview';
    if (stage === 'filtration' && tab === 'overview') {
      view.innerHTML = qcard({ q: 'What changed after filtration?', desc: 'Before and after for each category: biggest drops and strongest performers.', body: '<p class="ph">Connect the filtration sheet in Settings.</p>', cls: 'wide' });
      return;
    }
    view.innerHTML = tab === 'overview' ? overview() : details();
  }

  // Send by email: the overview (anyone) or More details (team only), as a one-page PDF.
  root.querySelector('#send').onclick = () => {
    const part = tab === 'details' && !me.viewer ? 'details' : 'overview';
    const when = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    openCompose({
      title: part === 'details' ? 'Send More details' : 'Send the management overview',
      subject: `${p.name} — ${part === 'details' ? 'details' : 'registration overview'} · ${when}`,
      text: reportMessage({ title: part === 'details' ? 'More details' : 'Registration overview', project: p.name, count: data.teams, unit: 'paid teams', name: session()?.name || '' }),
      file: () => getReport([id], part),
      note: part === 'details' ? 'This PDF has names and mobiles. Send it to the team only.' : ''
    });
  };

  // The voice assistant (or a link) can open a drill-down: "marsad:drill" { key, value }, or one waiting from the page before.
  const openDrill = d => { if (!d?.key || !DRILLS[d.key]) return; if (me.viewer && !['teams', 'week', 'day', 'track', 'gov', 'stage'].includes(d.key)) return; DRILLS[d.key](d.value); };
  let loaded = false;
  const onDrill = e => { if (loaded) openDrill(e.detail); else sessionStorage.setItem('marsad.drill', JSON.stringify(e.detail)); };
  addEventListener('marsad:drill', onDrill);

  Promise.all([getMe().catch(() => ({ viewer: true })), getProject(id).catch(() => null)]).then(([m, d]) => {
    if (!alive) return; me = m;
    if (!visibleProjects(m).some(x => x.id === id)) { location.hash = '/home'; return; } // closed projects: super admin only
    data = d || {}; loaded = true;
    root.querySelector('#tabs').hidden = !!me.viewer; // overview-only people don't see that More details exists
    if (data.updated) root.querySelector('#upd').textContent = 'Updated ' + new Date(data.updated).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    draw();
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
