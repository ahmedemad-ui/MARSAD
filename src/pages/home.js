// Home: the projects by country (open, opening, last edition, closed; most registrations first), then the four management questions.
// No money on Home.
import { REGIONS, lastEdition, sortProjects, statusOf, targetOf } from '../lib/status.js';
import { getSummary, getReport, getMe, peekSummary, peekMe, visibleProjects, warm, emitSync, savedAge, markStale } from '../lib/api.js';
import { openCompose } from './mail.js';
import { reportMessage } from '../lib/report.js';
import { session } from '../lib/auth.js';
import { topbar, wireTopbar, wireInfo, qcard, bar, esc, num, loader } from './ui.js';
import { PROJECTS } from '../data/projects.js';
import { logoImg } from '../lib/logos.js';
import { homeName, decisionsOf, highlightsOf, sameDay, pct, daysSinceOpen } from '../lib/insight.js';

export function renderHome(root) {
  root.innerHTML = topbar('home') + `<main class="page home">${loader()}</main>`;
  wireTopbar(root); wireInfo(root);
  let alive = true, renderedSig = '';

  const paint = (m, sum, staleErr = '') => {
    const sig = JSON.stringify([m?.view, sum]);
    if (sig === renderedSig && !staleErr) return;
    renderedSig = sig;
    const rows = sortProjects(visibleProjects(m), sum).map(p => {
      const st = statusOf(p), s = sum[p.id] || {}, target = targetOf(p), v = s.teams || 0;
      // A project with no sheet yet has no entry in the summary: it is "not connected", never "0 teams".
      return { p, st, s, v, target, linked: !!sum[p.id], pct: target && sum[p.id] ? v / target : null, sd: sum[p.id] ? sameDay(p, s) : null };
    });
    const live = rows.filter(r => r.st.key === 'live');
    // Projects this person cannot open: named, with a plain reason, never a dead link.
    const rest = PROJECTS.filter(p => !rows.some(r => r.p.id === p.id));
    const restLine = p => (statusOf(p).key === 'soon' ? 'Registration is not open yet' : statusOf(p).key === 'live' ? 'Not shown right now' : 'Closed · nothing to show right now');

    const season = live.reduce((n, r) => n + r.v, 0);
    const behind = live.filter(r => r.linked && r.pct !== null && r.pct < .5).sort((a, b) => a.pct - b.pct);
    const unlinked = live.filter(r => !r.linked);
    // "0 of 160 paid teams so far" / "57 of 450 teams registered": what the % counts, out of what.
    const regLine = r => `${num(r.v)} of ${num(r.target)} ${r.p.kind === 'robotics' ? 'paid teams so far' : 'teams registered'}`;
    const mgmt = !!m?.viewer, decisions = mgmt ? highlightsOf(live) : decisionsOf(live);
    const closing = live.filter(r => r.st.closes).sort((a, b) => a.st.closes.localeCompare(b.st.closes));

    const liveCard = r => `<a class="pcard live th-${r.p.theme}" href="#/p/${r.p.id}">
        <span class="logo">${logoImg(r.p)}</span>
        <span class="nm">${esc(r.p.name)}</span>
        <span class="edition on">Open now</span>
        ${r.linked ? `<span class="big">${num(r.v)}</span>
        <span class="of">${r.p.kind === 'robotics' ? 'paid teams' : 'teams registered'}${r.target ? ` · ${pct(r.v, r.target)}% of the target (${num(r.target)} ${r.p.kind === 'robotics' ? 'paid teams' : 'teams'})` : ''}</span>
        ${r.target ? bar(r.v, r.target, null) : ''}
        ${r.sd ? `<span class="of ex">${num(r.v)} ${r.v === 1 ? 'team' : 'teams'} registered in the first ${num(r.sd.day)} days of registration. Last year's first ${num(r.sd.day)} days: ${num(r.sd.at.all)} ${r.sd.at.all === 1 ? 'team' : 'teams'}${r.v - r.sd.at.all > 0 ? `, so ${num(r.v - r.sd.at.all)} more ${r.v - r.sd.at.all === 1 ? 'team' : 'teams'} this year` : ''}. The bar is full at the minimum target (${num(r.target)} teams).</span>` : ''}
        ${r.p.kind === 'robotics' && r.s.pending ? `<span class="wk warnt">${num(r.s.pending)} ${r.s.pending === 1 ? 'team' : 'teams'} registered, not paid yet</span>` : ''}` : `<span class="big dim">—</span>
        <span class="of">${r.p.autoSheet ? 'Registration is open. No teams yet.' : 'Registration sheet not connected yet'}</span>`}
        ${(w => w ? `<span class="wk">+${num(w)} ${w === 1 ? 'team' : 'teams'} in the last 7 days, today included</span>` : '')(r.s.byDay ? daysSinceOpen(r.p, r.s).slice(-7).reduce((t, d) => t + d[1], 0) : (r.s.weekNew || 0))}
      </a>`;
    const lastCard = r => `<a class="pcard live last th-${r.p.theme}" href="#/p/${r.p.id}">
        <span class="logo">${logoImg(r.p)}</span>
        <span class="nm">${esc(r.p.name)}</span>
        <span class="edition">${esc(lastEdition(r.p, r.s))}</span>
        <span class="big">${num(r.v)}</span>
        <span class="of">${esc(r.p.flex?.who || 'teams')} registered</span>
        <span class="of ex">These are the numbers of the last edition. Registration is closed.</span>
      </a>`;
    const longDate = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const soonCard = r => `<a class="pcard live th-${r.p.theme}" href="#/p/${r.p.id}">
        <span class="logo">${logoImg(r.p)}</span>
        <span class="nm">${esc(r.p.name)}</span>
        <span class="edition soon">Not open yet</span>
        ${r.st.opens ? `<span class="when">${esc(longDate(r.st.opens))}</span><span class="of">Registration opens on this day${r.target ? ` · target ${num(r.target)} teams` : ''}</span>` : ''}
      </a>`;
    // Nothing to open: a small card with the reason. For the super admin it still opens.
    const offCard = (p, open) => { const inner = `<span class="logo">${logoImg(p)}</span><span><span class="nm">${esc(p.short)}</span><span class="of">${esc(open ? (statusOf(p).key === 'unknown' ? 'Dates not set yet' : statusOf(p).key === 'soon' ? 'Not open yet' : 'Closed') : restLine(p))}</span></span>`;
      return open ? `<a class="pcard small" href="#/p/${p.id}">${inner}</a>` : `<div class="pcard small off">${inner}</div>`; };
    const country = ([key, label]) => {
      const mine = rows.filter(r => r.p.region === key), off = sortProjects(rest.filter(p => p.region === key));
      const main = mine.filter(r => r.st.key === 'live' || (r.st.key === 'soon' && !r.p.quietDate) || lastEdition(r.p, r.s)), shut = mine.filter(r => !main.includes(r));
      if (!main.length && !shut.length && !off.length) return '';
      const n = main.filter(r => r.st.key === 'live').length;
      return `<section class="country"><h2 class="sec"><b>${esc(label)}</b> · ${n ? `${n} open now` : 'none open now'}</h2>
        ${main.length ? `<div class="grid live-grid">${main.map(r => (r.st.key === 'live' ? liveCard(r) : lastEdition(r.p, r.s) ? lastCard(r) : soonCard(r))).join('')}</div>` : ''}
        ${shut.length || off.length ? `<div class="grid small-grid shut">${shut.map(r => offCard(r.p, true)).join('')}${off.map(p => offCard(p, false)).join('')}</div>` : ''}</section>`;
    };

    root.querySelector('main').innerHTML = `
      ${staleErr ? `<p class="loaderr" role="alert"><b>Could not refresh live numbers.</b> Showing last saved data (${esc(staleErr)}).</p>` : ''}
      <section class="hero"><div><h1>Good to see you.</h1><p>${live.length} project${live.length === 1 ? ' is' : 's are'} open now.</p></div>
        <button class="primary" type="button" id="send-all">Send overview by email</button></section>

      ${REGIONS.map(country).join('')}

      <h2 class="sec"><b>All projects together</b></h2>
      <div class="grid q-grid">
        ${mgmt ? qcard({ q: 'This week\'s focus', desc: 'Where the open projects stand, compared with last year\'s first days of registration where last season\'s sheet is connected. Strongest results first.', body: decisions.length ? `<ol class="decisions">${decisions.map(d => `<li><a href="#/p/${d.id}">${esc(d.short)}</a> — ${esc(d.text)}</li>`).join('')}</ol>` : '<p class="ok">No open project with numbers yet.</p>',
          info: 'This year vs last year = teams registered in the first N days since registration opened this year, against the first N days of last season (robotics: paid teams). Projects with no last-season sheet show their progress only.', cls: 'wide' }) : qcard({ q: 'This week\'s focus', desc: 'The 3 most urgent things to do now, picked from today\'s numbers.', body: decisions.length ? `<ol class="decisions">${decisions.map(d => `<li><a href="#/p/${d.id}">${esc(d.short)}</a> — ${esc(d.text)}</li>`).join('')}</ol>` : '<p class="ok">✓ Nothing urgent this week.</p>',
          info: 'Picked from the live numbers of the open projects, most urgent first: unanswered website messages, teams that have not paid, ideas to check, teams to check by hand, a track with room to grow, a quieter week, a sheet not connected, then the girls / boys balance.', cls: 'wide' })}
      </div>
      <div class="grid home-kpis">
        ${qcard({ q: 'How many joined this season?', desc: 'Teams registered so far this season, in all the projects open now. Robotics projects count paid teams only.', body: `<span class="big">${num(season)}</span><span class="of">teams</span>`, take: (() => { const lk = live.filter(r => r.linked && r.target), tg = lk.reduce((t, r) => t + r.target, 0), got = lk.reduce((t, r) => t + r.v, 0);
          const each = live.map(r => homeName(r.p) + ': ' + (r.linked ? `${num(r.v)} ${r.p.kind === 'robotics' ? 'paid teams' : 'teams'}` : r.p.autoSheet ? 'no teams yet' : 'sheet not connected')).join(' · ');
          return tg ? `${num(got)} teams of a combined target of ${num(tg)} teams (${pct(got, tg)}%). ${each}` : each; })(),
          info: 'Counts teams in projects that are open now. Closed projects are not included. Robotics projects (like SeaPerch) count paid teams only; the others count every registered team.' })}
        ${qcard({ q: 'Which projects need more teams?', desc: 'Open projects that have less than half of their target so far. The % is registration progress: teams registered so far out of the target.', body: behind.length || unlinked.length ? `<ul class="list">${behind.map(r => `<li><span><a href="#/p/${r.p.id}">${esc(homeName(r.p))}</a><small class="who-split">${regLine(r)}</small></span><span class="pct-cell"><b>${Math.round(r.pct * 100)}%</b><small class="pct-sub">${r.p.kind === 'robotics' ? 'paid' : 'registered'} teams of target</small></span></li>`).join('')}${unlinked.map(r => `<li><a href="#/p/${r.p.id}">${esc(homeName(r.p))}</a><span class="of">${r.p.autoSheet ? 'no teams yet' : 'sheet not connected'}</span></li>`).join('')}</ul>` : '<p class="ok">✓ Every open project has at least half of its target.</p>', take: behind.length ? `Start with ${behind[0].p.short}: it has the most room to grow (${regLine(behind[0])}, ${Math.round(behind[0].pct * 100)}% of its target).` : unlinked.length ? 'Connect the missing sheets to see their numbers.' : 'No action needed now.', info: 'Target = the target in Settings, or last year + 10% when none is set.' })}
        ${qcard({ q: 'What closes next?', desc: 'Registration deadlines coming up.', body: closing.length ? `<ul class="list">${closing.map(r => `<li><a href="#/p/${r.p.id}">${esc(homeName(r.p))}</a><b>${new Date(r.st.closes).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</b></li>`).join('')}</ul>` : '<p class="ph">Add closing dates in Settings.</p>' })}
      </div>
      <div class="grid q-grid">
        ${qcard({ q: 'Messages from the websites', desc: 'Contact us messages of the open projects. Tap a project to read and reply.', cls: 'wide',
          body: (() => { const ms = live.filter(r => r.s.questions); return ms.length ? `<ul class="list msgs">${ms.map(r => { const q = r.s.questions; return `<li><a href="#/p/${r.p.id}">${esc(homeName(r.p))}</a><span>${num(q.week)} ${q.week === 1 ? 'message' : 'messages'} this week · ${num(q.total)} ${q.total === 1 ? 'message' : 'messages'} in total</span><b class="${q.waiting ? 'warnt' : ''}">${num(q.waiting ?? 0)} waiting for a reply</b><span class="okt">${num(q.replied ?? 0)} answered${q.auto ? ` (${num(q.auto)} auto)` : ''}</span></li>`; }).join('')}</ul>` : '<p class="ph">No website messages yet.</p>'; })(),
          info: 'Counted from the day MARSAD first saw each message (the form has no date). Answered = replied from MARSAD, by hand or automatically.' })}
      </div>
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
  if (cachedSum) { paint(cachedMe || {}, cachedSum); markStale(savedAge('summary') > 20); }

  emitSync('syncing');
  let syncErr = '';
  Promise.all([getMe().catch(() => ({})), getSummary(false).catch(e => { syncErr = e.message; return null; })]).then(([m, sum]) => {
    setTimeout(() => dispatchEvent(new Event('marsad:loaded')));
    if (!alive) return;
    markStale(false);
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
  }, 60000);
  return () => { alive = false; clearInterval(tick); markStale(false); };
}
