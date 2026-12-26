// Every number MARSAD shows on screen, worked out with the same functions the screens use,
// so the voice can answer about any of them and always say the same number.
import { metrics, NOTES, beforeAfter, daysSinceOpen, todayIso, approvedOf, speedOf, afterData, govRows, decisionsOf, pct, sameDay } from './insight.js';
import { statusOf, targetOf } from './status.js';

const note = x => (x ? [x.miss, x.means].filter(s => s && s !== '—').join(' ') : undefined);
const clean = o => JSON.parse(JSON.stringify(o, (k, v) => (v === undefined || (typeof v === 'number' && !isFinite(v)) ? undefined : v)));

/** Overview cards (the Overview tab, or the After filtration tab's copy on approved teams). */
function overview(p, d, filtered, full) {
  const m = metrics(p, d), robo = p.kind === 'robotics';
  const o = { teams: m.v };
  if (m.range) {
    const R = m.range;
    o.target = { low: R.low, high: R.high, percent_of_low_end: pct(m.v, R.low), note: note(NOTES.target(m)) };
    o.levels = Object.fromEntries(['GP', 'STEM'].map(k => { const r = R.parts[k], lv = m.byLevel?.[k] || 0;
      return [k, { teams: lv, target_low: r[0], target_high: r[1], percent_of_low_end: pct(lv, r[0]), note: note(NOTES.level(m, k)) }]; }));
  } else {
    o.target = { target: m.target, percent_of_target: m.target ? pct(m.v, m.target) : null, promised_in_pipeline: !filtered ? m.promised : undefined, note: note(NOTES.target(m)) };
  }
  if (!filtered) o.today = { registered_today: m.todayNew, average_per_day: m.perDay, days_since_launch: m.daysOpen, note: note(NOTES.perDay(m)) };
  const days = daysSinceOpen(p, d), sp = speedOf(days), peak = days.slice(0, -1).reduce((b, x) => (x[1] > b[1] ? x : b), ['', 0]);
  o.speed = { answer: sp.label, compare: sp.line, best_day: peak[1] ? { day: peak[0], teams: peak[1] } : null, today_so_far: days[days.length - 1][1],
    per_day: Object.fromEntries(days.filter(x => x[1])), days_shown: days.length, new_this_week: m.weekNew, new_week_before: m.prev, note: note(NOTES.speed(m)) };
  if (m.range && !filtered && full.funnel?.[1]) {
    const reg = full.funnel[0].n, ok = full.funnel[1].n;
    o.passed_filtration = { passed: ok, percent: pct(ok, reg), did_not_pass_yet: reg - ok };
  } else if (m.target) {
    o.coverage = { covered_percent: m.coveragePct, left_to_target: m.gap, weeks_left: m.weeksLeft, phase: m.phase, note: note(NOTES.pipelineCoverage(m)) };
  }
  if (!m.byLevel && d.byTrack && Object.keys(d.byTrack).length) o.by_class = d.byTrack;
  if (!filtered && full.funnel) o.stages = Object.fromEntries(full.funnel.map(x => [x.stage, x.n]));
  if (!filtered && robo && full.pending != null) o.registered_not_paid = full.pending;
  o.girls_boys = { girls: m.girls, boys: m.boys, girls_percent: m.girlsPct, boys_percent: m.boysPct, members: m.people, members_no_gender: m.genderMissing, note: note(NOTES.girls(m)) };
  if (p.governorates === 'management' && d.lists?.teams?.length) {
    const g = govRows(d.lists.teams.filter(t => t.paid !== false));
    o.governorates = { rows: Object.fromEntries(g.map(([k, x]) => [k === 'Needs review' ? 'Not clear yet (needs review)' : k, x.GP || x.STEM ? { total: x.n, GP: x.GP, STEM: x.STEM } : x.n])),
      governorates_count: g.filter(([k]) => k !== 'Needs review').length, note: note(NOTES.govs(m)) };
  }
  if (p.flex) { o['by_' + p.flex.place[0]] = d.byCountry; if (o.by_class && Object.keys(o.by_class).length) o['by_' + p.flex.group] = o.by_class; delete o.by_class; if (d.ages) o.teams_by_age = { all_under_18: d.ages.under, all_18_or_older: d.ages.over, mixed: d.ages.mixed, people_18_or_older: d.adults }; if (d.submitted != null) o.teams_that_submitted_a_project = d.submitted; if (d.peopleByPlace) { o.people = d.people; o['people_by_' + p.flex.place[0]] = d.peopleByPlace; } }
  if (p.emirates && d.byEmirate) o.by_emirate = d.byEmirate;
  if (!filtered && p.kind === 'ideas' && Object.keys(d.byLabel || {}).length) o.by_label = d.byLabel;
  return o;
}

/** After filtration tab. */
function filtration(p, data) {
  const m = metrics(p, data), af = data.autoFiltration;
  if (m.approved == null && !af) return { note: note(NOTES.filtration(m)) };
  const { before: b, after: a } = beforeAfter(data);
  const share = (o, k) => { const t = (o.girls || 0) + (o.boys || 0); return t ? Math.round((o[k] || 0) / t * 100) : null; };
  const kept = (x, y) => ({ before: x ?? null, after: y ?? null, percent_kept: x ? pct(y || 0, x) : null });
  const ok = approvedOf(data), passedIn = g => ok.filter(t => t.governorate === g).length;
  const govRate = Object.entries(data.byGovernorate || {}).filter(([g, n]) => g !== 'Needs review' && n >= 3).map(([g, n]) => [g, Math.round(passedIn(g) / n * 100)]).sort((x, y) => y[1] - x[1]);
  const lvRate = k => (b[k] ? pct(a[k], b[k]) : null);
  return {
    same_overview_on_approved_teams: overview(p, afterData(data), true, data),
    before_after: { teams: kept(b.teams, a.teams), members: kept(b.people, a.people),
      girls: { ...kept(b.girls, a.girls), percent_of_members_before: share(b, 'girls'), percent_of_members_after: share(a, 'girls') },
      boys: { ...kept(b.boys, a.boys), percent_of_members_before: share(b, 'boys'), percent_of_members_after: share(a, 'boys') },
      governorates: kept(b.govs, a.govs), ...(b.GP || b.STEM ? { GP: kept(b.GP, a.GP), STEM: kept(b.STEM, a.STEM) } : {}) },
    cleaned_and_flagged: { duplicates_removed: data.duplicates || 0, test_registrations_hidden: data.hiddenTests || 0,
      ...(af ? { auto_approved: af.counts.passed, idea_check_flags: af.counts.ideaCheck ?? af.counts.unrelated ?? 0,
        ...(af.mode === 'egypt' ? { school_review: af.counts.schoolReview, non_stem_schools: af.counts.nonStem, gp_not_2027: af.counts.notGrad2027 } : {}) } : {}),
      ...(data.matching ? { approved_to_check_by_hand: data.matching.review } : {}) },
    summary: { passed: a.teams, of: b.teams, pass_rate_percent: m.passRate, GP_pass_rate: lvRate('GP'), STEM_pass_rate: lvRate('STEM'),
      strongest_governorate: govRate[0] ? { name: govRate[0][0], percent: govRate[0][1] } : null,
      weakest_governorate: govRate.length > 1 ? { name: govRate[govRate.length - 1][0], percent: govRate[govRate.length - 1][1] } : null, note: note(NOTES.filtration(m)) },
    passed_by_governorate: Object.fromEntries(Object.entries(data.byGovernorate || {}).filter(([g]) => g !== 'Needs review').sort((x, y) => y[1] - x[1]).slice(0, 10)
      .map(([g, n]) => [g, { passed: passedIn(g), registered: n, percent: n ? Math.round(passedIn(g) / n * 100) : 0 }])),
    filter_rule_counts: af ? clean({ tests: af.counts.tests, school_review: af.counts.schoolReview, non_stem: af.counts.nonStem, not_2027: af.counts.notGrad2027, idea_check: af.counts.ideaCheck ?? af.counts.unrelated }) : undefined,
    read_at: data.updated || undefined
  };
}

/** More details tab (people who may see everything). plan = kit plan rows, as on screen. */
function details(p, data, plan) {
  const robo = p.kind === 'robotics', ks = data.kitShipping, teams = data.lists?.teams || [], paid = teams.filter(t => t.paid), o = {};
  if (p.pipeline) {
    const pl = data.pipeline || [], il = data.interested || [];
    o.pipeline = { promised_not_registered: data.promised || 0, already_registered: pl.filter(x => x.registered).length };
    o.interested = { waiting: il.filter(x => !x.registered).length, converted_to_registered: il.filter(x => x.registered).length };
  }
  if (robo && (ks || Object.keys(data.kits || {}).length)) o.kits = { not_shipped: ks?.left, shipped: ks?.shipped, needing_shipping: ks?.need, by_type: data.kits || {} };
  else {
    if (p.kitPlan && plan) { const sum = k => plan.reduce((n, r) => n + (+r[k] || 0), 0);
      o.kit_plan = { kits_missing: sum('missing'), teams_to_call: plan.filter(r => r.contact && !r.done).length, shipped: plan.filter(r => r.shipped).length, teams: plan.length, done: plan.filter(r => r.done).length, kits_needed: sum('needed') }; }
    if (ks && ks.need) o.kits = { not_shipped: ks.left, shipped: ks.shipped, needing: ks.need, by_type: data.kits || {} };
  }
  if (robo) o.income = { amount: data.income != null ? Math.round(data.income) : null, currency: data.currency, paying_teams: data.teams,
    average_per_team: data.teams && data.income != null ? Math.round(data.income / data.teams) : null, usd_rate: data.usdRate || undefined };
  if (data.questions) { const q = data.questions; o.website_messages = { this_week: q.week, total: q.total, waiting: q.waiting ?? 0, answered: q.replied ?? 0, auto_answered: q.auto || undefined, today: q.today }; }
  if (data.funnel) o.selected_teams = Object.fromEntries(data.funnel.slice(1).map(x => [x.stage, x.n]));
  const issues = data.lists?.issues || [];
  o.who_to_call = { ...(robo ? { paid_no_team_names: paid.filter(t => !t.members).length, registered_not_paid: teams.filter(t => !t.paid).length } : {}),
    ...(ks?.need ? { kit_not_shipped: ks.left } : {}),
    ...(data.dataIssues ? { data_issues: { ...Object.fromEntries(['id', 'name', 'email'].map(k => { const l = issues.filter(x => x.kinds.includes(k)), s = l.filter(x => x.who === 'Supervisor').length;
      return [{ id: 'national_id_wrong_or_missing', name: 'name_not_complete', email: 'email_wrong_or_empty' }[k], { count: data.dataIssues[k] || 0, team_members: l.length - s, supervisors: s }]; })),
      all_people: data.dataIssues.people, all_teams: data.dataIssues.teams } } : {}),
    ...(data.questions ? { website_messages_not_answered: data.questions.waiting ?? data.questions.total } : {}) };
  if (p.governorates === 'details') o.by_governorate = data.byGovernorate || {};
  if (data.byCountry && Object.keys(data.byCountry).length) o.by_country = data.byCountry;
  o.data_checks = { ...(data.matching ? { matched_for_sure: data.matching.sure, to_check_by_hand: data.matching.review, in_filtration_not_in_registration: data.matching.notFound } : {}),
    governorate_needs_review: data.byGovernorate?.['Needs review'] || 0, ...(robo ? { kit_type_unknown: data.kits?.['Kit type unknown'] || 0 } : {}), test_registrations_hidden: data.hiddenTests || 0 };
  return o;
}

/** Everything one project's screens show. */
export function projectFacts(p, data, { viewer = false, plan = null } = {}) {
  const hasFil = p.hasFiltration || ['iot-eg', 'deeptech', 'iot-ae'].includes(p.id);
  const out = { project: p.name, status: statusOf(p).key, overview: overview(p, data, false, data) };
  if (hasFil) out.after_filtration = filtration(p, data);
  else out.after_filtration = { note: 'This project has no filtration stage. Teams count once they pay (order ID).', duplicates_removed: data.duplicates || 0, test_registrations_hidden: data.hiddenTests || 0 };
  if (!viewer) out.more_details = details(p, data, plan);
  if (!viewer && data.noTeam) out.more_details.people_registered_without_a_team_name = data.noTeam;
  return clean(out);
}

/** Home page numbers. rows: [{ p, s }] for the projects this person sees; sum = getSummary(). */
export function homeFacts(projects, sum) {
  const rows = projects.map(p => { const st = statusOf(p), s = sum[p.id] || {}, target = targetOf(p), v = s.teams || 0;
    return { p, st, s, v, target, linked: !!sum[p.id], pct: target && sum[p.id] ? v / target : null }; });
  const live = rows.filter(r => r.st.key === 'live');
  return clean({
    open_now: live.length,
    live: live.map(r => ({ project: r.p.name, teams: r.linked ? r.v : 'sheet not connected', target: r.target || null, percent_of_target: r.target && r.linked ? pct(r.v, r.target) : null, new_this_week: r.s.weekNew || 0, closes: r.st.closes || null })),
    season_total_teams: live.reduce((n, r) => n + r.v, 0),
    first_days_vs_last_year: live.map(r => { const sd = r.linked ? sameDay(r.p, r.s) : null; return sd ? { project: r.p.name, days: sd.day, this_year: r.v, last_year_same_days: sd.at.all } : null; }).filter(Boolean),
    this_week_focus: decisionsOf(live).map(d => `${d.short}: ${d.text}`),
    website_messages: live.filter(r => r.s.questions).map(r => ({ project: r.p.name, this_week: r.s.questions.week, total: r.s.questions.total, waiting: r.s.questions.waiting || 0 })),
    coming_soon: rows.filter(r => r.st.key === 'soon' || r.st.key === 'unknown').map(r => ({ project: r.p.name, opens: r.st.opens || null, target: r.target || null })),
    completed: rows.filter(r => ['done', 'closed'].includes(r.st.key)).map(r => ({ project: r.p.name, final_teams: r.p.lastYear?.total ? (r.s.teams || r.p.lastYear.total) : null }))
  });
}
export { todayIso };
