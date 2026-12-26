// One project's own page, in its competition theme.
// Overview = management (scientific Data Analysis & S-curve outlook): target vs actual, today's intake, pipeline coverage.
// After filtration = exact Overview cards computed from approved/filtered teams, followed by Before→After & Drive export.
// Infographic = live dark-theme visual analytics (and crisp light A4 PDF when emailed).
// AI Analysis = dedicated executive analysis tab.
// More details = balanced 2-col layout: pipeline, interested, kits (moved up), sleek income, messages, calls, checks.
import { byId } from '../data/projects.js';
import { lastEdition, sortProjects, statusOf, targetOf } from '../lib/status.js';
import { getSettings, setSettings } from '../lib/store.js';
import {
  getProject, peekProject, peekFeedback, forget, getMe, peekMe, markKit, getReport, confirmMatch, makePdf,
  visibleProjects, saveKitPlan, savePipeline, saveInterested, createFiltrationSheet, endFilter, openFilter, filState, nasaPeople, teamsData, teamsTravel, feedback, setGov,
  saveProjectSettings, getAnalysis, peekAnalysis, peekSummary, emitSync, exportSheet, savedAge, markStale
} from '../lib/api.js';
import { topbar, wireTopbar, wireInfo, qcard, bar, esc, num, loader } from './ui.js';
import { teamSizes, tracksOf, placeRows, monthsOf, firstMonth, bucketDays, endedSeason, withAllTracks, placesOf, realPlaces, cap, metrics, NOTES, beforeAfter, daysSinceOpen, todayIso, approvedOf, LEVEL_NAMES, speedOf, afterData, govRows, kitPlanRows, pct, genderPcts } from '../lib/insight.js';
import { infographic, infographicDoc, IG_CSS } from './infographic.js';
import { lyLines, lyLinesText } from './lyChart.js';
import { highDays } from '../lib/highDays.js';
import { openDrawer, col, copyText, telLink } from './drawer.js';
import { openCompose } from './mail.js';
import { openIdFix, fixHtml, FIX_TEXT } from './idfix.js';
import { teamsCardBody, openTeamsMail } from './teamsdata.js';
import { mailsCardBody, openFinalsMail } from './teamsmails.js';
import { feedbackHtml } from './feedback.js';
import { reportDoc, reportMessage, today } from '../lib/report.js';
import { session } from '../lib/auth.js';
import { showMessage, openReply } from './reply.js';
import { themeArt } from './themeArt.js';
import { logoImg } from '../lib/logos.js';
import { orgRanking, orgTakeaway, resolveTeamOrg, placeOrgRanking, placeOrgTeams, placeOrgTakeaway } from '../lib/orgs.js';

const DAY = 864e5;
const fmtDay = s => new Date(s + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function rows(map, { last = {}, limit = 12, drill = '', sort = true, empty = 'No registrations yet.' } = {}) {
  const list = (sort ? Object.entries(map || {}).sort((a, b) => b[1] - a[1]) : Object.entries(map || {})).slice(0, limit);
  if (!list.length) return `<p class="ph">${empty}</p>`;
  const top = Math.max(...list.map(r => r[1]), ...Object.values(last), 1);
  return `<ul class="hbars">${list.map(([k, v]) => `<li${drill ? ` class="drill" tabindex="0" role="button" data-drill="${drill}" data-v="${esc(k)}" aria-label="Show ${esc(k)}"` : ''}><span class="k">${esc(k)}</span><span class="t"><i style="width:${v / top * 100}%"></i>${last[k] != null ? `<em style="left:${last[k] / top * 100}%" title="Last year ${num(last[k])}"></em>` : ''}</span><b>${num(v)}</b></li>`).join('')}</ul>`;
}

// Like the target bar of Egypt, for a project with one target number.
function tbar(v, target, who) {
  const max = Math.max(v, target, 1), at = x => Math.min(100, x / max * 100);
  return `<div class="bar rng" role="img" aria-label="${num(v)} of ${num(target)}"><i style="width:${at(v)}%"></i><em class="hi" style="left:${at(target)}%" title="Target ${num(target)} ${who}"></em></div><p class="rkey"><span><i class="hi"></i>Target ${num(target)} ${who}</span></p>`;
}
const monName = (k, long) => new Date(k + '-01T00:00').toLocaleDateString('en-GB', long ? { month: 'long', year: 'numeric' } : { month: 'short' });
const monthChips = (months, cur) => `<div class="mons" role="group" aria-label="Choose a month">${months.map(x => `<button type="button" data-mon="${x.key}" class="${x.key === cur ? 'on' : ''}"${x.n ? '' : ' disabled'} aria-pressed="${x.key === cur}">${monName(x.key)} <b>${num(x.n)}</b></button>`).join('')}</div>`;

function daily(p, srcData, unit = 'teams', month = '', lyData = null) {
  const all = daysSinceOpen(p, srcData), long = bucketDays(p, all).unit !== 'day', months = long ? monthsOf(all) : [], cur = long ? (months.some(x => x.key === month && x.n) ? month : firstMonth(p, months)) : '';
  const days = long ? months.find(x => x.key === cur).days : all, lastDay = all[all.length - 1][0];
  // The approved view has no last-season record of its own: its high-day number comes from last season's registrations.
  const hd = highDays(p, srcData.lastYearLive || !lyData ? srcData : { ...srcData, lastYearLive: lyData.lastYearLive }, all, {}, getSettings(p.id).highDay), hiN = hd.fromSettings ? hd.need : null; // high days: a dashed line at the project's number
  const m = Math.max(1, hiN || 0, ...days.map(d => d[1])); // room for the line even when no day reached it
  const peak = all.slice(0, -1).reduce((b, d) => (d[1] > b[1] ? d : b), ['', 0]);
  const every = days.length <= 10 ? 1 : Math.ceil(days.length / 8);
  const sp = speedOf(all, unit), today = all[all.length - 1][1];
  const ended = endedSeason(p), sum = all.reduce((t, d) => t + d[1], 0), bestAll = all.reduce((b, d) => (d[1] > b[1] ? d : b), ['', 0]);
  const head = ended ? `<div class="spd flat"><b>Registration is closed</b><span>${sum ? `${num(sum)} ${unit} registered from ${fmtDay(all[0][0])} to ${fmtDay(lastDay)}.` : ''}</span>
      <span class="spd-sub">${bestAll[1] ? `Best day: ${fmtDay(bestAll[0])} (${num(bestAll[1])})` : ''}</span></div>` : `<div class="spd ${sp.key}"><b>${esc(sp.label)}</b><span>${esc(sp.line)}</span>
      <span class="spd-sub">${peak[1] ? `Best day: ${fmtDay(peak[0])} (${num(peak[1])}) · ` : ''}Today so far: ${num(today)}</span></div>`;
  const bars = days.map(([k, v], i) => {
    const last = !ended && k === lastDay, d = new Date(k + 'T00:00');
    const newMonth = i === 0 || d.getDate() <= every; // first label of a month carries the month name
    const lbl = last ? 'Today' : (i % every === 0 ? (every === 1 || newMonth ? fmtDay(k) : String(d.getDate())) : '');
    return `<button type="button" class="drill${last ? ' today' : ''}" data-drill="day" data-v="${k}" title="${fmtDay(k)}: ${v}" aria-label="${fmtDay(k)}: ${v} ${unit}${last ? ' so far' : ''}">
      <em>${v ? num(v) : ''}</em><i style="height:${Math.max(v ? 3 : 0, v / m * 78)}%"></i><small>${lbl}</small></button>`;
  }).join('');
  return `${head}${long ? monthChips(months, cur) : ''}<div class="cols lab${long ? ' dense' : ''}${ended ? ' ended' : ''}" style="grid-template-columns:repeat(${days.length},minmax(0,1fr))" role="group" aria-label="${unit} per day since opening">${bars}${hiN ? `<div class="hl" style="bottom:calc(19px + ${(hiN / m * 78).toFixed(2)}%)" aria-hidden="true"><b>${num(hiN)}</b></div>` : ''}</div>
    <p class="axis spd-key"><span><i class="sw"></i>${unit[0].toUpperCase() + unit.slice(1)} that day (number on each bar)</span>${ended || (long && days[days.length - 1][0] !== lastDay) ? '' : '<span><i class="sw today"></i>Today (still counting)</span>'}${hiN ? `<span><i class="sw hl"></i>Above the dashed line = a high day: ${num(hiN)} or more ${unit} that day${hd.basisText ? ` (${esc(hd.basisText)})` : ''}</span>` : ''}${hiN ? `<span>Tap a day to see its teams${p.range || p.target?.range ? ' and why' : ''}</span>` : p.range || p.target?.range ? '' : `<span>Tap a day to see its ${p.flex?.who || 'teams'}</span>`}</p>`;
}

// "What changed after filtration?" blocks: pick 3 or 4 columns so rows come out full,
// and let the last block stretch over any space left in its row.
const baColsN = n => (n % 4 === 0 ? 4 : n % 3 === 0 ? 3 : n > 4 ? 4 : n);
const baCols = n => `grid-template-columns:repeat(${baColsN(n)},minmax(0,1fr))`;
function baFill(blocks) {
  const c = baColsN(blocks.length), left = blocks.length % c;
  if (!left) return blocks;
  const out = blocks.slice(), i = out.length - 1;
  out[i] = out[i].replace('<section class="qcard ba"', `<section class="qcard ba" style="grid-column:span ${c - left + 1}"`);
  return out;
}

// Girls and boys side by side: one split bar, both numbers, and the members with no gender (if any).
function genderBody(m) {
  if (m.girlsPct == null) return '<p class="ph">Shows when members are registered.</p>';
  const gp = m.girlsPct, bp = m.boysPct ?? 100 - gp;
  return `<div class="gnd"><div class="gnd-n"><div class="g"><span class="big">${gp}%</span><span class="of">Girls · ${num(m.girls)}</span></div>
      <div class="b"><span class="big">${bp}%</span><span class="of">Boys · ${m.boys != null ? num(m.boys) : '—'}</span></div></div>
    <div class="gnd-bar" role="img" aria-label="Girls ${gp}%, boys ${bp}%"><i class="g" style="width:${gp}%"></i><i class="b" style="width:${bp}%"></i></div>
    <p class="of">${num(m.gendered ?? m.people)} members with gender filled${m.genderMissing ? ` · ${num(m.genderMissing)} not filled` : ''}</p></div>`;
}

// Governorates as Total + GP + STEM (one tappable row each). Falls back to one number when teams have no level.
// Every governorate is shown, and teams whose governorate is not clear yet get their own last row, so the rows add up to the total.
function govTable(list, limit = 30, dot = false) {
  const rowsG = govRows(list, limit);
  if (!rowsG.length) return '<p class="ph">No governorates yet.</p>';
  const lv = rowsG.some(([, o]) => o.GP || o.STEM), top = Math.max(1, ...rowsG.map(([, o]) => o.n));
  return `<div class="gov-t${lv ? '' : ' one'}"><div class="gov-h"><span>Governorate</span><span>Total</span>${lv ? '<span>GP</span><span>STEM</span>' : ''}</div>
    ${rowsG.map(([g, o]) => `<div class="gov-r drill" tabindex="0" role="button" data-drill="gov" data-v="${esc(g)}" aria-label="Show teams from ${esc(g === 'Needs review' ? 'an unclear governorate' : g)}">
      <span class="k">${esc(g === 'Needs review' ? 'Not clear yet (needs review)' : g)}${dot && g === 'Needs review' && o.n ? RV_DOT : ''}<i class="gov-bar"><i class="gp" style="width:${(lv ? o.GP : o.n) / top * 100}%"></i>${lv ? `<i class="stm" style="width:${o.STEM / top * 100}%"></i>` : ''}</i></span>
      <b>${num(o.n)}</b>${lv ? `<span class="gp-n">${num(o.GP)}</span><span class="st-n">${num(o.STEM)}</span>` : ''}</div>`).join('')}
    ${lv ? '<p class="axis gov-key"><span><i class="sw gp"></i>GP (university)</span><span><i class="sw stm"></i>STEM (school)</span></p>' : ''}</div>`;
}

// The same table for the other projects: emirates, cities or countries, with the project's own tracks (or its people).
function placeTable(p, list, people = null) {
  const T = tracksOf(p).filter(x => list.some(x.of)), R = placeRows(p, list, T); if (!R.length) return '<p class="ph">No registrations yet.</p>';
  const top = Math.max(1, ...R.map(([, o]) => o.n)), n = T.length || (people ? 1 : 0), cols = `style="--n:${n + 1};grid-template-columns:minmax(0,1fr) 4em${` ${T.some(x => x.short.length > 9) ? '9.4em' : T.some(x => x.short.length > 5) ? '5.8em' : '4.6em'}`.repeat(n)}"`;
  return `<div class="gov-t"><div class="gov-h pt" ${cols}><span>${esc(cap(p.flex.place[0]))}</span><span>${people ? 'Teams' : 'Total'}</span>${T.length ? T.map(x => `<span>${esc(x.short)}</span>`).join('') : people ? '<span>People</span>' : ''}</div>
    ${R.map(([g, o]) => `<div class="gov-r pt drill" ${cols} tabindex="0" role="button" data-drill="country" data-v="${esc(g)}" aria-label="Show ${esc(p.flex.who)} from ${esc(g)}">
      <span class="k">${esc(g)}<i class="gov-bar">${T.length ? T.map((x, i) => `<i class="${x.cls}" style="width:${o.k[i] / top * 100}%"></i>`).join('') : `<i class="gp" style="width:${o.n / top * 100}%"></i>`}</i></span>
      <b>${num(o.n)}</b>${T.length ? o.k.map(v => `<span class="gp-n">${num(v)}</span>`).join('') : people ? `<span class="gp-n">${num(people[g] || 0)}</span>` : ''}</div>`).join('')}
    ${T.length ? `<p class="axis gov-key">${T.map(x => `<span><i class="sw ${x.cls}"></i>${esc(x.label)}</span>`).join('')}</p>` : ''}</div>`;
}

// How MARSAD filters this project, in plain words (same rules as the sheet's first page).
function filterRules(p, af) {
  const c = af?.counts || {}, n = v => (v != null ? ` <b>${num(v)}</b>` : '');
  const topic = { 'iot-eg': 'AI / IoT', deeptech: 'AI / Deep Tech', 'iot-ae': 'AI / smart tech' }[p.id] || 'the competition topic';
  const egypt = af?.mode === 'egypt' || ['iot-eg', 'deeptech'].includes(p.id), stage = p.flex?.group === 'stage', w = stage ? 'startup' : 'team';
  const r = [
    `Test registrations are removed: names with “test” or “GIE”, and GIE emails.${n(c.tests)}`,
    stage ? 'A startup that registered twice is counted once: the last registration is kept.' : 'A team that registered twice is counted once: the last registration is kept (same team name and email, same supervisor and first member, or same team name and mobile). The older one goes to “Duplicates”.',
  ];
  if (!stage) r.push('A participant cannot be the supervisor: a team with the same name in both goes to “Supervisor is a member” and is not counted. If only the supervisor’s email or mobile is a member’s, the team stays, marked in “MARSAD check”.');
  if (p.flex || egypt) r.push(
    `One person, one ${w}. The same people under another ${w} name (80% or more of the ${w}): the last registration is kept, the older one goes to “Same people” and is not counted.`,
    `One or two people of an older ${w} who joined a newer one: they are counted in the newer ${w} only. The older ${w} stays without them, marked in “MARSAD check”, and their details are kept in “Removed people”.`,
    egypt ? 'We know it is the same person by the national ID. If the ID is missing or wrong, by the email or mobile. Never by the name.' : 'We know it is the same person by the email or mobile. Never by the name.');
  if (p.id === 'iot-ae') r.push('All universities (any year) and all schools are accepted.', 'Someone who registered alone stays, marked “1 person only”.', 'A team from outside the UAE stays, marked in “MARSAD check”.');
  if (stage) r.push('Prototype, MVP, Seed and Growth go to After filtration.', `A startup with no clear stage goes to “Stage not clear”: a person decides.${n(c.schoolReview)}`, `Idea goes to “Idea Stage” and is not counted.${n(c.nonStem)}`,
    'A startup that may not be about FinTech, or has no website and no files, stays, marked in “MARSAD check”.', 'Startups brought by a partner are written in “Partner teams”: they count as registered and enter After filtration by themselves.');
  if (egypt) {
    r.push(`STEM: STEM schools only. Unclear school names go to “School Review”${n(c.schoolReview)}; other schools to “Non-STEM”${n(c.nonStem)}.`);
    r.push(`GP: graduation projects of 2027 only. Other years go to “Not 2027 GP”${n(c.notGrad2027)}.`);
    if (p.id === 'deeptech') r.push('Startups: any kind of project is accepted. The other rules apply to them too.');
  }
  if (!stage) r.push(`Ideas that may not be about ${topic} stay, marked in “MARSAD check”.${n(c.ideaCheck ?? c.unrelated)}`);
  r.push(`Then the coordinator deletes the row of every ${w} that does not qualify. A deleted ${w} never comes back, and a ${w} the coordinator puts back stays.`,
    `Numbers here = rows left in the After filtration tabs. End filter gives every ${w} left its own code and closes the sheet.`);
  return `<ol class="fil-rules">${r.map(x => `<li>${x}</li>`).join('')}</ol>`;
}

// Orange dot on anything that still needs review; it goes away by itself once the count is 0.
const RV_DOT = '<i class="rv-dot" role="img" aria-label="needs review" title="Needs review"></i>';
const big = (v, drill, cls = '', val = '') => `<button type="button" class="big drill ${cls}" data-drill="${drill}"${val ? ` data-v="${esc(val)}"` : ''} aria-label="Show who">${v}</button>`;
function rbar(v, lo, hi, last) {
  const max = Math.max(v, hi, last || 0, 1), at = x => Math.min(100, x / max * 100);
  return `<div class="bar rng" role="img" aria-label="${num(v)} of ${num(lo)} to ${num(hi)}"><i style="width:${at(v)}%"></i><em class="lo" style="left:${at(lo)}%" title="Minimum target ${num(lo)} teams"></em><em class="hi" style="left:${at(hi)}%" title="Maximum target ${num(hi)} teams"></em>${last ? `<em class="ly" style="left:${at(last)}%" title="Last year ${num(last)}"></em>` : ''}</div>
    <p class="rkey"><span><i class="lo"></i>Minimum target ${num(lo)} teams</span><span><i class="hi"></i>Maximum target ${num(hi)} teams</span>${last ? `<span><i class="ly"></i>Last year's final count ${num(last)} teams</span>` : ''}</p>`;
}

export function renderProject(root, id) {
  const p = byId(id);
  if (!p) { location.hash = '/home'; return; }
  const st = statusOf(p);
  let fbData = p.teamsForm ? peekFeedback(id) : null, fbBusy = false, tdData = null; // Teams data form: read when More details opens
  let nasaWho = null; // names and emails of NASA's teams, read once, never saved on the device
  let rulesOpen = false; // “How we filter” stays open while the page updates
  let mon = ''; // the month on the days chart of a long season
  const T = tracksOf(p); // GP and STEM in Egypt; the project's own tracks elsewhere
  let filSt; // the filtration sheet: open or closed (undefined = not asked yet)
  let tab = 'overview', alive = true, data = {}, me = peekMe() || { viewer: true }, aiCache = null, renderedSig = '';
  // AI analysis for new numbers: the saved one stays on screen while the new one is made in the background.
  let aiPending = null, aiLine = false, aiTriedFor = null;
  const robo = p.kind === 'robotics', U = robo ? 'paid teams' : p.flex ? p.flex.who : 'teams', UC = cap(U);
  const W = p.flex ? p.flex.who : 'teams', W1 = W.slice(0, -1), WC = cap(W); // “startups” in the FinTech competition, “teams” everywhere else
  const hasAutoFil = ['iot-eg', 'deeptech', 'iot-ae', 'fintech'].includes(p.id);
  const closedNote = ['closed', 'done'].includes(st.key) ? '<p class="closed-note" id="closed-note" role="note" hidden><b>Registration is closed.</b> You can still see the numbers.</p>' : '';
  const showFilTab = p.hasFiltration || hasAutoFil;
  // Green dot on the After filtration tab: always shown (it used to fade after 6.5 s, once per browser session), hidden only while that tab is open.
  const showNudge = showFilTab;

  root.innerHTML = topbar() + `<main class="page project th-${p.theme}">
    <header class="phead">
      <div class="art" aria-hidden="true">${themeArt(p.theme)}</div>
      <span class="logo">${logoImg(p)}</span>
      <div class="ph-t">
        <div class="ph-name">
          <h1>${esc(p.name)}</h1>
          <div class="pswitch-wrap" id="pswitch-wrap">
            <button class="pswitch" type="button" id="pswitch" aria-expanded="false" aria-haspopup="menu" title="Switch project" aria-label="Switch project">▾</button>
            <div class="pmenu" id="pmenu" role="menu" hidden></div>
          </div>
        </div>
        <p><span class="st st-${st.key}">${esc(st.label)}</span> <span class="updated" id="season"></span> <span class="updated" id="upd"></span></p>
      </div>
      <button class="primary send" type="button" id="send">Send by email</button>
    </header>
    <div class="tabs">
      <div class="seg" role="tablist" id="tabs">
        <button role="tab" data-tab="overview" aria-selected="true">Overview</button>
        ${showFilTab ? `<button role="tab" data-tab="filtration" aria-selected="false">After filtration${showNudge ? '<i class="fil-dot" id="tab-nudge" aria-hidden="true"></i>' : ''}</button>` : ''}
        <button role="tab" data-tab="infographic" aria-selected="false">Infographic</button>
        <button role="tab" data-tab="ai" aria-selected="false">AI Analysis</button>
        ${p.teamsForm ? '<button role="tab" data-tab="feedback" aria-selected="false">Participants’ rating</button>' : ''}
        <button role="tab" data-tab="details" aria-selected="false" id="tab-details" hidden>More details</button>
      </div>
    </div>
    ${closedNote}
    <section id="view">${loader('Reading ' + esc(p.short || p.name) + ' live…')}</section>
  </main>`;
  wireTopbar(root); wireInfo(root);


  // Project switcher dropdown
  const swBtn = root.querySelector('#pswitch'), swMenu = root.querySelector('#pmenu');
  const closeMenu = () => { swMenu.hidden = true; swBtn.setAttribute('aria-expanded', 'false'); };
  swBtn.onclick = e => {
    e.stopPropagation();
    const open = !swMenu.hidden;
    if (open) return closeMenu();
    const list = sortProjects(visibleProjects(me), peekSummary() || {});
    swMenu.innerHTML = list.map(x => `<a role="menuitem" href="#/p/${x.id}" class="${x.id === id ? 'cur' : ''}">${logoImg(x).slice(0, -1)}><span>${esc(x.name)}</span></a>`).join('');
    swMenu.hidden = false;
    // Phones: the menu spans the screen width just under the button, so no project name is cut off.
    if (innerWidth <= 720) { const b = swBtn.getBoundingClientRect().bottom; swMenu.style.top = b + 'px'; swMenu.style.maxHeight = Math.max(240, innerHeight - b - 24) + 'px'; }
    else { swMenu.style.top = ''; swMenu.style.maxHeight = ''; }
    swBtn.setAttribute('aria-expanded', 'true');
  };
  const onDocClick = e => {
    if (!e.target.closest('#pswitch-wrap')) closeMenu();
    const openPop = e.target.closest('.ig-info');
    root.querySelectorAll('.ig-info[open]').forEach(d => { if (d !== openPop) d.removeAttribute('open'); });
  };
  document.addEventListener('click', onDocClick);
  addEventListener('scroll', () => { if (!swMenu.hidden && innerWidth <= 720) closeMenu(); }, { passive: true });

  root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
    tab = b.dataset.tab;
    root.querySelectorAll('[data-tab]').forEach(o => o.setAttribute('aria-selected', o === b));
    draw();
  });

  const teams = () => data.lists?.teams || [];
  const paid = () => teams().filter(t => t.paid);
  const scopeTeams = () => (tab === 'filtration' ? approvedOf(data) : paid());
  const kitTeams = () => paid().filter(t => t.kit && t.kit !== 'No kit' && t.kit !== 'Has a kit');

  // Build Overview-shaped dataset from approved/filtered teams for the After filtration tab.
  const afterOverviewData = () => afterData(data);

  // ---------- drill-downs ----------
  const lvCol = p.kind === 'ideas' && !p.flex ? { ...col.track, label: 'Track (GP / STEM)' } : col.track;
  const orgCol = p.kind === 'ideas' ? { ...col.org, label: 'School / university' } : col.org;
  const placeCol = p.flex ? { key: 'country', label: cap(p.flex.place[0]) } : null, pplCol = { key: 'people', label: 'People', cls: 'nowrap' };
  // NASA has no supervisor, mobile or school: its people come from Ahmed's own “Everybody” sheet, when it is there.
  const whoOf = (r, k) => (nasaWho?.teams?.[`${r.country}|${String(r.team).replace(/\s+/g, ' ').trim().toLowerCase()}`] || []).map(x => x[k]).filter(Boolean);
  const nasaCols = () => [col.team, placeCol, pplCol, ...(me.viewer || !nasaWho?.sheet ? [] : [{ key: 'who', label: 'Names', html: r => whoOf(r, 'name').map(esc).join('<br>'), text: r => whoOf(r, 'name').join(' · ') }, { key: 'mails', label: 'Emails', html: r => whoOf(r, 'email').map(e => `<a href="mailto:${esc(e)}">${esc(e)}</a>`).join('<br>'), text: r => whoOf(r, 'email').join(' · ') }]), col.date];
  const baseCols = () => id === 'nasa' ? nasaCols() : me.viewer ? [col.team, lvCol, placeCol || col.gov, col.date] : [col.team, col.supervisor, col.phone, col.email, orgCol, lvCol];
  const sendList = (title, columns, desc = '') => ({ label: 'Send this list by email', run: list => {
    const cols = columns.map(c => c.key === 'shipped' ? { label: 'Shipped', text: r => r.shipped ? `Yes ${r.shippedOn || ''} ${r.shipNote || ''}`.trim() : 'Not yet' } : c).filter(c => c.key || c.text);
    const name = session()?.name || '';
    const html = reportDoc({ project: p.name, title, desc, facts: [{ v: list.length, l: 'in this list' }], columns: cols, rows: list, by: session()?.email });
    openCompose({ title: `Send: ${title}`, subject: `${p.name} — ${title} · ${today()}`,
      text: reportMessage({ title, project: p.name, count: list.length, unit: 'rows', name }),
      file: () => makePdf(`${p.name} - ${title}`, html),
      note: me.viewer ? '' : 'This PDF may have names and mobiles. Send it to the team only.' });
  } });
  const sheetAction = (title, columns) => me.viewer ? [] : [{ label: 'Save as Google Sheet', run: async list => {
    const cols = columns.filter(c => c.key !== 'save' && (c.key || c.text));
    toast('Making the sheet on your Drive…');
    try {
      const r = await exportSheet(id, title, cols.map(c => c.label || c.key), list.map(x => cols.map(c => c.text ? c.text(x) : x[c.key] ?? '')));
      toast('✓ Saved on your Drive'); window.open(r.url, '_blank', 'noopener');
    } catch (x) { toast(x.message); }
  } }];
  const contactActions = () => me.viewer ? [] : id === 'nasa' ? (nasaWho?.sheet ? [{ label: 'Email these', run: list => openCompose({ title: 'Email these people', bcc: list.flatMap(r => { const n = whoOf(r, 'name'); return whoOf(r, 'email').map((email, i) => ({ name: n[i] || r.team, email })); }), subject: `${p.name}: `, text: '' }) }] : []) : [
    { label: 'Email these', run: list => openCompose({ title: 'Email these supervisors', bcc: list.filter(r => r.email).map(r => ({ name: r.supervisor, email: r.email })), subject: `${p.name}: `, text: '' }) },
    { label: 'Copy mobiles', run: list => copyText(list.map(r => `${r.team}\t${r.supervisor}\t${r.phone}`).join('\n')).then(ok => toast(ok ? 'Copied' : 'Copy was blocked')) }
  ];
  const show = (title, desc, list, extra = {}) => {
    if (id === 'nasa' && !me.viewer) {
      if (!nasaWho) { nasaPeople().then(x => { nasaWho = x; }, () => { nasaWho = { teams: {}, failed: true }; }).then(() => { if (alive) show(title, desc, list, extra); }); return toast('Getting the names…'); }
      if (!nasaWho.sheet) desc = nasaWho.failed ? `${desc} The names could not be read now.` : `${desc} Names and emails show here after you press “Generate sheet on Drive” in More details.`;
    } const columns = extra.columns || baseCols(); return openDrawer({ title, desc, rows: list, columns, actions: [sendList(title, columns, desc), ...(extra.actions || contactActions())], onClick: extra.onClick }); };

  const DRILLS = {
    issues: v => {
      const names = { id: 'National ID wrong or missing', name: 'Name not complete or empty', email: 'Email wrong or empty' };
      const list = (data.lists?.issues || []).filter(x => !v || x.kinds.includes(v)), byLink = v === 'id' && !me.viewer && list.some(x => x.fix);
      if (v === 'id') list.push(...(data.lists?.idFixed || []));
      const isSup = r => r.who === 'Supervisor';
      const whoText = r => isSup(r) ? 'Supervisor' : `Team member ${String(r.who).replace(/^Member\s*/i, '')}`;
      const tel = (n) => n ? telLink(n) : '<span class="mute">Not in the form</span>';
      const probsOf = r => r.problems.filter(t => !v || r.kinds[r.problems.indexOf(t)] === v);
      const hasId = r => r.kinds.includes('id');
      const cols = [col.team,
        { key: 'who', label: 'Whose data is wrong', html: r => `<span class="who-tag ${isSup(r) ? 'sup' : 'mem'}">${esc(whoText(r))}</span>`, text: whoText },
        { key: 'name', label: 'Name in the form' },
        ...(v === 'id' || !v ? [{ key: 'nid', label: 'National ID in the form', cls: 'nowrap', html: r => !hasId(r) || r.nid == null ? '' : (r.nid ? `<span class="nid-bad">${esc(r.nid)}</span>` : '<span class="mute">Empty</span>'), text: r => !hasId(r) || r.nid == null ? '' : (r.nid || 'Empty') }] : []),
        ...(v === 'id' && list.some(x => x.fix) ? [{ key: 'fix', label: 'Email status', cls: 'nowrap', html: r => r.fix ? fixHtml(r) : '', text: r => r.fix ? FIX_TEXT[r.fix.status] : '' }] : []),
        { key: 'problems', label: 'What is wrong', html: r => probsOf(r).map(esc).join('<br>'), text: r => probsOf(r).join(' · ') },
        { key: 'phone', label: 'This person\'s mobile', cls: 'nowrap', html: r => tel(r.phone), text: r => r.phone },
        { key: 'supervisor', label: 'Supervisor\'s name', html: r => isSup(r) ? '<span class="mute">Same person</span>' : esc(r.supervisor || ''), text: r => isSup(r) ? 'Same person' : r.supervisor },
        { key: 'supervisorPhone', label: 'Supervisor\'s mobile', cls: 'nowrap', html: r => isSup(r) ? '<span class="mute">Same as above</span>' : tel(r.supervisorPhone), text: r => isSup(r) ? 'Same as above' : r.supervisorPhone },
        { ...col.email, label: 'This person\'s email' }, orgCol, { key: 'level', label: 'Track' }];
      const title = names[v] || 'Missing or wrong data';
      const nm = list.filter(r => !isSup(r)).length, ns = list.length - nm;
      openDrawer({ title, desc: `One row per person: ${nm} team member${nm === 1 ? '' : 's'} and ${ns} supervisor${ns === 1 ? '' : 's'}. Each row says whose data is wrong. Call that person, or their supervisor, to fix it in the form.`, rows: list, columns: cols,
        actions: [...(byLink ? [{ label: 'Send email', run: l => openIdFix({ id, project: p.name, rows: l, onDone: keys => {
            const on = new Date().toLocaleString('sv-SE', { timeZone: 'Africa/Cairo' }).slice(0, 16);
            (data.lists?.issues || []).forEach(x => { if (keys.includes(x.fixKey)) x.fix = { status: 'sent', on }; });
            forget(id); DRILLS.issues('id');
          } }) }] : []), sendList(title, cols), ...sheetAction(title, cols),
          { label: 'Copy mobiles', run: l => copyText(l.map(r => `${r.team}\t${whoText(r)}\t${r.name}\t${r.phone}\t${isSup(r) ? '' : r.supervisor}\t${isSup(r) ? '' : r.supervisorPhone}`).join('\n')).then(ok => toast(ok ? 'Copied' : 'Copy was blocked')) }] });
    },
    teams: () => show(tab === 'filtration' ? `Approved ${W}` : (robo ? 'Paid teams' : `Registered ${W}`), tab === 'filtration' ? `${WC} approved after filtration.` : (robo ? 'Every team with an order number (paid).' : 'Every registered team (duplicates keep latest submission).'), scopeTeams()),
    today: () => { const td = todayIso(); show('Registered today', `${UC} registered on ${fmtDay(td)}.`, scopeTeams().filter(t => t.date === td)); },
    // A day's teams, and what they have in common (Ahmed, Dec 13: tap a day on the Infographic's daily chart).
    day: v => { if (String(v).includes('|')) { const [a, z] = v.split('|'); return show(`Registered ${fmtDay(a)} to ${fmtDay(z)}`, `${UC} registered between these two days.`, scopeTeams().filter(t => t.date >= a && t.date <= z)); }
      const hd = highDays(p, data, daysSinceOpen(p, data), metrics(p, data), getSettings(p.id).highDay), r = hd.why(v);
      const why = r.length ? ` Why: ${r.map(x => (x.possible ? 'Possible reason: ' : '') + x.text).join('. ')}.` : (hd.hasDetails ? ` They came from many places: no single ${p.flex ? `${p.id === 'iot-ae' ? 'school, supervisor, ' : ''}${p.flex.place[0]}${T.length ? ' or track' : ''}` : 'school, supervisor, governorate or track'} stands out.` : '');
      return show(`Registered on ${fmtDay(v)}`, `${UC} that day${hd.fromSettings && hd.isHigh(v) ? ` · a high day (${num(hd.need)}+ ${U} a day)` : ''}.${why}`, scopeTeams().filter(t => t.date === v)); },
    track: v => show(`${v} category`, `${UC} in this category.`, scopeTeams().filter(t => t.track === v)),
    level: v => show(`${LEVEL_NAMES[v] || v} teams`, `${UC} in this track.`, scopeTeams().filter(t => t.level === v)),
    trk: k => { const x = T.find(y => y.key === k); if (x) show(x.label, `${UC} in ${x.label}.`, scopeTeams().filter(x.of)); },
    porg: v => { const [k, o] = String(v).split('|'), list = placeOrgTeams(scopeTeams(), k, o), r = placeOrgRanking(scopeTeams(), k).named.find(x => x.key === o); show(r?.name || o, `${UC} from ${r?.name || o}${r?.gov ? ` (${r.gov})` : ''}.`, list); },
    porgall: k => { const x = T.find(y => y.key === k), rank = placeOrgRanking(scopeTeams(), k), kind = x?.one === 'university' ? 'universities' : 'schools';
      openDrawer({ title: `All ${kind}`, desc: `Every ${x?.one || 'school'} with its number of teams. Tap a name to see its teams.`, rows: rank.named.map((r, i) => ({ idx: i + 1, name: r.name, key: r.key, gov: r.gov || '—', n: r.n })), actions: [],
        columns: [{ key: 'idx', label: '#', cls: 'nowrap' }, { key: 'name', label: cap(x?.one || 'school'), html: r => `<button class="link org-row-btn" type="button" data-porg-pick="${esc(k + '|' + r.key)}">${esc(r.name)}</button>`, text: r => r.name }, { key: 'gov', label: 'Emirate' }, { key: 'n', label: 'Teams', cls: 'nowrap', html: r => `<b>${num(r.n)}</b>`, text: r => r.n }],
        onClick: e => { const b = e.target.closest('[data-porg-pick]'); if (b) DRILLS.porg(b.dataset.porgPick); } }); },
    approved: () => show('Passed filtration', `${WC} approved after filtration.`, approvedOf(data)),
    gov: v => {
      const list = scopeTeams().filter(t => t.governorate === v);
      if (v !== 'Needs review' || me.viewer) return show(v, `${UC} from this governorate.`, list);
      const GOV_LIST = ['Cairo', 'Giza', 'Alexandria', 'Qalyubia', 'Sharqia', 'Dakahlia', 'Gharbia', 'Monufia', 'Beheira', 'Kafr El Sheikh', 'Damietta', 'Port Said', 'Ismailia', 'Suez', 'Fayoum', 'Beni Suef', 'Minya', 'Assiut', 'Sohag', 'Qena', 'Luxor', 'Aswan', 'Red Sea', 'New Valley', 'Matrouh', 'North Sinai', 'South Sinai'];
      const suggestGov = r => {
        const s = `${r.email || ''} ${r.org || ''} ${r.rawGov || ''}`.toLowerCase();
        if (/mans\.edu|nmu\.edu|mansoura|dakahl/.test(s)) return 'Dakahlia';
        if (/zu\.edu|zagazig|shark|sharq/.test(s)) return 'Sharqia';
        if (/alexu\.edu|alex/.test(s)) return 'Alexandria';
        if (/cu\.edu|asu\.edu|ain\s*shams|helwan|cairo|maadi|obour/.test(s)) return 'Cairo';
        if (/giza|october|6th|zayed|fayoum/.test(s)) return /fayoum/.test(s) ? 'Fayoum' : 'Giza';
        if (/aun\.edu|assiut|asyut/.test(s)) return 'Assiut';
        if (/tanta|gharbia/.test(s)) return 'Gharbia';
        if (/menofia|monufia|sadat/.test(s)) return 'Monufia';
        if (/bu\.edu|benha|qalyub/.test(s)) return 'Qalyubia';
        if (/suez|ismailia|port\s*said|damietta|sohag|qena|aswan|luxor|minya|beni\s*suef|beheira|kafr/.test(s)) {
          return GOV_LIST.find(g => s.includes(g.toLowerCase().split(' ')[0])) || '';
        }
        return '';
      };
      const gcols = [
        col.team,
        ...(p.levels ? [{ key: 'level', label: 'Track', html: r => `<span class="okb">${esc(r.level || '—')}</span>`, text: r => r.level || '' }] : []),
        col.org,
        { key: 'rawGov', label: 'Sheet gov', html: r => r.rawGov ? esc(r.rawGov) : '<span class="dim">(empty)</span>', text: r => r.rawGov || '(empty)' },
        col.email,
        { key: 'assign', label: 'Set governorate', html: r => {
          const sug = suggestGov(r);
          return `<div class="gov-edit"><select data-gov-sel="${esc(r.key)}" aria-label="Governorate for ${esc(r.team)}"><option value="">${sug ? `Suggested: ${sug}` : 'Choose…'}</option>${GOV_LIST.map(g => `<option value="${esc(g)}"${g === sug ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select><button class="ghost sm" type="button" data-setgov="${esc(r.key)}">Save</button></div>`;
        }, text: r => suggestGov(r) }
      ];
      return show('Needs review', 'Teams whose governorate was empty or unrecognized. Track and raw sheet value are shown; pick the right governorate and Save.', list, {
        columns: gcols,
        onClick: async (e, shown, redraw) => {
          const b = e.target.closest('[data-setgov]'); if (!b) return;
          const k = b.dataset.setgov;
          const sel = e.currentTarget.querySelector(`[data-gov-sel="${CSS.escape(k)}"]`);
          const val = sel?.value;
          if (!val) return toast('Choose a governorate first.');
          b.disabled = true;
          try {
            await setGov(id, k, val);
            const t = teams().find(x => x.key === k);
            if (t) t.governorate = val;
            const byGov = {};
            teams().filter(x => x.paid && x.governorate).forEach(x => { byGov[x.governorate] = (byGov[x.governorate] || 0) + 1; });
            data.byGovernorate = byGov;
            const idx = shown.findIndex(x => x.key === k);
            if (idx >= 0) shown.splice(idx, 1);
            forget(id); redraw(); draw(); toast(`✓ Saved ${val}`);
          } catch (err) { b.disabled = false; toast(err.message); }
        }
      });
    },
    country: v => show(v, `${UC} from this country.`, scopeTeams().filter(t => t.country === v)),
    kitplan: v => kitPlanDrawer(v),
    pipeline: () => leadDrawer('pipeline', 'Teams pipeline', 'Teams that told us they will register. Waiting rows count as promised.'),
    interested: () => leadDrawer('interested', 'Teams interested', 'Early leads who expressed interest before committing.'),
    pending: () => show('Registered, not paid yet', 'No numeric order ID yet (e.g. blank or "Ordered").', teams().filter(t => !t.paid)),
    nomembers: () => show('Paid, team members not added yet', 'Call them to fill in their team members.', paid().filter(t => !t.members)),
    stage: v => { const stList = data.funnel?.map(x => x.stage) || [], i = stList.indexOf(v); show(i ? `Reached: ${v}` : 'All registered teams', 'Teams at this stage or further.', paid().filter(t => stList.indexOf(t.stage) >= i)); },
    kit: v => (v === 'No kit' || v === 'Has a kit') ? show('No kit needed', 'Paid teams that already have a kit.', paid().filter(t => t.kit === 'No kit' || t.kit === 'Has a kit')) : kitDrawer(v === 'all' ? null : v, null),
    review: () => reviewDrawer(),
    org: v => {
      const i = String(v || '').indexOf('|');
      const lv = i >= 0 ? v.slice(0, i) : '';
      const name = i >= 0 ? v.slice(i + 1) : v;
      const list = scopeTeams().filter(t => (!lv || t.level === lv) && resolveTeamOrg(t).name === name);
      const gov = list.map(t => resolveTeamOrg(t).gov).find(Boolean);
      show(name, `${UC} from ${name}${gov ? ` (${gov})` : ''}.`, list);
    },
    orgall: lv => {
      const kind = lv === 'GP' ? 'universities' : 'schools';
      const kindCap = lv === 'GP' ? 'University' : 'School';
      const rank = orgRanking(scopeTeams(), lv);
      const allRows = rank.named.map((r, idx) => ({ idx: idx + 1, name: r.name, gov: r.gov || '—', n: r.n }));
      if (rank.review.n) allRows.push({ idx: '—', name: 'Needs review', gov: '—', n: rank.review.n });
      const title = `All ${kind} (${lv}${tab === 'filtration' ? ' · after filtration' : ''})`;
      const ocols = [
        { key: 'idx', label: '#', cls: 'nowrap' },
        { key: 'name', label: kindCap, html: r => `<button class="link org-row-btn" type="button" data-org-pick="${esc(lv + '|' + r.name)}">${esc(r.name)}</button>`, text: r => r.name },
        { key: 'gov', label: 'Governorate' },
        { key: 'n', label: 'Teams', cls: 'nowrap', html: r => `<b>${num(r.n)}</b>`, text: r => r.n }
      ];
      openDrawer({
        title,
        desc: `${num(rank.named.length)} ${kind} · ${num(rank.total)} ${tab === 'filtration' ? 'approved teams' : 'teams'}. Tap a ${lv === 'GP' ? 'university' : 'school'} to see its teams.`,
        rows: allRows,
        columns: ocols,
        actions: [sendList(title, ocols), ...sheetAction(title, ocols)],
        onClick: e => { const b = e.target.closest('[data-org-pick]'); if (b) DRILLS.org(b.dataset.orgPick); }
      });
    },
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

  root.addEventListener('toggle', e => { if (e.target.matches?.('.fil-how')) rulesOpen = e.target.open; }, true);
  root.addEventListener('click', e => { const b = e.target.closest('[data-mon]'); if (!b) return; mon = b.dataset.mon; const y = scrollY; draw(); scrollTo(0, y); root.querySelector(`[data-mon="${mon}"]`)?.focus({ preventScroll: true }); });
  root.addEventListener('click', e => { const d = e.target.closest('[data-drill]'); if (d && DRILLS[d.dataset.drill]) DRILLS[d.dataset.drill](d.dataset.v); });
  root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('li[data-drill]')) { e.preventDefault(); e.target.click(); } });

  function overviewCards(srcData, { filtered = false } = {}) {
    const m = metrics(p, srcData), v = m.v, sd = !filtered ? metrics(p, data).sd : null;
    // Last year is compared only over the first N days of registration (its own card below). Last year's final count
    // is never shown on target bars (Ahmed, Dec 12): comparing a season's first days with last season's end misleads.
    const full = metrics(p, data), last = null;
    const F0 = p.flex || {}, topTrack = Object.entries(srcData.byTrack || {}).sort((a, b) => b[1] - a[1])[0];
    const cards = [];
    if (m.range) {
      const R = m.range, P = R.parts;
      cards.push(qcard({ q: filtered ? 'How many approved teams, against the target?' : 'How close is the total to the target?', desc: `${filtered ? 'Teams that passed filtration' : 'All registered teams'} against this year’s target of ${num(R.low)} to ${num(R.high)} teams (GP ${P.GP[0]}–${P.GP[1]} teams + STEM ${P.STEM[0]}–${P.STEM[1]} teams).`,
        body: `${big(num(v), 'teams')}<span class="of">${pct(v, R.low)}% of the minimum target (${num(R.low)} teams)${v < R.low ? ` · ${num(R.low - v)} teams still needed` : ''}</span>${rbar(v, R.low, R.high, last)}`,
        info: `Total target = GP target + STEM target (${num(R.low)} to ${num(R.high)} teams). % = teams so far ÷ the minimum target (${num(R.low)} teams).${last ? ` Grey line = last year's final count (${num(last)} teams).` : ''}`,
        note: NOTES.target(m) }));
      ['GP', 'STEM'].forEach(k => {
        const r = P[k], lv = m.byLevel?.[k] || 0, ly = last ? full.lastByLevel?.[k] : null;
        cards.push(qcard({ q: filtered ? `How many ${k} teams are approved, against the target?` : `How close is ${k} to its target?`, desc: `${filtered ? 'Teams that passed filtration' : 'Registered teams'} from ${k === 'GP' ? 'universities (graduation projects)' : 'schools (STEM)'}, against a target of ${r[0]} to ${r[1]} teams.`,
          body: `${big(num(lv), 'level', lv >= r[0] ? 'good' : '', k)}<span class="of">${pct(lv, r[0])}% of the minimum target (${r[0]} teams)${lv < r[0] ? ` · ${num(r[0] - lv)} teams still needed` : ''}</span>${rbar(lv, r[0], r[1], ly)}`,
          info: `Teams whose track is ${k}. Target: ${r[0]} to ${r[1]} teams. % = ${k} teams ÷ ${r[0]} teams.${ly && last ? ` Grey line = last year's final ${k} count (${num(ly)} teams).` : ''}`,
          note: NOTES.level(m, k) }));
      });
      const su = m.byLevel?.Startups || 0;
      if (su) cards.push(qcard({ q: filtered ? 'How many startups are approved?' : 'How many startups registered?', desc: `${filtered ? 'Startups that passed filtration' : 'Registered startups'}. They count in the total and have no target of their own.`, body: `${big(num(su), 'level', '', 'Startups')}<span class="of">${su === 1 ? 'startup' : 'startups'}</span>`, info: 'Startups are not filtered by the kind of project. The other rules apply.' }));
    } else {
      // The same cards as Egypt AI & IoT: the total first, then one card for each track.
      const F1 = p.flex || {}, who = robo ? 'paid teams' : W, one = n => (n === 1 ? (robo ? 'paid team' : W1) : who), need = (n, t) => `${pct(n, t)}% of the target (${num(t)} ${who})${n < t ? ` · ${num(t - n)} ${one(t - n)} still needed` : n > t ? ` · ${num(n - t)} above the target` : ' · target reached'}`;
      const isIn = filtered ? `${WC} that passed filtration` : robo ? 'Paid teams' : `Registered ${W}`, all = filtered ? isIn : robo ? 'All paid teams' : `All registered ${W}`;
      if (m.target) cards.push(qcard({ q: filtered ? `How many approved ${W}, against the target?` : 'How close is the total to the target?', desc: `${all} against this year’s target of ${num(m.target)} ${who}.`,
        body: `${big(num(v), 'teams')}<span class="of">${need(v, m.target)}</span>${tbar(v, m.target, who)}${!filtered && m.promised ? `<p class="of">+ ${num(m.promised)} promised teams. If they all register: <b>${num(v + m.promised)}</b> teams (${m.coveragePct}% of the target)</p>` : ''}`,
        info: robo ? 'A team counts when its Order ID is a number (0 with voucher counts; "Ordered" is pending).' : `Every ${W1} is counted once (the last registration is kept). Test registrations are removed.`, note: NOTES.target(m) }));
      else cards.push(qcard({ q: filtered ? `How many ${W} passed?` : `How many ${W} registered?`, desc: filtered ? `${WC} that passed filtration, out of all registered ${W}.` : `Every ${W1} is counted once.`,
        body: `${big(num(v), 'teams')}<span class="of">${filtered ? `${pct(v, data.teams)}% of the ${num(data.teams)} registered ${W}` : W}</span>${filtered ? bar(v, data.teams) : ''}`, info: 'Test registrations and repeated registrations are removed.' }));
      const list = (srcData.lists?.teams || []).filter(t => t.paid !== false), cnt = x => (srcData.byTrack?.[x.key] ?? list.filter(x.of).length);
      if (v && F1.group !== 'stage') T.filter(x => cnt(x) || x.target).sort((a, b) => cnt(b) - cnt(a)).forEach(x => { const k = cnt(x), t = x.target;
        cards.push(qcard({ q: t ? (filtered ? `How many ${x.label.replace(/s$/, '').replace('High School', 'high school').replace('Grad Project', 'grad project').replace('Startup', 'startup')} teams are approved, against the target?` : `How close ${/s$/i.test(x.label) ? 'are' : 'is'} ${x.label} to ${/s$/i.test(x.label) ? 'their' : 'its'} target?`) : `How many ${W} are ${p.flex ? 'at ' : ''}${x.label}?`.replace('are at Idea or prototype', 'are at idea or prototype stage').replace('are at MVP or later', 'are at MVP stage or later'),
          desc: t ? `${isIn} in ${x.label}, against a target of ${num(t)} ${who}.` : `${isIn}: ${x.label}.`,
          body: `${big(num(k), 'trk', t && k >= t ? 'good' : '', x.key)}<span class="of">${t ? need(k, t) : `${pct(k, v)}% of the ${num(v)} ${filtered ? 'approved' : robo ? 'paid' : 'registered'} ${W}`}</span>${t ? tbar(k, t, who) : bar(k, v)}`,
          info: t ? `The target of ${x.label} is ${num(t)} ${who}. % = ${who} so far ÷ the target.` : 'From the registration sheet.' })); });
      // One card for every stage (Ahmed, Dec 23): the two groups in one bar, then each stage, most startups first.
      if (v && F1.group === 'stage') { const g = T.map(x => ({ ...x, n: cnt(x) })), top = Math.max(1, ...Object.values(srcData.byTrack || {}));
        cards.push(qcard({ q: filtered ? 'What stage are the approved startups at?' : 'What stage are the startups at?', desc: `${filtered ? 'Approved' : 'Registered'} startups by stage. Tap a stage to see its startups.`,
          body: `<div class="split2" role="img" aria-label="${g.map(x => `${x.label} ${num(x.n)}`).join(', ')}">${g.map(x => `<i class="${x.cls}" style="flex:${x.n}"></i>`).join('')}</div><p class="axis gov-key">${g.map(x => `<span><i class="sw ${x.cls}"></i>${esc(x.label)} <b>${num(x.n)}</b> (${pct(x.n, v)}%)</span>`).join('')}</p>
            <ul class="hbars">${Object.entries(withAllTracks(p, srcData.byTrack)).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<li class="drill" tabindex="0" role="button" data-drill="track" data-v="${esc(k)}" aria-label="Show ${esc(k)}"><span class="k">${esc(k)}</span><span class="t"><i class="${T.find(x => x.of({ track: k }))?.cls || ''}" style="width:${n / top * 100}%"></i></span><b>${num(n)}</b></li>`).join('')}</ul>`,
          info: 'From the “Stage of Development” question in the form. MVP or later = MVP, Seed and Growth.' })); }
      if (!filtered && F1.who && p.lastYear?.byTrack) { const L = p.lastYear, r = (lbl, a, b) => `<tr><td>${esc(lbl)}</td><td><b>${num(a)}</b></td><td>${num(b)}</td><td class="${a >= b ? 'up' : 'dn'}">${a >= b ? '+' : '−'}${num(Math.abs(a - b))}</td></tr>`;
        cards.push(qcard({ q: 'This year so far vs last year', desc: 'Registered teams this year until today, next to the final number of last year.',
          body: `<table class="lyt"><thead><tr><th></th><th>This year so far</th><th>Last year (final)</th><th>Difference</th></tr></thead><tbody>${r('All teams', v, L.total)}${T.filter(x => L.byTrack[x.key] != null).map(x => r(x.label, cnt(x), L.byTrack[x.key])).join('')}</tbody></table>`,
          take: v >= L.total ? `${num(v)} teams so far, ${num(v - L.total)} more than all of last year.` : `${num(v)} teams so far, ${pct(v, L.total)}% of last year’s final number.`,
          info: 'Last year = the final number of registrations of the last edition. Its days are not in any sheet, so the same days of the two years cannot be compared.' })); }
    }

    if (sd) {
      const row = (lbl, now, then) => { const d = now - then; return `<tr><td>${esc(lbl)}</td><td><b>${num(now)}</b></td><td>${num(then)}</td><td class="${d >= 0 ? 'up' : 'dn'}">${d >= 0 ? '+' : '−'}${num(Math.abs(d))}</td></tr>`; };
      const gp = m.byLevel?.GP || 0, st = m.byLevel?.STEM || 0;
      cards.push(qcard({ q: `First ${num(sd.day)} days: this year vs last year`, desc: `Teams registered in total during the first ${num(sd.day)} days since registration opened, in each year.`,
        body: `<table class="lyt"><thead><tr><th></th><th>This year (teams)</th><th>Last year (teams)</th><th>Difference</th></tr></thead><tbody>
          ${row('All teams', v, sd.at.all)}${m.byLevel ? row(LEVEL_NAMES.GP, gp, sd.at.GP) + row(LEVEL_NAMES.STEM, st, sd.at.STEM) : ''}</tbody></table>
          `,
        take: `Our first ${num(sd.day)} days of registration brought ${num(v)} ${v === 1 ? 'team' : 'teams'} in total; last year's first ${num(sd.day)} days brought ${num(sd.at.all)} ${sd.at.all === 1 ? 'team' : 'teams'}.`,
        info: `Day 1 = the day registration opened (Settings, or the first registration). Last year = the 2025-2026 tab of the same sheets, from its first registration (${sd.openedText}) to its last (${sd.closedText}), with test rows and repeated teams removed the same way as this year.${sd.laterRows ? ` ${num(sd.laterRows)} rows sent on last year's form this season are not counted.` : ''}`,
        note: NOTES.vsLast(m) }));
    }

    if (p.flex && !filtered && data.peopleByPlace) {
      const pp = placesOf(data.peopleByPlace);
      cards.push(qcard({ q: 'How many people registered?', desc: `Everyone who registered, by ${p.flex.place[0]}.`,
        body: `<span class="big">${num(data.people)}</span><span class="of">people · ${pp.map(x => `${x[0]} ${num(x[1])}`).join(' · ')}</span>`,
        info: 'Counted from the rows of the sheet, one per person.' }));
      const inTeam = data.noTeam != null ? data.people - data.noTeam : null, sizes = teamSizes(data.lists?.teams), big3 = (data.lists?.teams || []).filter(t => t.people >= 3).length;
      if (inTeam) cards.push(qcard({ q: 'How many people are in a team, and how many on their own?', desc: 'Everyone who registered: with a team name, or without one.',
        body: `<div class="duo"><div><span class="big">${num(inTeam)}</span><span class="of">people in a team · ${pct(inTeam, data.people)}% of ${num(data.people)}</span></div><div><span class="big dim">${num(data.noTeam)}</span><span class="of">registered on their own</span></div></div>${bar(inTeam, data.people)}`,
        take: `A team has ${(inTeam / data.teams).toFixed(1)} people on average. Matching people who came alone would bring more teams next year.`, info: 'On their own = the team name is empty or “N/A” in the sheet.' }));
      if (Object.keys(sizes).length > 1) cards.push(qcard({ q: 'How many people are in each team?', desc: 'How many teams have 1 person, 2 people, 3 people and so on.', body: rows(sizes),
        take: `${num(big3)} of ${num(data.teams)} teams (${pct(big3, data.teams)}%) have 3 people or more.`, info: 'People counted from the rows of the sheet with the same team name and city.' }));
    }
    if (p.flex && !filtered && data.ages) {
      const a = data.ages;
      cards.push(qcard({ q: 'Are the team members under 18 or older?', desc: 'Teams by the age of their members.',
        body: rows({ 'All under 18': a.under, 'All 18 or older': a.over, 'Both ages together': a.mixed }),
        take: data.adults != null ? `${num(data.adults)} of the ${num(data.people)} people are 18 or older, ${num(data.people - data.adults)} are under 18.` : '',
        info: 'Anyone under 18 registers with a parent’s email. A person with no parent’s email is counted as 18 or older.' }));
    }
    if (p.flex && !filtered && data.submitted != null) cards.push(qcard({ q: 'How many teams finished and submitted a project?', desc: 'NASA’s site says for every team if it submitted its project.',
      body: `<div class="duo"><div><span class="big">${num(data.submitted)}</span><span class="of">${data.submitted === 1 ? 'team' : 'teams'} · ${pct(data.submitted, data.teams)}% of ${num(data.teams)} registered</span></div></div>${bar(data.submitted, data.teams)}`,
      info: 'From the “Project Submitted” column on NASA’s site.' }));
    const hasDays = Object.keys(srcData.byDay || {}).length;
    if (!p.flex || hasDays || !endedSeason(p)) cards.push(qcard({ q: filtered ? `When did the approved ${W} register?` : endedSeason(p) ? `When did the ${p.flex.who} register?` : 'Are we speeding up?',
      desc: filtered ? `Approved ${W}, by the day they registered. Tap a bar to see the ${W}.` : robo ? 'Paid teams, by the day they registered. Tap a bar to see the teams.' : `${p.flex ? cap(p.flex.who) : 'Teams'} that registered each day since opening. Tap a bar to see the ${p.flex ? p.flex.who : 'teams'}.`,
      body: daily(p, srcData, filtered ? `approved ${p.flex ? p.flex.who : 'teams'}` : p.flex ? p.flex.who : U, mon, data),
      info: endedSeason(p) ? 'Days start from the first registration and end at the last one in the sheet.' : 'Compares the last full days with the same number of days just before them (up to 7 + 7). Today is left out of the comparison because it is still being counted. Days start from the opening date in Settings, or the first registration in the sheet.',
      note: endedSeason(p) ? null : NOTES.speed(m) }));

    if ((m.range || p.flex) && !filtered && data.funnel?.[1]) {
      const reg = data.funnel[0].n, ok = data.funnel[1].n;
      cards.push(qcard({ q: 'How many passed filtration?', desc: `${WC} in the After filtration sheet, out of all registered ${W} (tests and duplicates removed).`,
        body: `<div class="duo"><div>${big(num(ok), 'approved')}<span class="of">${ok === 1 ? W1 : W} passed · ${pct(ok, reg)}% of ${num(reg)} registered ${reg === 1 ? W1 : W}</span></div><div><span class="big dim">${num(reg - ok)}</span><span class="of">${reg - ok === 1 ? W1 : W} did not pass${endedSeason(p) ? '' : ' (yet)'}</span></div></div>${bar(ok, reg)}`,
        take: reg - ok ? (endedSeason(p) ? `${pct(ok, reg)}% of the registered ${W} passed.` : `${num(reg - ok)} ${reg - ok === 1 ? `${W1} is` : `${W} are`} out or still under review — see After filtration.`) : `Every registered ${W1} passed.`,
        info: 'Passed = matched to a row in the After filtration tabs of the filtration sheet.' }));
    } else if (!filtered && m.target && m.promised) cards.push(qcard({ q: 'How much of the target is covered?', desc: `${m.elapsedPct == null ? 'Where the project stands against its target' : m.phase}${m.weeksLeft != null ? ` · ${num(m.weeksLeft)} week${m.weeksLeft === 1 ? '' : 's'} remaining` : ''}.`,
      body: m.target ? `<div class="duo"><div><span class="big">${m.coveragePct}%</span><span class="of">target covered${!filtered && m.promised ? ' (actual + pipeline)' : ''}</span></div><div><span class="big dim">${num(m.gap)}</span><span class="of">${m.gap ? 'remaining to target' : 'target reached'}</span></div></div>`
        : '<p class="ph">Add target & dates in Settings for coverage tracking.</p>',
      info: 'Coverage = (teams registered + teams promised) ÷ target. Remaining = target − teams registered.',
      note: NOTES.pipelineCoverage(m) }));

    if (p.flex) { /* tracks have their own cards above, like GP and STEM */ }
    else if (!m.byLevel && topTrack && v) cards.push(qcard({ q: 'Which category has the most teams?', desc: `${filtered ? 'Approved' : UC} per category. Tap a category to see its teams.`, body: rows(srcData.byTrack, { drill: 'track' }),
      take: `${topTrack[0]} ${/[^s]s$/i.test(topTrack[0]) ? 'lead' : 'leads'} with ${num(topTrack[1])} teams.`, info: 'From the category column of the form.' }));
    if (!filtered && data.funnel && F0.group !== 'stage') cards.push(qcard({ q: 'How many teams reach each stage?', desc: p.flex ? 'Registered teams, then approved after filtration.' : 'Registered teams, then approved after filtration, then later stages.',
      body: rows(Object.fromEntries(data.funnel.map(x => [x.stage, x.n])), { drill: 'stage', sort: false }),
      info: 'Approved = matched in after-filtration sheet or cleared automated filtration rules.', note: NOTES.filtration(m) }));
    if (!filtered && robo && data.pending != null) cards.push(qcard({ q: 'How many teams are about to pay?', desc: 'Teams that registered and did not finish the payment yet.',
      body: `${big(num(data.pending), 'pending')}<span class="of">${data.pending === 1 ? 'team' : 'teams'} registered, payment not finished yet</span>${bar(v, v + data.pending)}`,
      take: data.pending ? `If ${data.pending === 1 ? 'this team pays' : 'they all pay'}, paid teams go from ${num(v)} to ${num(v + data.pending)}. Call their supervisors this week.` : 'Every registered team has paid.',
      info: 'Only numeric Order IDs count as paid. Text values like "Ordered" stay in pending.' }));
    if (!p.flex || m.girlsPct != null) cards.push(qcard({ q: 'How many girls and boys joined?', desc: `Members of ${filtered ? `approved ${p.flex ? p.flex.who : 'teams'}` : p.flex ? p.flex.who : U} by gender.`,
      body: genderBody(m),
      info: 'Share = girls (or boys) ÷ members whose gender is filled in the form. Members with no gender are counted apart.', note: endedSeason(p) ? null : NOTES.girls(m) }));
    if (p.flex && Object.keys(srcData.byCountry || {}).length) {
      const F = p.flex, real = realPlaces(srcData.byCountry), lead = real.filter(x => x[1] === real[0][1]);
      cards.push(qcard({ q: `Where do ${F.who} come from?`, cls: 'wide', desc: `${filtered ? 'Approved ' + F.who : cap(F.who)} by ${F.place[0]}${T.length ? ` — total, ${T.map(x => x.short).join(T.length === 2 ? ' and ' : ', ')}` : srcData.peopleByPlace && !filtered ? ' — teams and people' : ''}. Tap one to see its ${F.who}.`, body: placeTable(p, (srcData.lists?.teams || []).filter(t => t.paid !== false), filtered ? null : srcData.peopleByPlace),
        take: !real.length ? '' : lead.length > 1 ? `${lead.map(x => x[0]).join(' and ')} lead with ${num(real[0][1])} each, across ${num(real.length)} ${F.place[1]}.` : `${real[0][0]} leads with ${num(real[0][1])} ${F.who} (${pct(real[0][1], v)}%)${real.length > 1 ? `, across ${num(real.length)} ${F.place[1]}` : ''}.`, info: p.id === 'nasa' ? 'The city of the event on NASA’s site.' : `From the ${F.place[0]} column of the form.` }));
    }
    if (p.id === 'iot-ae') T.filter(x => x.one !== 'startup').forEach(x => {
      const kind = x.one === 'university' ? 'universities' : 'schools', rank = placeOrgRanking(srcData.lists?.teams || [], x.key); if (!rank.top10.length) return; const top = Math.max(1, rank.top10[0].n);
      cards.push(qcard({ q: filtered ? `Which ${kind} have the most approved teams?` : `Which ${kind} register the most?`, desc: `Top 10 ${kind} by ${filtered ? 'approved ' : ''}teams · the emirate its teams registered from. Tap a bar to see its teams.`,
        body: `<ul class="hbars org-bars">${rank.top10.map(o => `<li class="drill" tabindex="0" role="button" data-drill="porg" data-v="${esc(x.key + '|' + o.key)}" aria-label="Show ${esc(o.name)} teams"><span class="k"><span>${esc(o.name)}</span>${o.gov ? `<small> · ${esc(o.gov)}</small>` : ''}</span><span class="t"><i style="width:${(o.n / top * 100).toFixed(1)}%"></i></span><b>${num(o.n)}</b></li>`).join('')}</ul>${rank.restCount ? `<button type="button" class="org-more drill" data-drill="porgall" data-v="${esc(x.key)}">+ ${num(rank.restCount)} more ${kind} · ${num(rank.restTeams)} teams${rank.review.n ? ` · ${num(rank.review.n)} ${rank.review.n === 1 ? 'needs' : 'need'} review` : ''} <span>See all →</span></button>` : ''}`,
        take: placeOrgTakeaway(rank, kind), info: `The top 10 ${kind}. One ${x.one} written in different ways is counted once.${rank.moved ? ' Technology schools (ATS) have grad projects too: these teams count in the Grad Projects track and its target, and show with the schools here.' : ''}` })); });
    if (p.governorates === 'management') cards.push(qcard({ q: 'Where do teams come from?', cls: 'wide', desc: `${filtered ? 'Approved teams' : 'Teams'} by governorate — total, GP and STEM. Tap one to see its teams.`, body: srcData.lists?.teams?.length ? govTable(srcData.lists.teams.filter(t => t.paid !== false), 30, !me.viewer) : rows(srcData.byGovernorate, { drill: 'gov' }),
      info: 'Arabic and English spellings are matched to one governorate name.', note: NOTES.govs(m) }));
    if (p.levels && p.governorates === 'management') {
      const scoped = srcData.lists?.teams || [];
      const orgBarsHtml = (rank, lv) => {
        const kind = lv === 'GP' ? 'universities' : 'schools';
        if (!rank.top10.length) return `<p class="ph">${rank.review.n ? `${num(rank.review.n)} teams with unclear ${lv === 'GP' ? 'university' : 'school'} name.` : `No ${kind} yet.`}</p>`;
        const top = Math.max(1, rank.top10[0].n);
        const bars = rank.top10.map(r => `<li class="drill" tabindex="0" role="button" data-drill="org" data-v="${esc(lv + '|' + r.name)}" aria-label="Show ${esc(r.name)} teams">
          <span class="k"><span>${esc(r.name)}</span>${r.gov ? `<small> · ${esc(r.gov)}</small>` : ''}</span>
          <span class="t"><i style="width:${(r.n / top * 100).toFixed(1)}%"></i></span>
          <b>${num(r.n)}</b></li>`).join('');
        const more = rank.restCount || rank.review.n
          ? `<button type="button" class="org-more drill" data-drill="orgall" data-v="${lv}">${rank.restCount ? `+ ${num(rank.restCount)} more ${kind} · ${num(rank.restTeams)} teams` : ''}${rank.restCount && rank.review.n ? ' · ' : ''}${rank.review.n ? `${num(rank.review.n)} ${rank.review.n === 1 ? 'needs' : 'need'} review` : ''} <span>See all →</span></button>`
          : '';
        return `<ul class="hbars org-bars">${bars}</ul>${more}`;
      };
      const gpRank = orgRanking(scoped, 'GP');
      const stemRank = orgRanking(scoped, 'STEM');
      cards.push(qcard({
        q: filtered ? 'Which universities have the most approved teams?' : 'Which universities register the most?',
        desc: `Top 10 GP universities by ${filtered ? 'approved ' : ''}teams · institution governorate shown. Tap a bar to see its teams.`,
        body: orgBarsHtml(gpRank, 'GP'),
        take: orgTakeaway(gpRank, 'universities'),
        info: 'Shows the top 10 GP universities. Name variants in Arabic and English are merged into one university; the governorate is where the university itself is located.'
      }));
      cards.push(qcard({
        q: filtered ? 'Which schools have the most approved teams?' : 'Which schools register the most?',
        desc: `Top 10 STEM schools by ${filtered ? 'approved ' : ''}teams · school governorate shown. Tap a bar to see its teams.`,
        body: orgBarsHtml(stemRank, 'STEM'),
        take: orgTakeaway(stemRank, 'schools'),
        info: 'Shows the top 10 STEM schools. Name variants in Arabic and English are merged into one school; the governorate is where the school itself sits (not student residence).'
      }));
    }
    if (p.emirates) cards.push(qcard({ q: 'Where do teams come from?', desc: 'Teams by emirate.', body: rows(srcData.byEmirate), info: 'From the emirate column of the form.' }));
    if (!filtered && p.kind === 'ideas' && Object.keys(srcData.byLabel || {}).length) cards.push(qcard({ q: 'What are teams building?', desc: 'Ideas grouped by label (AI reads Arabic + English).', body: rows(srcData.byLabel), info: 'Unclear ideas go to “Needs review”.' }));
    return cards;
  }

  function overview() {
    return `<div class="grid details-grid">${balanceGrid(overviewCards(data))}</div>`;
  }

  function aiTab() {
    return `<div class="grid q-grid"><section class="qcard wide ai-card" id="ai-card">
      <header><h3>AI analysis</h3><button class="ghost sm" type="button" id="ai-redo" title="Regenerate analysis from live numbers">↻ Regenerate</button></header>
      <p class="desc">Written only from this project’s numbers.</p>
      <div id="ai-body"><p class="ph">Loading executive analysis…</p></div>
    </section></div>`;
  }
  // The time shown is the time of the numbers on the page. The analysis is kept while those numbers stay the same,
  // so when it was written earlier, that time is given too.
  function aiWhen(a) {
    const f = (x, day = true) => new Date(x).toLocaleString('en-GB', day ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' });
    const dt = data.updated || a.at; if (!dt) return '';
    const older = a.at && data.updated && new Date(a.at) < new Date(data.updated) && f(a.at, false) !== f(data.updated, false);
    return ` · numbers of ${f(dt)}${older ? ` (analysis written at ${f(a.at, false)} from the same numbers)` : ''}`;
  }
  function renderAiBody(a, updating = false) {
    const el = root.querySelector('#ai-body'); if (!el) return;
    if (!a) { el.innerHTML = '<p class="ph">Connect the backend to generate the AI analysis.</p>'; return; }
    // Whole-number percentages only (12.2% → 12%), and no payment lines for projects that take no payment.
    const whole = t => String(t || '').replace(/(\d+(?:\.\d+)?)\s?%/g, (_, x) => Math.round(parseFloat(x)) + '%').replace(/in the last 7 days(?!,)/g, p.flex ? 'in the last 7 days, today included' : '$&').replace(/(?<![\d,.])(?!20\d\d\b)\d{4,}(?![\d,])/g, x => num(+x));
    const fit = x => (x || []).filter(l => robo || !/\b(unpaid|not paid|promised|payment|financial)\b/i.test(l)).map(whole);
    const list = (t, x, cls = '') => fit(x).length ? `<div class="ai-part ${cls}"><h4>${t}</h4><ul>${fit(x).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>` : '';
    el.innerHTML = `${updating ? '<p class="ai-upd" role="status"><i aria-hidden="true"></i>Updating the analysis for the new numbers…</p>' : ''}${a.headline ? `<p class="ai-head">${esc(whole(a.headline))}</p>` : ''}<div class="ai-grid">${list('Strengths', a.strengths, 'good')}${list('Season facts', a.legacy)}${list('Room to grow', a.weaknesses, 'bad')}${list('Next steps', a.fix)}${list('How to grow', a.grow, 'wide')}</div>
      <p class="fine">${a.fixed ? 'Written from the numbers directly' : a.fallback ? 'Written from the numbers directly · press ↻ for the AI version' : 'AI analysis'}${a.teams != null ? ` · ${num(a.teams)} ${p.flex ? p.flex.who : 'teams'}` : ''}${aiWhen(a)}</p>`;
  }
  function fillAnalysis(fresh = false) {
    const box = root.querySelector('#ai-body');
    let cached = !fresh && (aiCache || peekAnalysis(id));
    // An analysis made from other numbers (the team count changed): keep it on screen with an "Updating" line, and ask the
    // backend for the one of the new numbers (its 15-minute run usually has it ready; otherwise it is written now).
    if (cached && cached.teams !== data.teams && aiTriedFor !== data.teams) {
      aiCache = cached; if (box) renderAiBody(cached, aiLine || !aiPending);
      if (!aiPending) updateAnalysis();
      return;
    }
    if (cached) {
      aiCache = cached; if (box) renderAiBody(cached);
      // Saved before the page's numbers were last read: ask the server, which keeps it only while the numbers are the same.
      if (cached.at && data.updated && new Date(cached.at) < new Date(data.updated)) getAnalysis(id, false).then(a => { if (a) { aiCache = a; renderAiBody(a); } }).catch(() => {});
      return;
    }
    if (box && fresh) box.innerHTML = '<p class="ph">Analyzing live project numbers…</p>';
    if (fresh) { aiPending = null; aiLine = false; } // ↻ Regenerate wins over a background update
    getAnalysis(id, fresh).then(a => { aiCache = a; renderAiBody(a); })
      .catch(e => { const el = root.querySelector('#ai-body'); if (el) el.innerHTML = `<p class="ph">Analysis unavailable (${esc(e.message)}). Press ↻ to try again.</p>`; });
  }
  // Background update: the "Updating" line goes away when the new analysis arrives, when the backend fails (the saved one
  // stays), or after 90 s at the latest. One try per team count, so the line never comes back for the same numbers.
  function updateAnalysis() {
    const want = data.teams; aiLine = true;
    const timer = setTimeout(() => { if (aiPending === req) { aiLine = false; if (aiCache) renderAiBody(aiCache); } }, 90000);
    const done = a => {
      if (aiPending !== req) return;
      clearTimeout(timer); aiPending = null; aiLine = false; aiTriedFor = want;
      if (a) aiCache = a;
      if (alive && aiCache) renderAiBody(aiCache);
    };
    const req = aiPending = getAnalysis(id, false, true).then(done, () => done(null));
  }

  // The filtration sheet: open, update, end the filter (codes), generate. NASA: one sheet with everybody from the four cities.
  function sheetCard() {
    const sFil = getSettings(p.id).filSheet || '', nasa = p.id === 'nasa', cl = filSt?.closed;
    const day = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return qcard({ q: nasa ? 'Everybody in one Google Sheet' : 'Filtration Sheet on Google Drive', cls: 'wide',
      desc: nasa ? 'Sharjah, Al Ain, Muscat and Dubai together: season, city, team, name, email, age and project. People in a team first, then “Without a team”. New people are added by themselves every 6 hours.'
        : p.flex ? 'One Google Sheet: the Summary page first (English + Arabic), After filtration, then a tab for each group of removed teams with the reason. New registrations are added by themselves every 15 minutes.' : 'One Google Sheet: the Summary page first (English + Arabic), After filtration - GP and - STEM, then a tab for each group of removed teams with the reason. New registrations are added by themselves every 15 minutes.',
      body: `${cl ? `<p class="fil-closed"><b>Filter closed</b> · ${num(cl.teams)} ${W} have their code · ${esc(day(cl.at))} · ${esc(cl.by)}</p>` : ''}<div class="fil-actions">
          ${sFil ? `<a class="primary" href="${esc(sFil)}" target="_blank" rel="noopener">${nasa ? 'Open sheet' : 'Open sheet after filtration'}</a>` : ''}
          ${cl ? '<button class="ghost" type="button" id="fil-reopen">Open the filter again</button>' : `<button class="${sFil ? 'ghost' : 'primary'}" type="button" id="gen-fil">${sFil ? 'Update same sheet' : nasa ? 'Generate sheet on Drive' : 'Generate Filtration Sheet on Drive'}</button>
          ${sFil ? '<button class="ghost" type="button" id="fil-end">End filter</button><button class="ghost" type="button" id="gen-fil-new">Generate new sheet</button>' : ''}`}
          <span id="fil-st" class="updated" role="status"></span>
        </div>
        <p class="desk-only-note"><b>Open sheet · Update · End filter · Generate</b> are on the desktop app (Mac / Windows) only.</p><div id="fil-res"></div>`,
      info: 'Creates one clean sheet for your GIE account. Update adds new registrations only: rows and tabs the coordinator deleted never come back. End filter gives every team left its own code and closes the sheet: nothing new is added after it.' });
  }

  // After filtration: 1) Full Overview cards read from filtered/approved teams, 2) What changed after filtration below, 3) Drive sheet export.
  function filtration() {
    const PK = p.flex ? 'country' : 'governorate', PW = p.flex ? p.flex.place[0] : 'governorate', PWS = p.flex ? p.flex.place[1] : 'governorates', PM = (p.flex ? data.byCountry : data.byGovernorate) || {};
    const m = metrics(p, data), af = data.autoFiltration, sFil = getSettings(p.id).filSheet || '';
    const genCard = hasAutoFil && !me.viewer ? sheetCard() : '';

    // The rules open with a tap in every project (Ahmed, Dec 23; Egypt AI & IoT and Deep Tech too, Dec 25).
    const rulesBody = () => (`<details class="fil-how"${rulesOpen ? ' open' : ''}><summary>Show the rules</summary>${filterRules(p, af)}</details>`);
    if (m.approved == null && !af) {
      return `<div class="grid q-grid">${qcard({ q: 'What changed after filtration?', desc: p.flex ? `For every block, how many are left after filtration, out of how many registered: ${p.flex.who}, girls and boys, ${PWS}, duplicates removed.` : 'For every block, how many are left after filtration, out of how many registered: teams, girls and boys, governorates, GP and STEM, duplicates removed.', cls: 'wide',
        body: '<p class="ph">Add the after-filtration sheet link in Settings, or generate the filtration sheet below.</p>', note: NOTES.filtration(m) })}${hasAutoFil ? qcard({ q: 'How we filter', cls: 'wide', desc: 'The rules MARSAD uses for this project.', body: rulesBody() }) : ''}${genCard}</div>`;
    }

    const filteredOverview = overviewCards(afterOverviewData(), { filtered: true });

    const { before: b, after: a } = beforeAfter(data);
    const blk = (q, x, y, drillB, drillA, extra = '') => `<section class="qcard ba"><header><h3>${esc(q)}</h3></header>
      <div class="ba-n"><div>${drillB ? big(num(x), drillB, 'dim') : `<span class="big dim">${x == null ? '—' : num(x)}</span>`}<span class="of">registered</span></div><span class="ba-arrow" aria-hidden="true">→</span>
      <div>${drillA ? big(num(y), drillA) : `<span class="big">${y == null ? '—' : num(y)}</span>`}<span class="of">left after filtration${x ? ` · ${pct(y || 0, x)}% of registered` : ''}</span></div></div>${extra}</section>`;
    const share = (o, k) => { const t = (o.girls || 0) + (o.boys || 0); return t ? genderPcts(o.girls || 0, o.boys || 0)[k + 'Pct'] : null; };
    const govRate = Object.entries(PM).filter(([g, n]) => g !== 'Needs review' && n >= 3).map(([g, n]) => [g, Math.round(paid().filter(t => t[PK] === g && t.stage && t.stage !== 'Registered').length / n * 100), n]).sort((x, y) => y[1] - x[1]);
    const lvRate = k => (b[k] ? pct(a[k], b[k]) : null);

    const blocks = [
      blk(WC, b.teams, a.teams, 'teams', 'approved'),
      blk('Members', b.people, a.people),
      blk('Girls', b.girls, a.girls, '', '', share(b, 'girls') != null ? `<p class="of">${share(a, 'girls') ?? '—'}% of members after filtration · ${share(b, 'girls')}% of registered members</p>` : ''),
      blk('Boys', b.boys, a.boys, '', '', share(b, 'boys') != null ? `<p class="of">${share(a, 'boys') ?? '—'}% of members after filtration · ${share(b, 'boys')}% of registered members</p>` : ''),
      p.flex ? blk(cap(PWS), b.countries, a.countries) : blk('Governorates', b.govs, a.govs),
      ...(b.GP || b.STEM ? [blk('GP (university)', b.GP, a.GP), blk('STEM (school)', b.STEM, a.STEM)] : []),
      `<section class="qcard ba"><header><h3>Removed or marked for a check</h3></header><ul class="list">
        <li><span>Duplicates removed (kept latest)</span><b>${num(data.duplicates || 0)}</b></li>
        <li><span>Test registrations hidden</span><b>${num(data.hiddenTests || 0)}</b></li>
        ${af ? `<li><span>Passed the automatic rules</span><b class="ok">${num(af.counts.passed)}</b></li>
          <li><span>Passed, but the idea needs a check</span><b class="warnt">${num(af.counts.ideaCheck ?? af.counts.unrelated ?? 0)}</b></li>
          ${af.mode === 'egypt' ? `<li><span>School name to confirm</span><b class="warnt">${num(af.counts.schoolReview)}</b></li>
            <li><span>Non-STEM schools</span><b>${num(af.counts.nonStem)}</b></li>
            <li><span>GP not graduating 2027</span><b>${num(af.counts.notGrad2027)}</b></li>` : ''}` : ''}
        ${data.matching ? `<li class="drill" role="button" tabindex="0" data-drill="review"><span>Approved ${W} to check by hand${data.matching.review && !me.viewer ? RV_DOT : ''}</span><b class="${data.matching.review ? 'warnt' : ''}">${num(data.matching.review)}</b></li>` : ''}
      </ul></section>`
    ];
    const best = govRate[0], worst = govRate[govRate.length - 1];
    const summary = qcard({ q: p.flex ? 'Filtration in short' : 'What changed after filtration?', cls: 'wide', desc: p.flex ? `Summary of filtration impact across ${p.flex.who} and ${PWS}.` : 'Summary of filtration impact across teams, levels, and governorates.',
      body: `<ul class="list"><li><span>Passed filtration</span><b>${num(a.teams)} of ${num(b.teams)} · ${m.passRate}%</b></li>
        ${lvRate('GP') != null ? `<li><span>GP pass rate</span><b>${lvRate('GP')}%</b></li><li><span>STEM pass rate</span><b>${lvRate('STEM') == null ? 'No school teams yet' : lvRate('STEM') + '%'}</b></li>` : ''}
        ${best ? `<li><span>${cap(PW)} with the highest pass rate (3+ ${W})</span><b>${esc(best[0])} · ${best[1]}%</b></li>` : ''}
        ${worst && worst !== best ? `<li><span>${cap(PW)} with the lowest pass rate (3+ ${W})</span><b>${esc(worst[0])} · ${worst[1]}%</b></li>` : ''}</ul>`,
      info: af && !data.matching ? 'Computed live by MARSAD automated filtration rules directly on the registration sheet.' : 'Registered = unique registrations. Left after filtration = matched in the after-filtration sheet.',
      note: endedSeason(p) ? null : NOTES.filtration(m) });
    const passedIn = g => paid().filter(t => t[PK] === g && t.stage && t.stage !== 'Registered').length;
    // The 10 governorates with the most registered teams, then shown highest pass rate first (ties: more teams first).
    const govBA = Object.entries(PM).filter(([g]) => g !== 'Needs review').sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 10)
      .map(([g, n]) => [g, n, passedIn(g)]).sort((x, y) => (y[2] / y[1]) - (x[2] / x[1]) || y[1] - x[1] || x[0].localeCompare(y[0]));
    const gtop = Math.max(1, ...govBA.map(g => g[1]));
    // One row per governorate: the bar is that governorate's own pass rate (full bar = every team passed).
    const govCard = govBA.length ? qcard({ q: `How many ${W} passed in each ${PW}?`, cls: 'wide',
      desc: `The ${govBA.length < 10 ? num(govBA.length) : 10} ${PWS} with the most registered ${W}, highest pass rate first (same rate: more ${W} first). For each: how many of its registered ${W} passed filtration. Tap one to see its ${W}.`,
      body: `<ul class="gov-pass">${govBA.map(([g, n, k]) => { const r = n ? Math.round(k / n * 100) : 0;
        return `<li class="drill" tabindex="0" role="button" data-drill="${p.flex ? 'country' : 'gov'}" data-v="${esc(g)}"><span class="k">${esc(g)}</span><span class="t" role="img" aria-label="${r}% passed"><i style="width:${r}%"></i></span><span class="r"><b>${num(k)} of ${num(n)}</b> ${n === 1 ? W1 : W} passed</span><span class="p${r === 100 ? ' full' : r === 0 ? ' none' : ''}">${r}%</span></li>`; }).join('')}</ul>
        <p class="axis gov-key"><span><i class="sw pass"></i>Passed</span><span><i class="sw left"></i>Did not pass${endedSeason(p) ? '' : ' (yet)'}</span></p>`,
      info: 'Per ' + PW + `: ${W} in the After filtration sheet ÷ ${W} that registered from it (after removing tests and duplicates).` }) : '';

    const readAt = data.updated ? new Date(data.updated).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
    const rulesCard = qcard({ q: 'How we filter', cls: 'wide', desc: 'The rules MARSAD uses for this project, before the coordinator’s review.', body: rulesBody(),
      info: 'The same rules are written on the first page of the filtration sheet. New registrations are added to the sheet automatically every 15 minutes; rows the coordinator deleted never come back.' });
    return `<h2 class="sec" style="margin-top:6px">The Overview numbers, after filtration</h2>
      ${readAt && !endedSeason(p) ? `<p class="read-at">Read from the sheet at ${readAt} · checked again every 2 minutes · new registrations join the sheet every 15 minutes</p>` : ''}
      <div class="grid details-grid">${balanceGrid(filteredOverview)}</div>${p.flex && govCard ? `<div class="grid q-grid" style="margin-top:16px">${govCard}</div>` : ''}
      <h2 class="sec">What changed after filtration?</h2>
      <div class="grid ba-grid" style="${baCols(blocks.length)}">${baFill(blocks).join('')}</div>
      <div class="grid q-grid">${summary}${p.flex ? '' : govCard}${rulesCard}${genCard}</div>`;
  }

  function infoTab() {
    return `<div class="ig-wrap"><style>${IG_CSS}</style><div class="ig-tools"><p>Live visual analytics — automatically formatted as a crisp light PDF when emailed.</p><button class="primary" type="button" id="send-ig">Send the infographic by email</button></div><div class="ig-screen">${infographic(p, data, session()?.email, mon)}</div></div>`;
  }

  function leadFormHtml(formId, btnLabel) {
    return `<form class="pipe-form" id="${formId}" autocomplete="off">
      <input name="contact" placeholder="Contact name" aria-label="Contact name" required>
      <input name="phone" placeholder="Phone" aria-label="Phone">
      <input name="email" type="email" placeholder="Email" aria-label="Email">
      <input name="team" placeholder="Team name" aria-label="Team name">
      <input name="center" placeholder="Center name" aria-label="Center name">
      <input name="teams" type="number" min="1" placeholder="Number of teams" aria-label="Number of teams" title="Number of teams">
      <button class="primary" type="submit">${btnLabel}</button>
    </form>`;
  }

  // Pair normal cards in a balanced 2-column layout so no narrow card sits orphaned next to blank space.
  function balanceGrid(cards) {
    const out = [];
    let halfRun = [];
    const flush = () => {
      if (halfRun.length % 2 === 1) {
        halfRun[halfRun.length - 1] = halfRun[halfRun.length - 1].replace('<section class="qcard ', '<section class="qcard wide ');
      }
      out.push(...halfRun);
      halfRun = [];
    };
    for (const c of cards) {
      if (/<section class="qcard[^"]*wide/.test(c)) { flush(); out.push(c); }
      else halfRun.push(c);
    }
    flush();
    return out.join('');
  }

  function details() {
    const s = getSettings(p.id), parts = [], ks = data.kitShipping;
    if (p.id === 'nasa') parts.push(sheetCard());
    if (p.teamsForm) parts.push(qcard({ q: 'Teams data & passports', cls: 'wide td-card', desc: 'The form for the teams that passed: idea, logo, passports and visa photos.', body: `<div id="td-body">${teamsCardBody(tdData)}</div>`,
      info: 'A team is “still to answer” when its name is in After filtration and not in the form answers. The passport checks come from the “Passport check” tab of the answers sheet. Passport numbers and scans stay in that sheet.' }), qcard({ q: 'Emails to the teams', cls: 'wide', desc: 'The emails of the finals, in order. Open one, edit the text, then send it from your Gmail.', body: `<div id="tm-body">${mailsCardBody(tdData)}</div>`,
      info: 'Every team that passed filtration gets its own email, sent to all its members. The ticket goes to one team at a time, with the PDFs you attach. They are sent by your Gmail and are not kept in MARSAD.' }));
    // 1. Teams pipeline & Teams interested first
    if (p.pipeline) {
      const pl = data.pipeline || [], waiting = pl.filter(x => !x.registered);
      parts.push(qcard({ q: 'Teams pipeline', cls: 'wide', desc: 'Teams that committed to register (collecting payment). Counted as “promised” until they appear in the registration sheet.',
        body: `<div class="duo"><div>${big(num(data.promised || 0), 'pipeline', data.promised ? 'warn' : '')}<span class="of">teams promised, not registered yet</span></div><div><span class="big dim">${num(pl.length - waiting.length)}</span><span class="of">already registered</span></div></div>
          ${leadFormHtml('pipe-form', 'Add to the pipeline')}<p class="fine">“Added by” uses your account. Turns “Registered” automatically once the team, center, or email appears in the sheet.</p>`,
        info: 'Promised = teams of pipeline rows not yet in registration.' }));

      const il = data.interested || [], iWait = il.filter(x => !x.registered);
      parts.push(qcard({ q: 'Teams interested', cls: 'wide', desc: 'Early leads who showed interest (tracked separately without counting as promised).',
        body: `<div class="duo"><div>${big(num(iWait.length), 'interested', iWait.length ? 'warn' : '')}<span class="of">interested leads waiting</span></div><div><span class="big dim">${num(il.length - iWait.length)}</span><span class="of">converted to registered</span></div></div>
          ${leadFormHtml('int-form', 'Add to interested')}`,
        info: 'Saved in MARSAD — Data → Interested. Automatically marked Registered when they submit the registration form.' }));
    }

    // 2. Kits moved UP right after pipeline/interested!
    if (robo && (ks || Object.keys(data.kits || {}).length)) {
      parts.push(qcard({ q: 'Kits — Shipping & Breakdown', cls: 'wide', desc: 'Unified kit tracking: paid teams needing shipping, and counts by kit code (1385 Drive pack · 1386 Kit without battery · 1387 Full kit · No kit).',
        body: `${ks?.need ? `<div class="duo"><div>${big(num(ks.left), 'kitleft', ks.left ? 'warn' : 'good')}<span class="of">not shipped yet</span></div><div>${big(num(ks.shipped), 'kitsent', 'dim')}<span class="of">shipped of ${num(ks.need)} needing shipping</span></div></div>${bar(ks.shipped, ks.need)}` : ''}
          <div style="margin-top:14px">${rows(data.kits || {}, { drill: 'kit', empty: 'No paid teams yet, so no kits to count.' })}</div>`,
        take: ks?.need ? (ks.left ? `${num(ks.left)} kits still to ship.` : 'Every requested kit has been shipped.') : (Object.keys(data.kits || {}).length ? 'The counts include teams that chose No kit.' : null),
        info: 'Kit type reads option code (1385/1386/1387), text, or payment amount. "No kit" is included in the counts above.' }));
    } else {
      if (p.kitPlan) {
        const pr = planRows(), sum = k => pr.reduce((n, r) => n + (+r[k] || 0), 0);
        parts.push(qcard({ q: 'Kits plan', desc: 'Kits are free in this competition: GIE picks the kit for each project. Per team: kit, needed, missing, shipped, and who to call.',
          body: `<div class="duo"><div>${big(num(sum('missing')), 'kitplan', sum('missing') ? 'warn' : 'good', 'missing')}<span class="of">kits missing</span></div><div>${big(num(pr.filter(r => r.contact && !r.done).length), 'kitplan', 'dim', 'call')}<span class="of">teams to call</span></div></div>
            <p class="of">${num(pr.filter(r => r.shipped).length)} of ${num(pr.length)} ${p.kind === 'ideas' && data.matching ? 'teams after filtration' : 'teams'} shipped · ${num(pr.filter(r => r.done).length)} done · ${num(sum('needed'))} kits needed</p><button class="ghost" type="button" data-drill="kitplan" data-v="" style="margin-top:10px">Open the kits plan</button>`,
          info: `One row per ${p.kitsForApproved || (p.kind === 'ideas' && data.matching) ? 'team that passed filtration' : 'team'}; saved in MARSAD — Data → KitPlan.` }));
      }
      if (ks && ks.need) {
        parts.push(qcard({ q: 'Kits: who is still waiting?', desc: 'Approved teams get a kit. Tap to see who, and mark kits as shipped.',
          body: `<div class="duo"><div>${big(num(ks.left), 'kitleft', ks.left ? 'warn' : 'good')}<span class="of">not shipped yet</span></div><div>${big(num(ks.shipped), 'kitsent', 'dim')}<span class="of">shipped of ${num(ks.need)}</span></div></div>${bar(ks.shipped, ks.need)}`,
          take: ks.left ? `${num(ks.left)} kits still to ship.` : 'Every kit has been shipped.' }));
        parts.push(qcard({ q: 'Which kits do we need?', desc: 'Kits by type (including No kit). Tap a type to see the teams.', body: rows(data.kits || {}, { drill: 'kit' }) }));
      }
    }

    // 3. Sleek Income card (robotics) paired cleanly with Website messages / Data checks
    if (robo) {
      const avg = data.teams && data.income != null ? Math.round(data.income / data.teams) : null;
      parts.push(qcard({ q: 'Income from registration', cls: 'inc-card', desc: 'Sum of Amount for teams with numeric Order IDs (Ministry teams join free).',
        body: `<div class="inc-hero"><div><span class="big">${data.income != null ? num(Math.round(data.income)) : '—'}</span><span class="inc-cur">${esc(data.currency || '')}</span></div>
          <div class="inc-meta"><span><b>${num(data.teams)}</b> paying teams</span>${avg != null ? `<span><b>${num(avg)}</b> ${esc(data.currency || '')} avg/team</span>` : ''}${data.usdRate ? `<span><b>$1 = ${data.usdRate}</b> EGP</span>` : ''}</div></div>
          ${s.ministry ? `<p class="of" style="margin-top:10px">Ministry teams (added by hand): ${esc(s.ministry)}</p>` : ''}`,
        info: 'Calculated directly from the Amount column of paid teams (numeric Order ID only; "Ordered" is excluded).' }));
    }

    if (data.questions) {
      const qd = data.questions;
      parts.push(qcard({ q: 'Messages from the website', desc: 'The Contact us form. Tap a number to read the messages and reply.',
        body: `<div class="duo"><div>${big(num(qd.week), 'questions', qd.week ? 'warn' : '')}<span class="of">this week</span></div><div>${big(num(qd.total), 'questions', 'dim')}<span class="of">in total</span></div></div>
          <div class="duo" style="margin-top:10px"><div>${big(num(qd.waiting ?? 0), 'questions', qd.waiting ? 'warn' : 'good', 'waiting')}<span class="of">waiting for a reply</span></div><div>${big(num(qd.replied ?? 0), 'questions', 'dim', 'replied')}<span class="of">answered${qd.auto ? ` · ${num(qd.auto)} auto` : ''}</span></div></div>`,
        info: 'First-seen dates are tracked in MARSAD — Data → Messages. Auto-reply uses the Settings facts box.',
        take: qd.waiting ? `${num(qd.waiting)} message${qd.waiting === 1 ? ' still needs' : 's still need'} an answer.` : 'Every message has an answer.' }));
    }

    const nm = paid().filter(t => !t.members).length, np = teams().filter(t => !t.paid).length;
    if (data.funnel) {
      const split = data.funnel.slice(1).map(x => { const ts = paid().filter(t => t.stage === x.stage), gp = ts.filter(t => t.level === 'GP').length, stm = ts.filter(t => t.level === 'STEM').length, su = ts.filter(t => t.level === 'Startups').length;
        return gp + stm ? `<p class="ex-line">${esc(x.stage)}: ${num(x.n)} teams = ${num(gp)} ${esc(LEVEL_NAMES.GP)} teams + ${num(stm)} ${esc(LEVEL_NAMES.STEM)} teams${su ? ` + ${num(su)} startups` : ''}${x.n - gp - stm - su > 0 ? ` + ${num(x.n - gp - stm - su)} teams with no track` : ''}.</p>` : ''; }).join('');
      parts.push(qcard({ q: `Selected ${W}`, desc: `${WC} that passed review. Tap a stage to see names, mobiles and emails.`, body: rows(Object.fromEntries(data.funnel.slice(1).map(x => [x.stage, x.n])), { drill: 'stage', sort: false }) + split }));
    }

    parts.push(qcard({ q: 'Who should we call?', desc: 'Tap a line to see names, mobiles and emails.', cls: 'wide', body: `<ul class="list calls">
      ${robo ? `<li class="drill" role="button" tabindex="0" data-drill="nomembers"><span>${robo ? 'Paid' : 'Registered'}, but team members not added yet</span><b>${num(nm)}</b></li>` : ''}
      ${robo ? `<li class="drill" role="button" tabindex="0" data-drill="pending"><span>Registered, but not paid yet</span><b>${num(np)}</b></li>` : ''}
      ${ks?.need ? `<li class="drill" role="button" tabindex="0" data-drill="kitleft"><span>Kit not shipped yet</span><b>${num(ks.left)}</b></li>` : ''}
      ${data.dataIssues ? `<li class="sub"><span>Missing or wrong data in the registration form</span></li>
        ${[['id', 'National ID wrong or missing'], ['name', 'Name not complete (under 3 names) or empty'], ['email', 'Email wrong or empty']].filter(x => !p.flex || x[0] === 'email').map(([k, t]) => { const n = data.dataIssues[k], l = (data.lists?.issues || []).filter(x => x.kinds.includes(k)), s = l.filter(x => x.who === 'Supervisor').length; return `<li class="drill" role="button" tabindex="0" data-drill="issues" data-v="${k}"><span>${t}${n ? RV_DOT : ''}${n ? `<small class="who-split">${l.length - s} team member${l.length - s === 1 ? '' : 's'} · ${s} supervisor${s === 1 ? '' : 's'}</small>` : ''}</span><b class="${n ? 'warnt' : ''}">${num(n)}</b></li>`; }).join('')}
        <li class="drill" role="button" tabindex="0" data-drill="issues" data-v=""><span>All of them together</span><b>${num(data.dataIssues.people)} people · ${num(data.dataIssues.teams)} teams</b></li>` : ''}
      ${data.questions ? `<li class="drill" role="button" tabindex="0" data-drill="questions" data-v="waiting"><span>Sent a message on the website, not answered yet</span><b>${num(data.questions.waiting ?? data.questions.total)}</b></li>` : ''}</ul>` }));

    if (p.governorates === 'details') parts.push(qcard({ q: 'Teams by governorate', desc: 'Egyptian teams. Arabic or English spellings are matched to one name.', body: rows(data.byGovernorate, { drill: 'gov', empty: robo ? 'No paid teams yet.' : 'No registrations yet.' }) }));
    if (!p.flex && data.byCountry && Object.keys(data.byCountry).length) parts.push(qcard({ q: 'Teams by country', desc: 'Where paid teams registered from.', body: rows(data.byCountry, { drill: 'country' }) }));
    if (p.id === 'nasa') parts.push(qcard({ q: 'How do we count NASA?', desc: 'The rules, the same every year.', body: `<ul class="list plain">${[
      'Parent’s name and email are “N/A”: the person is 18 or older. This is normal, nothing is missing.',
      'Parent’s email is written: the person is under 18.',
      'Team name is “N/A”: the person does not continue with us, but still counts in the total number of people.',
      'A team counts once in its city, however many people are in it.',
      'All four cities (Sharjah, Al Ain, Muscat, Dubai) are added together.'].map(x => `<li><span>${x}</span></li>`).join('')}</ul>` }));
    parts.push(qcard({ q: 'Data checks', desc: 'Things to clean in the sheet.', body: `<ul class="list">
      ${data.matching ? `<li><span>Approved ${W} matched for sure (${esc((data.matching.keys || []).join(' + '))})</span><b>${num(data.matching.sure)}</b></li>
      <li class="drill" role="button" tabindex="0" data-drill="review"><span>Approved ${W} to check by hand${data.matching.review && !me.viewer ? RV_DOT : ''}</span><b class="${data.matching.review ? 'warnt' : ''}">${num(data.matching.review)}</b></li>
      <li class="drill" role="button" tabindex="0" data-drill="notfound"><span>In the filtration sheet but not in registration</span><b>${num(data.matching.notFound)}</b></li>` : ''}
      ${p.flex ? '' : `<li><span>Governorate needs review${data.byGovernorate?.['Needs review'] ? RV_DOT : ''}</span><b>${num(data.byGovernorate?.['Needs review'] || 0)}</b></li>`}
      ${data.noTeam ? `<li><span>People registered without a team name (empty or “N/A”)</span><b>${num(data.noTeam)}</b></li>` : ''}
      ${robo ? `<li><span>Kit type unknown</span><b>${num(data.kits?.['Kit type unknown'] || 0)}</b></li>` : ''}
      <li><span>Test registrations hidden</span><b>${num(data.hiddenTests || 0)}</b></li></ul>` }));

    return `<div class="grid details-grid">${balanceGrid(parts)}</div>`;
  }

  // ---------- kits plan ----------
  const planRows = () => kitPlanRows(p, data);
  function kitPlanDrawer(filter) {
    const all = planRows(), list = filter === 'missing' ? all.filter(r => +r.missing > 0) : filter === 'call' ? all.filter(r => r.contact && !r.done) : all;
    const types = [...new Set(Object.keys(p.fee?.kits || {}).concat(all.map(r => r.kit)).filter(Boolean))];
    const k = r => esc(r.key);
    const pc = [col.team, col.supervisor, col.phone,
      { key: 'kit', label: 'Kit type', html: r => `<input class="note" list="kp-types" data-f="kit" value="${esc(r.kit)}" aria-label="Kit type for ${esc(r.team)}">`, text: r => r.kit },
      { key: 'needed', label: 'Needed', html: r => `<input class="num" type="number" min="0" data-f="needed" value="${esc(r.needed)}" aria-label="Kits needed">`, text: r => r.needed },
      { key: 'missing', label: 'Missing', html: r => `<input class="num" type="number" min="0" data-f="missing" value="${esc(r.missing)}" aria-label="Kits missing">`, text: r => r.missing },
      { key: 'contact', label: 'Call?', html: r => `<label class="tick"><input type="checkbox" data-f="contact" ${r.contact ? 'checked' : ''}> call</label>`, text: r => r.contact ? 'Yes' : '' },
      { key: 'shipped', label: 'Kit shipped?', html: r => `<label class="tick"><input type="checkbox" data-f="shipped" ${r.shipped ? 'checked' : ''}> shipped</label>${r.shippedOn ? `<small>${esc(r.shippedOn)}</small>` : ''}`, text: r => r.shipped ? `Shipped ${r.shippedOn || ''}`.trim() : 'Not yet' },
      { key: 'done', label: 'Done', html: r => `<label class="tick"><input type="checkbox" data-f="done" ${r.done ? 'checked' : ''}> done</label>`, text: r => r.done ? 'Done' : '' },
      { key: 'save', label: '', html: r => `<button class="ghost sm" type="button" data-kp="${k(r)}">Save</button>${r.by ? `<small>${esc(r.by.split('@')[0])} · ${esc(r.on)}</small>` : ''}` }];
    const d = openDrawer({ title: filter === 'missing' ? 'Kits missing' : filter === 'call' ? 'Teams to call about kits' : 'Kits plan', desc: 'Change a row, then Save. Everyone sees the same plan.', rows: list, columns: pc,
      actions: [sendList('Kits plan', pc.filter(c => c.key !== 'save')), ...sheetAction('Kits plan', [col.team, orgCol, lvCol, ...pc.slice(1)]), ...contactActions()],
      onClick: async (e, shown, redraw) => {
        const b = e.target.closest('[data-kp]'); if (!b) return;
        const tr = b.closest('tr'), val = f => tr.querySelector(`[data-f="${f}"]`), r = list.find(x => x.key === b.dataset.kp);
        const row = { key: r.key, team: r.team, kit: val('kit').value.trim(), needed: +val('needed').value || 0, missing: +val('missing').value || 0, contact: val('contact').checked, done: val('done').checked, shipped: val('shipped').checked };
        b.disabled = true;
        try {
          await saveKitPlan(id, row);
          const keep = (data.kitPlan || []).filter(x => String(x['Team key']) !== r.key);
          data.kitPlan = [...keep, { 'Team key': r.key, Team: r.team, 'Kit type': row.kit, Needed: row.needed, Missing: row.missing, 'Contact needed': row.contact, Done: row.done, Shipped: row.shipped, 'Shipped on': row.shipped ? (r.shippedOn || new Date().toISOString().slice(0, 10)) : '', By: session()?.email || '', On: new Date().toISOString().slice(0, 10) }];
          Object.assign(r, row, { shippedOn: row.shipped ? (r.shippedOn || new Date().toISOString().slice(0, 10)) : '' }); forget(id); draw(); toast('Saved'); b.disabled = false;
        } catch (x) { b.disabled = false; toast(x.message); }
      } });
    if (!document.getElementById('kp-types')) d.el.insertAdjacentHTML('beforeend', `<datalist id="kp-types">${types.map(t => `<option value="${esc(t)}">`).join('')}</datalist>`);
  }

  // ---------- teams pipeline & teams interested ----------
  function leadDrawer(kind, title, desc) {
    const isPipe = kind === 'pipeline';
    const saveFn = isPipe ? savePipeline : saveInterested;
    const pcols = [{ key: 'contact', label: 'Contact' }, col.phone, col.email, { key: 'team', label: 'Team' }, { key: 'center', label: 'Center' }, { key: 'teams', label: 'Teams' },
      { key: 'by', label: 'Added by', html: r => esc(String(r.by || '').split('@')[0]), text: r => r.by }, { key: 'on', label: 'Added', cls: 'nowrap' },
      { key: 'registered', label: 'Status', html: r => r.registered ? '<span class="okb">✓ Registered</span>' : `Waiting <button class="link" type="button" data-unlead="${esc(r.id)}">Remove</button>`, text: r => r.registered ? 'Registered' : 'Waiting' }];
    openDrawer({ title, desc, rows: [...(data[kind] || [])].sort((a, b) => a.registered - b.registered), columns: pcols,
      actions: [sendList(title, pcols), { label: 'Email these', run: list => openCompose({ title: 'Email these contacts', bcc: list.filter(r => r.email).map(r => ({ name: r.contact, email: r.email })), subject: `${p.name}: registration`, text: '' }) }],
      onClick: async (e, shown, redraw) => {
        const b = e.target.closest('[data-unlead]'); if (!b) return;
        b.disabled = true;
        try { await saveFn(id, { id: b.dataset.unlead }, true); data[kind] = data[kind].filter(x => x.id !== b.dataset.unlead); if (isPipe) recount(); else forget(id); shown.splice(0, shown.length, ...data[kind]); redraw(); draw(); toast('Removed'); }
        catch (x) { b.disabled = false; toast(x.message); }
      } });
  }
  const recount = () => { data.promised = (data.pipeline || []).filter(x => !x.registered).reduce((n, x) => n + (+x.teams || 1), 0); forget(id); };
  root.addEventListener('submit', async e => {
    const isPipe = e.target.id === 'pipe-form', isInt = e.target.id === 'int-form';
    if (!isPipe && !isInt) return;
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target)), btn = e.target.querySelector('button');
    if (!f.contact.trim() || !(f.team.trim() || f.center.trim())) return toast('Add the contact name and the team or center name.');
    if (!f.teams) f.teams = '1';
    btn.disabled = true;
    try {
      const saveFn = isPipe ? savePipeline : saveInterested;
      const kind = isPipe ? 'pipeline' : 'interested';
      const r = await saveFn(id, f);
      const names = new Set(teams().flatMap(t => [String(t.team).toLowerCase().trim(), String(t.org).toLowerCase().trim()]));
      (data[kind] ||= []).push({ ...f, id: r.id, teams: +f.teams || 1, by: session()?.email || '', on: new Date().toISOString().slice(0, 10), registered: names.has(f.team.toLowerCase().trim()) || (!!f.center && names.has(f.center.toLowerCase().trim())) });
      if (isPipe) recount(); else forget(id);
      draw(); toast(isPipe ? 'Added to the pipeline' : 'Added to Teams interested');
    } catch (x) { btn.disabled = false; toast(x.message); }
  });

  function draw() {
    const view = root.querySelector('#view');
    const cn = root.querySelector('#closed-note'); if (cn) cn.hidden = noSheet || data.teams == null;
    if (noSheet) {
      const ended = ['closed', 'done'].includes(st.key), fin = p.lastYear?.total;
      view.innerHTML = ended && fin
        ? `<div class="grid q-grid"><section class="qcard wide"><header><h3>${esc(st.label)} with ${num(fin)} teams</h3></header><p class="ph">This project has ended. Its final count was ${num(fin)} teams. ${me.viewer ? 'There are no charts for this season.' : 'Its registration sheet is not linked in Settings, so there are no charts for it. Add the sheet link in Settings to see them.'}</p></section></div>`
        : ended ? '<div class="grid q-grid"><section class="qcard wide"><header><h3>Registration is closed</h3></header><p class="ph">There is nothing to show right now.</p></section></div>'
        : p.autoSheet ? `<div class="grid q-grid"><section class="qcard wide"><header><h3>${st.key === 'soon' ? `Registration opens on ${new Date(st.opens).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'No teams yet'}</h3></header><p class="ph">The numbers, charts and infographic appear here by themselves with the first team.</p></section></div>`
        : st.key === 'soon' ? '<div class="grid q-grid"><section class="qcard wide"><header><h3>Registration is not open yet</h3></header><p class="ph">The numbers, charts and infographic appear here when it opens.</p></section></div>'
        : '<div class="grid q-grid"><section class="qcard wide"><header><h3>No registration sheet linked yet</h3></header><p class="ph">This project has no numbers to show. Add its sheet link in Settings and the numbers, charts and infographic appear here.</p></section></div>';
      return;
    }
    if (me.viewer && tab === 'details') tab = 'overview';
    // Orange dot on More details while anything there still needs review (governorates, national IDs, names, emails, teams to check by hand).
    const rvN = me.viewer ? 0 : (data.byGovernorate?.['Needs review'] || 0) + (data.matching?.review || 0) + ['id', 'name', 'email'].reduce((t, k) => t + (data.dataIssues?.[k] || 0), 0);
    const tdb = root.querySelector('#tab-details'), tdd = tdb?.querySelector('.rv-dot');
    if (tdb && rvN && !tdd) tdb.insertAdjacentHTML('beforeend', '<i class="rv-dot" aria-hidden="true"></i>');
    if (tdb && !rvN && tdd) tdd.remove();
    view.innerHTML = tab === 'details' ? details()
      : tab === 'filtration' ? filtration()
        : tab === 'infographic' ? infoTab()
          : tab === 'ai' ? aiTab()
          : tab === 'feedback' ? feedbackHtml(fbData)
            : overview();
    if (tab === 'feedback' && !fbBusy) { fbBusy = true; feedback(id).then(x => { fbData = x; }).catch(e => { if (!fbData?.seasons) fbData = { error: e.message }; }).then(() => { fbBusy = false; if (alive && tab === 'feedback') { view.innerHTML = feedbackHtml(fbData); } }); }
    view.querySelector('#send-ig')?.addEventListener('click', sendInfographic);
    if (tab === 'ai') {
      fillAnalysis(false);
      view.querySelector('#ai-redo').onclick = () => fillAnalysis(true);
    }
    // Generate again while a sheet already exists: warn and point to Update instead.
    const showExists = (url) => {
      const resEl = view.querySelector('#fil-res'), stEl = view.querySelector('#fil-st');
      if (stEl) stEl.textContent = '';
      resEl.innerHTML = `<div class="fil-box fil-warn" role="alert">
          <p><b>A filtration sheet was already generated for this project.</b></p>
          <p>To add the new registrations, press <b>Update same sheet</b>: it keeps every row and tab the coordinator deleted out, and adds new teams only.
          <b>Generate anyway</b> makes a brand-new sheet from the registration sheet, without the coordinator's edits.</p>
          <p class="fil-btns">${url ? `<a class="primary" href="${esc(url)}" target="_blank" rel="noopener">Open sheet</a>` : ''}
            <button class="ghost" type="button" data-fil="update">Update same sheet</button>
            <button class="ghost" type="button" data-fil="force">Generate anyway</button></p></div>`;
      resEl.querySelector('[data-fil="update"]').onclick = () => runGen(true);
      resEl.querySelector('[data-fil="force"]').onclick = () => runGen(false, true);
    };
    const runGen = async (update, force = false) => {
      const btn = view.querySelector(update ? '#gen-fil' : '#gen-fil-new') || view.querySelector('#gen-fil');
      const stEl = view.querySelector('#fil-st'), resEl = view.querySelector('#fil-res');
      if (btn) btn.disabled = true;
      stEl.textContent = update ? 'Updating filtration sheet…' : 'Generating unified filtration sheet…';
      try {
        const sFil = getSettings(id).filSheet || '';
        const r = await createFiltrationSheet(id, { update: !!update, url: sFil, force: !!force });
        setSettings(id, { filSheet: r.url });
        if (r.exists) { showExists(r.url); return; }
        stEl.textContent = r.updated ? `✓ Updated same sheet · ${num(r.added || 0)} new ${id === 'nasa' ? (r.added === 1 ? 'person' : 'people') : r.added === 1 ? 'team' : 'teams'} added` : '✓ Created on your Drive';
        const sumTxt = r.people != null ? `${num(r.people)} people in ${num(r.counts.ready)} teams${r.failed?.length ? `. Not updated: ${esc(r.failed.join(' · '))}` : ''}` : r.dual
          ? `GP ${num(r.counts.gpReady)} ready (${num(r.counts.gpDups)} dup) · STEM ${num(r.counts.stemReady)} ready (${num(r.counts.stemDups)} dup)${r.counts.startupsReady ? ` · Startups ${num(r.counts.startupsReady)} ready` : ''}`
          : `${num(r.counts.ready)} ready of ${num(r.counts.total)} (${num(r.counts.duplicatesRemoved)} duplicates removed)`;
        resEl.innerHTML = `<div class="fil-box"><p><b>${esc(r.title)}</b> — ${sumTxt}.</p>
          <p class="fil-btns"><a class="primary" href="${esc(r.url)}" target="_blank" rel="noopener">Open sheet after filtration</a></p></div>`;
        // Read the new sheet in the background; the page updates when it arrives (the box above stays until then).
        forget(id);
        setTimeout(() => getProject(id, true).then(d => { if (alive && d) apply(me, JSON.parse(JSON.stringify(d)), true); }).catch(() => {}), 2500);
      } catch (err) {
        stEl.textContent = '✕ ' + err.message;
      } finally { if (btn) btn.disabled = false; }
    };
    // End filter: ask first, then codes for every team left; the sheet closes until somebody opens it again.
    const filAct = async (fn, wait) => {
      const stEl = view.querySelector('#fil-st'); view.querySelectorAll('.fil-actions button, .fil-box button').forEach(b => { b.disabled = true; }); stEl.textContent = wait;
      try { filSt = await fn(id); forget(id); draw(); view.querySelector('#fil-st').textContent = filSt.closed ? `✓ Closed · ${num(filSt.closed.teams)} ${W} have their code` : '✓ Open again'; }
      catch (e) { stEl.textContent = '✕ ' + e.message; view.querySelectorAll('.fil-actions button, .fil-box button').forEach(b => { b.disabled = false; }); }
    };
    const tdBox = view.querySelector('#td-body');
    if (tdBox) {
      const wire = () => { const tv = tdBox.querySelector('[data-td-travel]'); if (tv) tv.onclick = async () => { const s = tdBox.querySelector('#td-st'); tv.disabled = true; s.textContent = 'Adding the teams…'; try { const r = await teamsTravel(id); s.textContent = r.added || r.fixed ? `✓ ${num(r.added)} ${r.added === 1 ? 'person' : 'people'} added${r.fixed ? ` · ${num(r.fixed)} names corrected` : ''}` : '✓ Nothing new'; } catch (e) { s.textContent = '✕ ' + e.message; } tv.disabled = false; }; tdBox.querySelectorAll('[data-td]').forEach(b => { b.onclick = () => openTeamsMail({ id, kind: b.dataset.td, data: tdData, done: getSettings(id).dates?.done, onDone: load }); }); };
      const load = () => teamsData(id).then(x => { tdData = x; }).catch(e => { tdData = { error: e.message }; }).then(() => { if (alive && tdBox.isConnected) { tdBox.innerHTML = teamsCardBody(tdData); wire(); const tm = view.querySelector('#tm-body'); tm.innerHTML = mailsCardBody(tdData); tm.querySelectorAll('[data-tm]').forEach(b => { b.onclick = () => openFinalsMail({ id, kind: b.dataset.tm, data: tdData, done: getSettings(id).dates?.done, onDone: load }); }); } });
      wire(); load();
    }
    const endBtn = view.querySelector('#fil-end');
    if (endBtn) endBtn.onclick = () => {
      const box = view.querySelector('#fil-res');
      box.innerHTML = `<div class="fil-box fil-warn" role="alert"><p><b>End the filter now?</b></p>
        <p>Every team still in After filtration gets its own code in the first column, and the sheet closes: new registrations are not added any more. Finish deleting the teams that do not qualify first.</p>
        <p class="fil-btns"><button class="primary" type="button" id="fil-yes">End filter and give codes</button><button class="ghost" type="button" id="fil-no">Not yet</button></p></div>`;
      box.querySelector('#fil-no').onclick = () => { box.innerHTML = ''; };
      box.querySelector('#fil-yes').onclick = () => filAct(endFilter, 'Adding the last registrations, then the codes…');
    };
    const reBtn = view.querySelector('#fil-reopen'); if (reBtn) reBtn.onclick = () => filAct(openFilter, 'Opening…');
    if (view.querySelector('.fil-actions') && filSt === undefined) {
      filSt = null;
      filState(id).then(x => { filSt = x; if (x.url && x.url !== getSettings(id).filSheet) setSettings(id, { filSheet: x.url }); if (alive && view.querySelector('.fil-actions') && !view.querySelector('#fil-res')?.innerHTML && (x.closed || !view.querySelector('.fil-actions a') && x.url)) draw(); }).catch(() => {}); // an older server: the buttons stay as they were
    }
    const genBtn = view.querySelector('#gen-fil');
    if (genBtn) genBtn.onclick = () => runGen(!!getSettings(id).filSheet);
    const genNewBtn = view.querySelector('#gen-fil-new');
    if (genNewBtn) genNewBtn.onclick = () => showExists(getSettings(id).filSheet || '');
  }

  function sendInfographic() {
    const name = session()?.name || '';
    openCompose({ title: 'Send the infographic', subject: `${p.name} — registration infographic · ${today()}`,
      text: reportMessage({ title: 'registration infographic', project: p.name, count: data.teams, unit: U, name }),
      file: () => makePdf(`${p.name} - Infographic`, infographicDoc(p, data, session()?.email, mon)) });
  }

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

  const openDrill = d => { if (!d?.key || !DRILLS[d.key]) return; if (me.viewer && !['teams', 'today', 'day', 'track', 'level', 'approved', 'gov', 'stage', 'org', 'orgall', 'trk', 'porg', 'porgall', ...(p.flex ? ['country'] : [])].includes(d.key)) return; DRILLS[d.key](d.value); };
  let loaded = false, noSheet = false;
  const onDrill = e => { if (loaded) openDrill(e.detail); else sessionStorage.setItem('marsad.drill', JSON.stringify(e.detail)); };
  addEventListener('marsad:drill', onDrill);

  const shown = st.key === 'soon' ? null : peekProject(id); // not open yet: never the saved numbers of an older season
  if (p.teamsForm) setTimeout(() => { if (alive) feedback(id).then(x => { fbData = x; }).catch(() => {}); }, 400); // ready before the tab is opened
  const apply = (m, d, force = false) => {
    const sig = JSON.stringify([m?.view, d?.updated, d?.teams, d?.promised, d?.kitShipping?.left, d?.questions?.waiting, d?.matching, d?.approved]);
    if (!force && sig === renderedSig) return;
    renderedSig = sig;
    me = m; data = d || {}; if (data.updated || data.teams != null) noSheet = false;
    root.querySelector('#tab-details').hidden = !!me.viewer;
    const le = lastEdition(p, data); if (le) { const b = root.querySelector('.phead .st'); b.textContent = 'Closed'; b.className = 'st st-closed'; } root.querySelector('#season').textContent = le ? `${le} ·` : data.season ? `Season ${data.season} ·` : '';
    if (data.updated) root.querySelector('#upd').textContent = 'Updated ' + new Date(data.updated).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    draw();
  };

  if (shown) { apply(me, JSON.parse(JSON.stringify(shown)), true); markStale(savedAge('p', id) > 20); }
  else if (st.key === 'soon') { noSheet = true; apply(me, {}, true); } // the opening day at once; the first team replaces it by itself
  emitSync('syncing');
  let loadErr = '';
  Promise.all([getMe().catch(() => ({ viewer: true })), getProject(id, false).catch(e => { loadErr = e.message; return null; })]).then(([m, d]) => {
    setTimeout(() => dispatchEvent(new Event('marsad:loaded')));
    if (!alive) return;
    if (!visibleProjects(m).some(x => x.id === id)) { location.hash = '/'; return; }
    loaded = true; markStale(false);
    if (d) {
      apply(m, JSON.parse(JSON.stringify(d)));
      emitSync('ok');
    } else if (!loadErr) {
      noSheet = true;
      apply(m, {});
      emitSync('ok');
    } else {
      emitSync('error', loadErr);
    }
    if (loadErr) root.querySelector('#view').insertAdjacentHTML('afterbegin', `<p class="loaderr" role="alert"><b>Could not refresh live numbers.</b> ${esc(loadErr)}${shown ? ' Showing saved data.' : ''}</p>`);
    const waiting = sessionStorage.getItem('marsad.drill'); sessionStorage.removeItem('marsad.drill');
    if (waiting) try { openDrill(JSON.parse(waiting)); } catch { /* ignore */ }
  });
  // Keep the page fresh while it is open: quiet background read every minute (the backend refreshes every 15). Never redraws while a list,
  // the email box or a running Generate is open, and only redraws when a number really changed.
  const tick = setInterval(() => {
    if (document.hidden || document.querySelector('.drawer, .compose, .mail') || root.querySelector('#fil-st')?.textContent.endsWith('…')) return;
    getProject(id, false).then(d => { if (alive && d) apply(me, JSON.parse(JSON.stringify(d))); }).catch(() => {});
  }, 60000);
  return () => { alive = false; markStale(false); clearInterval(tick); removeEventListener('marsad:drill', onDrill); document.removeEventListener('click', onDocClick); };
}

function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('p'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.toggle('ok', /^✓/.test(msg)); t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2400);
}
