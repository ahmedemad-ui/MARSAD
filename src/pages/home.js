// Home: Live now (big cards) · Coming soon · Completed, then the four management questions.
// No money on Home.
import { statusOf, targetOf } from '../lib/status.js';
import { getSummary, getReport, getMe, peekSummary, peekMe, visibleProjects, warm, emitSync } from '../lib/api.js';
import { openCompose } from './mail.js';
import { reportMessage } from '../lib/report.js';
import { session } from '../lib/auth.js';
import { topbar, wireTopbar, wireInfo, qcard, bar, esc, num } from './ui.js';
import { logoImg } from '../lib/logos.js';

// "This week's focus": the top three actions, most urgent first, from the live numbers only
// (no closing dates — they keep changing — and no comparison with last year).
function decisionsOf(live) {
  const out = [], pl = (n, a, b) => num(n) + ' ' + (n === 1 ? a : b);
  for (const r of live) {
    const { p, s } = r, short = p.short, id = p.id;
    if (!r.linked) { out.push({ id, short, score: 40, text: 'Connect its registration sheet so its numbers show here.' }); continue; }
    const q = s.questions || {};
    if (q.waiting) out.push({ id, short, score: 90 + q.waiting, text: `Answer ${pl(q.waiting, 'waiting website message', 'waiting website messages')}.` });
    if (p.kind === 'robotics' && s.pending) out.push({ id, short, score: 70 + s.pending, text: `Follow up ${pl(s.pending, 'registered team that has', 'registered teams that have')} not paid yet.` });
    if (s.ideaToCheck) out.push({ id, short, score: 65 + s.ideaToCheck, text: `Review ${pl(s.ideaToCheck, 'idea', 'ideas')} marked in “MARSAD check” in the filtration sheet.` });
    if (s.toCheck) out.push({ id, short, score: 60 + s.toCheck, text: `Check ${pl(s.toCheck, 'team', 'teams')} by hand in More details → Data checks.` });
    const range = p.target?.range;
    if (range && s.byLevel) for (const [lv, [lo]] of Object.entries(range)) {
      const n = s.byLevel[lv] || 0;
      if (lo && n < lo * 0.25) out.push({ id, short, score: 55, text: `${lv} has ${num(n)} of ${num(lo)} teams — push ${lv} registration.` });
    }
    if (s.prevWeekNew >= 5 && (s.weekNew || 0) < s.prevWeekNew * 0.6) out.push({ id, short, score: 50, text: `Registrations slowed: ${num(s.weekNew || 0)} this week vs ${num(s.prevWeekNew)} the week before.` });
    if (s.girlsPct != null && s.people >= 20 && (s.girlsPct < 35 || s.girlsPct > 65)) {
      const low = s.girlsPct < 35 ? 'girls' : 'boys', share = low === 'girls' ? s.girlsPct : 100 - s.girlsPct;
      out.push({ id, short, score: 30, text: `${low === 'girls' ? 'Girls' : 'Boys'} are only ${share}% of members — reach more ${low}.` });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}

export function renderHome(root) {
  root.innerHTML = topbar('home') + '<main class="page home"><p class="loading">Loading…</p></main>';
  wireTopbar(root); wireInfo(root);
  let alive = true, renderedSig = '';

  const paint = (m, sum, staleErr = '') => {
    const sig = JSON.stringify([m?.view, sum]);
    if (sig === renderedSig && !staleErr) return;
    renderedSig = sig;
    const rows = visibleProjects(m).map(p => {
      const st = statusOf(p), s = sum[p.id] || {}, target = targetOf(p), v = s.teams || 0;
      // A project with no sheet yet has no entry in the summary: it is "not connected", never "0 teams".
      return { p, st, s, v, target, linked: !!sum[p.id], pct: target && sum[p.id] ? v / target : null };
    });
    const live = rows.filter(r => r.st.key === 'live');
    const soon = rows.filter(r => r.st.key === 'soon').sort((a, b) => a.st.opens.localeCompare(b.st.opens))
      .concat(rows.filter(r => r.st.key === 'unknown'));
    const done = rows.filter(r => ['done', 'closed'].includes(r.st.key));

    const season = live.reduce((n, r) => n + r.v, 0);
    const behind = live.filter(r => r.linked && r.pct !== null && r.pct < .5).sort((a, b) => a.pct - b.pct);
    const unlinked = live.filter(r => !r.linked);
    const decisions = decisionsOf(live);
    const closing = live.filter(r => r.st.closes).sort((a, b) => a.st.closes.localeCompare(b.st.closes));

    const liveCard = r => `<a class="pcard live th-${r.p.theme}" href="#/p/${r.p.id}">
        <span class="logo">${logoImg(r.p)}</span>
        <span class="nm">${esc(r.p.name)}</span>
        ${r.linked ? `<span class="big">${num(r.v)}</span>
        <span class="of">${r.target ? 'of ' + num(r.target) + ' target' : 'teams registered'}</span>
        ${r.target ? bar(r.v, r.target, r.p.lastYear?.total) : ''}` : `<span class="big dim">—</span>
        <span class="of">Registration sheet not connected yet</span>`}
        ${r.s.weekNew ? `<span class="wk">+${num(r.s.weekNew)} this week</span>` : ''}
      </a>`;
    const smallCard = (r, line) => `<a class="pcard small" href="#/p/${r.p.id}">
        <span class="logo">${logoImg(r.p)}</span>
        <span><span class="nm">${esc(r.p.short)}</span><span class="of">${esc(line)}</span></span></a>`;

    root.querySelector('main').innerHTML = `
      ${staleErr ? `<p class="loaderr" role="alert"><b>Could not refresh live numbers.</b> Showing last saved data (${esc(staleErr)}).</p>` : ''}
      <section class="hero"><div><h1>Good to see you.</h1><p>${live.length} project${live.length === 1 ? ' is' : 's are'} open now.</p></div>
        <button class="primary" type="button" id="send-all">Send overview by email</button></section>

      <h2 class="sec">Live now</h2>
      <div class="grid live-grid">${live.map(liveCard).join('') || '<p class="empty">No project is open right now.</p>'}</div>

      <div class="grid q-grid">
        ${qcard({ q: 'This week\'s focus', desc: 'Top 3 actions from the live numbers.', body: decisions.length ? `<ol class="decisions">${decisions.map(d => `<li><a href="#/p/${d.id}">${esc(d.short)}</a> — ${esc(d.text)}</li>`).join('')}</ol>` : '<p class="ok">✓ Nothing urgent this week.</p>',
          info: 'Picked from the live numbers of the open projects, most urgent first: unanswered website messages, teams that have not paid, ideas to check, teams to check by hand, a track far behind its target, a sharp weekly drop, a sheet not connected, then the girls / boys balance.', cls: 'wide' })}
      </div>
      <div class="grid home-kpis">
        ${qcard({ q: 'How many joined this season?', desc: 'Teams registered across all open projects.', body: `<span class="big">${num(season)}</span><span class="of">teams</span>`, take: live.length ? `${live.map(r => r.p.short + ' ' + (r.linked ? num(r.v) : 'not connected')).join(' · ')}` : '', info: 'Counts teams in projects that are open now. Closed projects are not included.' })}
        ${qcard({ q: 'Which projects are behind?', desc: 'Open projects under half of their target.', body: behind.length || unlinked.length ? `<ul class="list">${behind.map(r => `<li><a href="#/p/${r.p.id}">${esc(r.p.short)}</a><b>${Math.round(r.pct * 100)}%</b></li>`).join('')}${unlinked.map(r => `<li><a href="#/p/${r.p.id}">${esc(r.p.short)}</a><span class="of">sheet not connected</span></li>`).join('')}</ul>` : '<p class="ok">✓ All open projects are on track.</p>', take: behind.length ? `Push registration for ${behind[0].p.short} first.` : unlinked.length ? 'Connect the missing sheets to see their numbers.' : 'No action needed now.', info: 'Target = the target in Settings, or last year + 10% when none is set.' })}
        ${qcard({ q: 'What closes next?', desc: 'Registration deadlines coming up.', body: closing.length ? `<ul class="list">${closing.map(r => `<li><a href="#/p/${r.p.id}">${esc(r.p.short)}</a><b>${new Date(r.st.closes).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</b></li>`).join('')}</ul>` : '<p class="ph">Add closing dates in Settings.</p>' })}
      </div>
      <div class="grid q-grid">
        ${qcard({ q: 'Messages from the websites', desc: 'Contact us messages of the open projects. Tap a project to read and reply.', cls: 'wide',
          body: (() => { const ms = live.filter(r => r.s.questions); return ms.length ? `<ul class="list msgs">${ms.map(r => { const q = r.s.questions; return `<li><a href="#/p/${r.p.id}">${esc(r.p.short)}</a><span>${num(q.week)} this week · ${num(q.total)} total</span><b class="${q.waiting ? 'warnt' : ''}">${num(q.waiting ?? 0)} waiting</b><span class="okt">${num(q.replied ?? 0)} answered${q.auto ? ` (${num(q.auto)} auto)` : ''}</span></li>`; }).join('')}</ul>` : '<p class="ph">No website messages yet.</p>'; })(),
          info: 'Counted from the day MARSAD first saw each message (the form has no date). Answered = replied from MARSAD, by hand or automatically.' })}
      </div>

      ${soon.length ? `<h2 class="sec">Coming soon</h2>
      <div class="grid small-grid">${soon.map(r => smallCard(r, `${r.st.label} · target ${num(r.target)} · last year ${num(r.p.lastYear?.total)}`)).join('')}</div>` : ''}

      ${done.length ? `<h2 class="sec">Completed</h2>
      <div class="grid small-grid">${done.map(r => smallCard(r, `${r.st.label}${r.p.lastYear?.total ? ' · final ' + num(r.s.teams || r.p.lastYear.total) + ' teams' : ''}`)).join('')}</div>` : ''}
    `;
    root.querySelector('#send-all').onclick = () => {
      const ids = rows.filter(r => r.v || r.st.key === 'live').map(r => r.p.id);
      const when = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      openCompose({ title: 'Send the management overview', subject: `GIE projects — registration overview · ${when}`,
        text: reportMessage({ title: 'Registration overview of our open projects', count: ids.length, unit: 'projects', name: session()?.name || '' }),
        file: () => getReport(ids, 'overview') });
    };
  };

  // Instant 0ms render from cache when returning from a project, while syncing live numbers right away.
  const cachedSum = peekSummary(), cachedMe = peekMe();
  if (cachedSum) paint(cachedMe || {}, cachedSum);

  emitSync('syncing');
  let syncErr = '';
  Promise.all([getMe().catch(() => ({})), getSummary(false).catch(e => { syncErr = e.message; return null; })]).then(([m, sum]) => {
    setTimeout(() => dispatchEvent(new Event('marsad:loaded')));
    if (!alive) return;
    if (sum) {
      paint(m, sum);
      emitSync('ok');
      const liveIds = visibleProjects(m).filter(p => statusOf(p).key === 'live').map(p => p.id);
      warm(liveIds);
    } else {
      emitSync('error', syncErr || 'Offline');
      if (cachedSum) paint(cachedMe || {}, cachedSum, syncErr || 'Offline');
      else root.querySelector('main').innerHTML = `<p class="loaderr" role="alert"><b>Could not load projects.</b> ${esc(syncErr || 'Check your connection.')}</p>`;
    }
  });
  // Keep the numbers fresh while the page is open (quietly, in the background — never blocks the screen).
  const tick = setInterval(() => {
    if (document.hidden) return;
    getSummary(false).then(sum => { if (alive && sum) paint(peekMe() || {}, sum); }).catch(() => {});
  }, 120000);
  return () => { alive = false; clearInterval(tick); };
}
