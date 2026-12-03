// One project's own page, in its competition theme.
// Overview = management: each card answers one question, with a description line and a takeaway
// (target vs actual, pace, variance, risk, next action — the way a PMP status report reads).
// More details = the team: money (robotics only), places, kits, data checks.
import { byId } from '../data/projects.js';
import { statusOf, targetOf } from '../lib/status.js';
import { getSettings } from '../lib/store.js';
import { getProject } from '../lib/api.js';
import { topbar, wireTopbar, wireInfo, qcard, bar, esc, num } from './ui.js';

const DAY = 864e5;
const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);

// Horizontal bars, one row per item, value at the end of the bar.
function rows(map, { max, last = {}, limit = 12 } = {}) {
  const list = Object.entries(map || {}).sort((a, b) => b[1] - a[1]).slice(0, limit);
  if (!list.length) return '<p class="ph">No registrations yet.</p>';
  const top = max || Math.max(...list.map(r => r[1]), ...Object.values(last), 1);
  return `<ul class="hbars">${list.map(([k, v]) => `<li><span class="k">${esc(k)}</span><span class="t"><i style="width:${v / top * 100}%"></i>${last[k] != null ? `<em style="left:${last[k] / top * 100}%" title="Last year ${num(last[k])}"></em>` : ''}</span><b>${num(v)}</b></li>`).join('')}</ul>`;
}

// Registrations per day as a small column chart (last 21 days).
function daily(byDay) {
  const days = [], end = new Date(); end.setHours(0, 0, 0, 0);
  for (let i = 20; i >= 0; i--) { const d = new Date(end - i * DAY); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; days.push([d, byDay?.[k] || 0]); }
  const m = Math.max(1, ...days.map(d => d[1]));
  return `<div class="cols" role="img" aria-label="Teams per day, last 3 weeks">${days.map(([d, v]) => `<span title="${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${v}"><i style="height:${v / m * 100}%"></i></span>`).join('')}</div>
    <p class="axis"><span>${days[0][0].toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><span>Today</span></p>`;
}

export function renderProject(root, id) {
  const p = byId(id);
  if (!p) { location.hash = '/home'; return; }
  const st = statusOf(p), target = targetOf(p);
  let tab = 'overview', stage = 'registration', alive = true, data = {};

  root.innerHTML = topbar() + `<main class="page project th-${p.theme}">
    <header class="phead">
      <div class="art" aria-hidden="true"></div>
      <span class="logo"><img src="logos/${p.logo}" alt=""></span>
      <div><h1>${esc(p.name)}</h1><p><span class="st st-${st.key}">${esc(st.label)}</span> <span class="upd" id="upd"></span></p></div>
    </header>
    <div class="tabs">
      ${p.hasFiltration ? `<div class="seg" role="group" aria-label="Stage"><button data-stage="registration" aria-pressed="true">Registration overview</button><button data-stage="filtration" aria-pressed="false">Filtration overview</button></div>` : ''}
      <div class="seg" role="tablist"><button role="tab" data-tab="overview" aria-selected="true">Overview</button><button role="tab" data-tab="details" aria-selected="false">More details</button></div>
    </div>
    <section id="view"><p class="loading">Loading…</p></section>
  </main>`;
  wireTopbar(root); wireInfo(root);

  root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; root.querySelectorAll('[data-tab]').forEach(o => o.setAttribute('aria-selected', o === b)); draw(); });
  root.querySelectorAll('[data-stage]').forEach(b => b.onclick = () => { stage = b.dataset.stage; root.querySelectorAll('[data-stage]').forEach(o => o.setAttribute('aria-pressed', o === b)); draw(); });

  function pace() {
    const v = data.teams || 0, closes = st.closes || p.dates?.closes;
    if (!target || !closes) return null;
    const weeksLeft = Math.max(.1, (new Date(closes) - Date.now()) / (7 * DAY));
    const need = Math.max(0, Math.ceil((target - v) / weeksLeft));
    return { need, now: data.weekNew || 0, weeksLeft: Math.ceil(weeksLeft), gap: Math.max(0, target - v) };
  }

  function overview() {
    const v = data.teams || 0, last = p.lastYear?.total, pc = pace();
    const onPace = pc && pc.now >= pc.need;
    const trend = data.prevWeekNew != null ? (data.weekNew || 0) - data.prevWeekNew : null;
    const lastTracks = p.lastYear?.byTrack || {};
    const topTrack = Object.entries(data.byTrack || {}).sort((a, b) => b[1] - a[1])[0];
    const cards = [
      qcard({ q: 'Are we on target?', desc: 'Paid teams against this year’s target. The white mark is last year.',
        body: `<span class="big">${num(v)}</span><span class="of">${target ? `of ${num(target)} target · ${pct(v, target)}%` : 'teams'}</span>${target ? bar(v, target, last) : ''}`,
        take: !target ? '' : v >= target ? 'Target reached.' : `${num(target - v)} teams to go${last ? ` · last year ended at ${num(last)}` : ''}.`,
        info: 'Target = Settings, or last year + 10% when none is set. Only paid registrations count as teams.' }),
      pc ? qcard({ q: 'Are we moving fast enough?', desc: `Teams needed per week to reach the target before registration closes (${pc.weeksLeft} weeks left).`,
        body: `<div class="duo"><div><span class="big ${onPace ? 'good' : 'warn'}">${num(pc.now)}</span><span class="of">this week</span></div><div><span class="big dim">${num(pc.need)}</span><span class="of">needed per week</span></div></div>`,
        take: pc.gap === 0 ? 'Target reached — keep the pace for a safe margin.' : onPace ? 'On pace. Keep the current outreach.' : `Behind pace by ${num(pc.need - pc.now)} teams a week. Push outreach to schools now.`,
        info: trend == null ? '' : `Week before: ${num(data.prevWeekNew)} teams (${trend >= 0 ? '+' : ''}${trend}).` }) : '',
      qcard({ q: 'Is registration speeding up?', desc: 'Paid teams per day, last three weeks.', body: daily(data.byDay),
        take: trend == null ? '' : trend > 0 ? `Up ${trend} on the week before.` : trend < 0 ? `Down ${-trend} on the week before.` : 'Same as the week before.' }),
      qcard({ q: 'Which class is strongest?', desc: 'Paid teams per class this year.', body: rows(data.byTrack, { last: lastTracks }),
        take: topTrack ? `${topTrack[0]} leads with ${num(topTrack[1])} teams.` : '' }),
      data.pending != null ? qcard({ q: 'Who registered but did not pay?', desc: 'Teams with no order ID yet — they have not finished the payment step.',
        body: `<span class="big ${data.pending ? 'warn' : ''}">${num(data.pending)}</span><span class="of">teams waiting</span>`,
        take: data.pending ? 'Follow up with these supervisors this week — each one is a team we nearly have.' : 'No one is stuck at payment.',
        info: 'They are listed for the team in More details. They are not counted as teams.' }) : '',
      qcard({ q: 'How many girls joined?', desc: 'Share of girls among the members of paid teams.',
        body: data.girlsPct != null ? `<span class="big">${data.girlsPct}%</span><span class="of">${num(data.girls)} girls of ${num(data.people)} members</span>` : '<p class="ph">Shows when members are registered.</p>' })
    ];
    if (p.governorates === 'management') cards.push(qcard({ q: 'Where do teams come from?', desc: 'Teams by governorate.', body: rows(data.byGovernorate) }));
    if (p.emirates) cards.push(qcard({ q: 'Which emirates joined?', desc: 'Teams by emirate.', body: rows(data.byEmirate) }));
    if (p.kind === 'ideas') cards.push(qcard({ q: 'What are teams building?', desc: 'Ideas grouped by label (AI reads Arabic + English).', body: '<p class="ph">Ideas chart shows once labelling runs.</p>', info: 'Unclear ideas go to “Needs review” — the team picks the label with one click.' }));
    return `<div class="grid q-grid">${cards.join('')}</div>`;
  }

  function details() {
    const s = getSettings(p.id), parts = [];
    if (p.kind === 'robotics') {
      const ministry = s.ministry || '';
      parts.push(qcard({ q: 'Income from registration', desc: 'Sum of completed payments. Ministry teams join free and are not in the sheet.',
        body: `<span class="big">${data.income != null ? num(Math.round(data.income)) : '—'}</span><span class="of">${esc(data.currency || p.fee?.currency || '')} · ${num(data.teams)} paying teams</span>${ministry ? `<p class="of">Ministry teams (added by hand): ${esc(ministry)}</p>` : ''}`,
        info: `Fee: ${p.fee?.amount ? num(p.fee.amount) + ' ' + p.fee.currency + ' per team (EGP equivalent at the day’s rate)' : Object.entries(p.fee?.byTrack || {}).map(([k, v]) => `${k} ${num(v)} ${p.fee.currency}`).join(' · ')}. Amounts come from the payment column.`, cls: 'wide' }));
    }
    if (data.kits && Object.keys(data.kits).length) {
      const need = Object.entries(data.kits).filter(([k]) => k !== 'Has a kit').reduce((n, [, v]) => n + v, 0);
      parts.push(qcard({ q: 'Who needs a kit, and which one?', desc: 'Paid teams that asked for a kit, by kit type.', body: rows(data.kits),
        take: `${num(need)} kits to prepare.`, info: 'Kit type comes from the form, or from the amount paid: registration $250 + Drive pack $140 / Kit without battery $170 / Full kit $200, at the day\u2019s dollar rate. If it cannot be told apart it shows as Kit type unknown.' }));
    }
    if (data.questions) {
      const qd = data.questions;
      parts.push(qcard({ q: 'Questions from the website', desc: 'Messages from the Contact us form.',
        body: `<div class="duo"><div><span class="big ${qd.today ? 'warn' : ''}">${num(qd.today)}</span><span class="of">today</span></div><div><span class="big dim">${num(qd.yesterday)}</span><span class="of">yesterday</span></div></div><p class="of">${num(qd.week)} this week · ${num(qd.total)} in total</p>`,
        take: qd.today ? 'Answer today\u2019s questions before the end of the day.' : 'No new questions today.' }));
    }
    const fu = data.followUp;
    const table = list => list.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Team</th><th>Supervisor</th><th>Mobile</th><th>School / organisation</th><th>Class</th></tr></thead><tbody>${list.map(r => `<tr><td>${esc(r.team)}</td><td>${esc(r.supervisor)}</td><td class="nowrap"><a href="tel:${esc(String(r.phone).replace(/[^+\d]/g, ''))}">${esc(r.phone)}</a></td><td>${esc(r.org)}</td><td>${esc(r.track)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="ok">\u2713 Nobody to follow up.</p>';
    if (fu) {
      parts.push(qcard({ q: 'Paid, but team names not added yet', desc: 'These supervisors paid but have not filled in their team members. Call them to finish.', body: table(fu.noMembers), cls: 'wide' }));
      parts.push(qcard({ q: 'Registered, but not paid yet', desc: 'No order ID yet, so they are not counted as teams.', body: table(fu.notPaid), cls: 'wide' }));
    }
    parts.push(qcard({ q: 'Data checks', desc: 'Things to clean in the sheet.', body: `<ul class="list">
      <li><span>Registered, not paid</span><b>${num(data.pending || 0)}</b></li>
      <li><span>Paid, team names missing</span><b>${num(data.followUp?.noMembers?.length || 0)}</b></li>
      <li><span>Governorate needs review</span><b>${num(data.byGovernorate?.['Needs review'] || 0)}</b></li>
      <li><span>Test registrations hidden</span><b>${num(data.hiddenTests || 0)}</b></li></ul>`, cls: 'wide' }));
    return `<div class="grid q-grid">${parts.join('')}</div>`;
  }

  function draw() {
    const view = root.querySelector('#view');
    if (stage === 'filtration' && tab === 'overview') {
      view.innerHTML = qcard({ q: 'What changed after filtration?', desc: 'Before and after for each category: biggest drops and strongest performers.', body: '<p class="ph">Connect the filtration sheet in Settings.</p>', cls: 'wide' });
      return;
    }
    view.innerHTML = tab === 'overview' ? overview() : details();
  }

  getProject(id).catch(() => null).then(d => {
    if (!alive) return; data = d || {};
    if (data.updated) root.querySelector('#upd').textContent = 'Updated ' + new Date(data.updated).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    draw();
  });
  return () => { alive = false; };
}
