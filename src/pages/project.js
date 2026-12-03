// One project's own page, in its competition theme.
// Tabs: Overview (management — decide fast) · More details (team — tables, checks, follow-up lists).
// Projects with filtration get a Registration ↔ Filtration switch that opens on the current stage.
import { byId } from '../data/projects.js';
import { statusOf, targetOf } from '../lib/status.js';
import { getProject } from '../lib/api.js';
import { topbar, wireTopbar, wireInfo, qcard, bar, esc, num } from './ui.js';

export function renderProject(root, id) {
  const p = byId(id);
  if (!p) { location.hash = '/home'; return; }
  const st = statusOf(p), target = targetOf(p);
  let tab = 'overview', stage = 'registration', alive = true, data = {};

  root.innerHTML = topbar() + `<main class="page project th-${p.theme}">
    <header class="phead">
      <div class="art" aria-hidden="true"></div>
      <span class="logo"><img src="logos/${p.logo}" alt=""></span>
      <div><h1>${esc(p.name)}</h1><p><span class="st st-${st.key}">${esc(st.label)}</span></p></div>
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

  function overview() {
    const v = data.teams || 0, last = p.lastYear?.total;
    const pct = target ? Math.round(v / target * 100) : null;
    const tracks = p.tracks && data.byTrack ? `<ul class="tracks">${p.tracks.map(t => `<li><span>${esc(t)}</span><b>${num(data.byTrack[t] || 0)}</b>${p.lastYear?.byTrack?.[t] ? `<em>last year ${num(p.lastYear.byTrack[t])}</em>` : ''}</li>`).join('')}</ul>` : '<p class="ph">Tracks show once the sheet is connected.</p>';
    return `
      ${qcard({ q: 'What should we do now?', desc: 'Recommendations from this project\'s numbers: note · why it matters · suggestion · priority.', body: '<p class="ph">Recommendations appear once the live sheet is connected.</p>', cls: 'wide' })}
      <div class="grid q-grid">
        ${qcard({ q: 'Are we on target?', desc: `Teams registered against this year\'s target.`, body: `<span class="big">${num(v)}</span><span class="of">${target ? 'of ' + num(target) : ''}</span>${target ? bar(v, target, last) : ''}`, take: pct === null ? '' : pct >= 100 ? 'Target reached.' : `${pct}% of target${last ? ` · last year ${num(last)}` : ''}.`, info: 'Target = Settings, or last year + 10% if none is set. The small mark is last year.' })}
        ${qcard({ q: 'Which track is strongest?', desc: 'Teams in each track this year.', body: tracks })}
        ${p.kind !== 'robotics' ? qcard({ q: 'How many girls joined?', desc: 'Share of girls this year.', body: data.girlsPct != null ? `<span class="big">${data.girlsPct}%</span>` : '<p class="ph">—</p>' }) : ''}
        ${p.governorates === 'management' ? qcard({ q: 'Where do teams come from?', desc: 'Teams by governorate.', body: '<p class="ph">Governorate map shows once the sheet is connected.</p>' }) : ''}
        ${p.emirates ? qcard({ q: 'Which emirates joined?', desc: 'Teams by emirate.', body: '<p class="ph">Emirates chart shows once the sheet is connected.</p>' }) : ''}
        ${p.kind === 'ideas' ? qcard({ q: 'What are teams building?', desc: 'Ideas grouped by label (AI reads Arabic + English).', body: '<p class="ph">Ideas chart shows once labelling runs.</p>', info: 'Unclear ideas go to “Needs review” — the team picks the label with one click.' }) : ''}
      </div>`;
  }

  function details() {
    const money = p.kind === 'robotics'
      ? qcard({ q: 'Teams and income per track', desc: 'Ministry teams join free; every other team pays before registering.', body: `<table class="tbl"><thead><tr><th>Track</th><th>Teams</th><th>Ministry</th><th>Paying</th><th>Fee</th><th>Income</th></tr></thead><tbody>${(p.tracks || []).map(t => `<tr><td>${esc(t)}</td><td>—</td><td>—</td><td>—</td><td>${p.fee?.byTrack ? num(p.fee.byTrack[t]) + ' ' + p.fee.currency : num(p.fee?.amount) + ' ' + (p.fee?.currency || '')}</td><td>—</td></tr>`).join('')}</tbody></table>`, take: '', info: 'Income = paying teams × fee. Ministry teams are added by Ahmed (they are not in the sheet).', cls: 'wide' })
      : '';
    return `<div class="grid q-grid">${money}
      ${qcard({ q: 'Data checks', desc: 'Duplicates, missing fields and rows that need review.', body: '<p class="ph">Shows once the sheet is connected.</p>', cls: 'wide' })}
      ${qcard({ q: 'Follow-up lists', desc: 'Lists for the team to act on.', body: '<p class="ph">Shows once the sheet is connected.</p>', cls: 'wide' })}</div>`;
  }

  function draw() {
    const view = root.querySelector('#view');
    if (stage === 'filtration' && tab === 'overview') {
      view.innerHTML = qcard({ q: 'What changed after filtration?', desc: 'Before and after for each category: biggest drops and strongest performers.', body: '<p class="ph">Connect the filtration sheet in Settings.</p>', cls: 'wide' });
      return;
    }
    view.innerHTML = tab === 'overview' ? overview() : details();
  }

  getProject(id).catch(() => null).then(d => { if (!alive) return; data = d || {}; draw(); });
  return () => { alive = false; };
}
