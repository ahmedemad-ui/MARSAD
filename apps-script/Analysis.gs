// ---------- AI Agent analysis (per project; every line must stand on a number from the data) ----------
// The analysis is read by a PMP / data-analysis manager, so: no line without a number from the data, no number the
// data does not have, no generic praise or filler ("100% support responsiveness", "robust ecosystem"…).
// 1) analysisFacts_ works out the numbers once (shares, gaps, week change, approval rate, governorates with no team);
// 2) the AI writes from those numbers only; 3) groundAnalysis_ drops any line that fails; 4) a section left empty is
// filled from the data engine (pmpFallbackAnalysis_), which is built from the same numbers.
var EG_GOVS_ = 27;
// Harsh words management should never read; a line with one is dropped and the data engine tops the section up.
var AI_HARSH_ = /\b(behind|lagging|late|falling|fell|dropped|weak\w*|poor\w*|fail\w*|scandal|disappoint\w*|alarming|critical\w*)\b/i;
var AI_FILLER_ = /responsiveness|synerg|robust|leverag|ecosystem|footprint|holistic|world[- ]class|best[- ]in[- ]class|best practice|impressive|excellent|outstanding|remarkable|strong foundation|solid foundation|baseline|s-curve|stakeholder engagement|brand (awareness|visibility)|thought leader|game[- ]chang|cutting[- ]edge|innovative spirit|vibrant|dynamic|commitment to|passion|social media|marketing campaign|influencer|ambassador|alumni|testimonial|media coverage|press|newsletter/i;
function pct_(a, b) { return b ? Math.round(a / b * 100) : null; }
function topOf_(obj, skip) {
  return Object.keys(obj || {}).filter(function (k) { return k && !(skip && skip.test(k)) && obj[k] > 0; })
    .map(function (k) { return [k, obj[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
}
function analysisFacts_(id, p, c) {
  var teams = p.teams || 0, target = s_target_(c) || 0, f = {
    project: NAMES[id] || id, kind: c.kind || 'robotics', teams: teams, target: target || null,
    targetRange: c.targetRange || null, lastYear: c.lastYear || null,
    pctOfTarget: target ? pct_(teams, target) : null, teamsStillNeeded: target ? Math.max(0, target - teams) : null,
    pctOfLastYear: c.lastYear ? pct_(teams, c.lastYear) : null, lastYearPctOfTarget: c.lastYear && target ? pct_(c.lastYear, target) : null,
    newThisWeek: p.weekNew || 0, newWeekBefore: p.prevWeekNew || 0, weekChange: (p.weekNew || 0) - (p.prevWeekNew || 0)
  };
  // Last season read from its own tab (before filtering): compare on the same day since the first registration,
  // never this season's first days with last season's final count.
  var ly = p.lastYearLive;
  if (ly && ly.cum && ly.cum.all.length) {
    var keys = Object.keys(p.byDay || {}).filter(function (k) { return /^\d{4}-\d{2}-\d{2}$/.test(k); }).sort();
    if (keys.length) {
      var p0 = keys[0].split('-'), start = new Date(+p0[0], +p0[1] - 1, +p0[2]), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var day = Math.max(1, Math.round((today - start) / 864e5) + 1), at = ly.cum.all[Math.min(day, ly.cum.all.length) - 1];
      f.lastYear = ly.total; f.dayOfSeason = day; f.lastYearSameDay = at;
      if (day < 14) { delete f.newWeekBefore; delete f.weekChange; }   // the week before was not a full open week: no week-on-week comparison
      f.pctOfLastYear = null; f.lastYearPctOfTarget = target ? pct_(ly.total, target) : null;
    }
  }
  delete f.lastYear; delete f.pctOfLastYear; delete f.lastYearPctOfTarget;   // never compare with last season's final count
  if (c.kind !== 'ideas') { f.registeredNotPaid = p.pending || 0; f.registeredAll = teams + (p.pending || 0); f.paidSharePct = pct_(teams, teams + (p.pending || 0)); }
  var tracks = topOf_(p.byTrack, /^(not set|unknown|)$/i);
  if (tracks.length) f.tracks = tracks.map(function (t) { return { name: t[0], teams: t[1], sharePct: pct_(t[1], teams) }; });
  if (c.targetRange && p.byLevel) f.levels = Object.keys(c.targetRange).map(function (k) {
    var n = p.byLevel[k] || 0; return { level: k, teams: n, targetLow: c.targetRange[k][0], targetHigh: c.targetRange[k][1], pctOfLow: pct_(n, c.targetRange[k][0]), stillNeeded: Math.max(0, c.targetRange[k][0] - n) };
  });
  var govs = topOf_(p.byGovernorate, /needs review/i);
  if (govs.length) {
    f.governoratesWithTeams = govs.length; f.governoratesWithNoTeam = Math.max(0, EG_GOVS_ - govs.length); f.egyptGovernorates = EG_GOVS_;
    f.topGovernorates = govs.slice(0, 3).map(function (g) { return { name: g[0], teams: g[1], sharePct: pct_(g[1], teams) }; });
    f.top3GovernoratesSharePct = pct_(govs.slice(0, 3).reduce(function (s, g) { return s + g[1]; }, 0), teams);
    if (p.byGovernorate['Needs review']) f.governorateNeedsReview = p.byGovernorate['Needs review'];
  }
  var countries = topOf_(p.byCountry, /^not set$/i);
  if (countries.length > 1) f.countries = countries.slice(0, 4).map(function (x) { return { name: x[0], teams: x[1], sharePct: pct_(x[1], teams) }; });
  if (p.people) { f.members = p.people; f.membersPerTeam = teams ? Math.round(p.people / teams * 10) / 10 : null; }
  if (p.girlsPct != null && (p.girls || p.boys)) { f.girls = p.girls; f.boys = p.boys; f.girlsPct = p.girlsPct; }
  if (p.funnel && p.funnel[1]) { f.approved = p.funnel[1].n; f.approvalRatePct = pct_(p.funnel[1].n, teams); f.notApprovedYet = teams - p.funnel[1].n; }
  var kits = topOf_(p.kits, /unknown|no kit|^none$/i);
  if (kits.length) f.kits = kits.map(function (k) { return { kit: k[0], teams: k[1] }; });
  if (p.income) { f.income = Math.round(p.income); f.currency = p.currency || null; }
  if (p.questions && p.questions.waiting > 0) f.websiteMessagesWaiting = p.questions.waiting;
  if (p.autoFiltration && p.autoFiltration.counts) f.filtration = p.autoFiltration.counts;
  return f;
}
// Every number the data has (or that follows from it as written in facts). Years and list positions are not data.
function allowedNums_(facts) {
  var set = {};
  JSON.stringify(facts).replace(/-?\d+(?:\.\d+)?/g, function (n) { set[String(Math.abs(+n))] = 1; return n; });
  return set;
}
function lineNums_(line) {
  return (String(line).replace(/(\d),(\d{3})/g, '$1$2').match(/\d+(?:\.\d+)?/g) || []).map(function (n) { return String(+n); });
}
function groundLine_(line, ok) {
  var t = String(line || '').replace(/\s+/g, ' ').trim();
  if (!t || AI_FILLER_.test(t) || AI_HARSH_.test(t) || /\b[a-z]+[A-Z][A-Za-z]*\b/.test(t)) return null;   // filler, or a raw field name from the data (dayOfSeason, sharePct) → not for a manager
  var nums = lineNums_(t);
  if (!nums.filter(function (x) { return x !== '0'; }).length) return null;     // no real number from the data (a bare 0 says nothing) → not a fact
  for (var i = 0; i < nums.length; i++) if (!ok[nums[i]]) return null;         // a number the data does not have
  return t;
}
// two lines that share 2 or more of the same numbers tell the same fact: keep only the first
function sameFact_(sig, sigs) { var b = sig.split(','); return sigs.some(function (s) { var hit = 0; s.split(',').forEach(function (x) { if (x && b.indexOf(x) >= 0) hit++; }); return hit >= 2; }); }
function groundAnalysis_(a, facts, base) {
  var ok = allowedNums_(facts), out = { dropped: 0 };
  ['strengths', 'legacy', 'weaknesses', 'fix', 'grow'].forEach(function (k) {
    var got = [], sigs = [];
    (Array.isArray(a[k]) ? a[k] : []).forEach(function (l) {
      var g = groundLine_(typeof l === 'string' ? l : (l && l.text), ok);
      var sig = g && lineNums_(g).filter(function (x) { return x !== '0'; }).sort().join(',');
      if (g && sigs.indexOf(sig) < 0) { got.push(g); sigs.push(sig); } else out.dropped++;   // same numbers as a line above → the same point said twice
    });
    (base[k] || []).forEach(function (l) { var sig = lineNums_(l).filter(function (x) { return x !== '0'; }).sort().join(','); if (got.length < 2 && sigs.indexOf(sig) < 0 && !sameFact_(sig, sigs)) { got.push(l); sigs.push(sig); } }); // a thin section is topped up from the data engine
    out[k] = got.slice(0, 4);
  });
  out.headline = groundLine_(a.headline, ok) || base.headline;
  return out;
}
// The data engine: the same rules, written from the numbers directly. Used when the AI is busy and to fill a section.
function pmpFallbackAnalysis_(f) {
  var n = function (x) { return Number(x || 0).toLocaleString('en-US'); };
  var S = [], L = [], W = [], F = [], G = [], robo = f.kind !== 'ideas';
  var top = (f.tracks || [])[0], low = (f.levels || []).slice().sort(function (a, b) { return a.pctOfLow - b.pctOfLow; })[0];
  if (f.target && f.teams) S.push(n(f.teams) + ' teams so far, ' + f.pctOfTarget + '% of the ' + n(f.target) + ' target.');
  if (f.newThisWeek && f.newWeekBefore != null) S.push(n(f.newThisWeek) + ' new teams in the last 7 days, against ' + n(f.newWeekBefore) + ' in the 7 days before.');
  if (top && f.tracks.length > 1) S.push('"' + top.name + '" leads with ' + n(top.teams) + ' teams (' + top.sharePct + '% of all teams).');
  (f.levels || []).forEach(function (l) { if (l.teams >= l.targetLow) S.push(l.level + ' has ' + n(l.teams) + ' teams and passed its minimum target of ' + n(l.targetLow) + '.'); });
  if (f.girlsPct != null) S.push('Girls are ' + f.girlsPct + '% of members (' + n(f.girls) + ' of ' + n(f.girls + f.boys) + ').');
  if (f.approved != null && f.approved > 0) S.push(n(f.approved) + ' of ' + n(f.teams) + ' teams are approved (' + f.approvalRatePct + '%).');
  if (f.lastYearSameDay != null) L.push('In the first ' + n(f.dayOfSeason) + ' days of registration: ' + n(f.teams) + ' teams this season, against ' + n(f.lastYearSameDay) + ' teams in the first ' + n(f.dayOfSeason) + ' days of last season.');
  else if (f.lastYear) L.push('Last year closed at ' + n(f.lastYear) + ' teams; this season is at ' + n(f.teams) + ' (' + f.pctOfLastYear + '% of last year so far).');
  if (f.members) L.push(n(f.members) + ' student members registered so far, ' + f.membersPerTeam + ' per team on average.');
  if (f.governoratesWithTeams) L.push('Teams come from ' + f.governoratesWithTeams + ' of Egypt\'s ' + f.egyptGovernorates + ' governorates.');
  if (robo && f.registeredNotPaid) W.push(n(f.registeredNotPaid) + ' registered ' + (f.registeredNotPaid === 1 ? 'team has' : 'teams have') + ' not paid yet' + (f.teams ? '; ' + f.paidSharePct + '% of ' + n(f.registeredAll) + ' registrations are paid.' : ', so the paid count is still 0.'));
  if (f.target && f.pctOfTarget < 50) W.push(n(f.teamsStillNeeded) + ' more teams are needed to reach the ' + n(f.target) + ' target.');
  if (low && low.teams < low.targetLow) W.push(low.level + ' has the most room to grow: ' + n(low.teams) + ' teams so far, toward a minimum target of ' + n(low.targetLow) + '.');
  if (f.weekChange < 0) W.push(n(f.newThisWeek) + ' new teams in the last 7 days, after ' + n(f.newWeekBefore) + ' in the 7 days before: a good week for reminders.');
  if (f.top3GovernoratesSharePct >= 60 && f.teams >= 10) W.push(f.top3GovernoratesSharePct + '% of teams come from 3 governorates, led by ' + f.topGovernorates[0].name + ' (' + n(f.topGovernorates[0].teams) + ').');
  if (f.notApprovedYet > 0 && f.approved != null) W.push(n(f.notApprovedYet) + ' of ' + n(f.teams) + ' teams are not approved yet.');
  if (f.websiteMessagesWaiting) W.push(n(f.websiteMessagesWaiting) + ' website ' + (f.websiteMessagesWaiting === 1 ? 'message is' : 'messages are') + ' waiting for a reply.');
  if (robo && f.registeredNotPaid) F.push('Call the ' + n(f.registeredNotPaid) + ' unpaid ' + (f.registeredNotPaid === 1 ? 'team' : 'teams') + ' this week; if all pay, paid teams go from ' + n(f.teams) + ' to ' + n(f.registeredAll) + '.');
  if (low && low.teams < low.targetLow) F.push('Put this week\'s outreach on ' + low.level + ': it needs ' + n(low.stillNeeded) + ' more teams to reach ' + n(low.targetLow) + '.');
  if (f.notApprovedYet > 0 && f.approved != null) F.push('Finish filtration for the ' + n(f.notApprovedYet) + ' teams not approved yet.');
  if (f.websiteMessagesWaiting) F.push('Answer the ' + n(f.websiteMessagesWaiting) + ' waiting website ' + (f.websiteMessagesWaiting === 1 ? 'message' : 'messages') + '.');
  if (f.governorateNeedsReview) F.push('Fix the governorate of ' + n(f.governorateNeedsReview) + ' teams marked "Needs review".');
  if (f.governoratesWithNoTeam) G.push('Run school and university visits in the ' + f.governoratesWithNoTeam + ' governorates with no team yet.');
  if (top && f.tracks.length > 1) { var last = f.tracks[f.tracks.length - 1]; G.push('Grow "' + last.name + '": ' + n(last.teams) + ' teams (' + last.sharePct + '%) against ' + n(top.teams) + ' in "' + top.name + '".'); }
  if (f.lastYear && f.target && f.teams < f.lastYear) G.push('Contact last year\'s ' + n(f.lastYear) + ' teams first: ' + (f.lastYear >= f.target ? 'they alone are more than the ' + n(f.target) + ' target.' : 'if they all return, that is ' + f.lastYearPctOfTarget + '% of the ' + n(f.target) + ' target.'));
  if (f.target && f.teamsStillNeeded && f.teams) G.push('Use the ' + n(f.teams) + ' current teams\' schools and supervisors to bring the ' + n(f.teamsStillNeeded) + ' teams still needed.');
  return {
    headline: f.project + ': ' + n(f.teams) + ' teams' + (f.target ? ', ' + f.pctOfTarget + '% of the ' + n(f.target) + ' target' : '') + (f.lastYear ? ' (last year ' + n(f.lastYear) + ')' : ''),
    strengths: S.slice(0, 4), legacy: L.slice(0, 3), weaknesses: W.slice(0, 4), fix: F.slice(0, 4), grow: G.slice(0, 3),
    fallback: true, at: new Date().toISOString()
  };
}
function emptyAnalysis_(id, c, why) {
  var n = function (x) { return Number(x || 0).toLocaleString('en-US'); }, t = s_target_(c);
  return { headline: (NAMES[id] || id) + ': ' + why, strengths: [], legacy: c.lastYear ? ['Last year closed at ' + n(c.lastYear) + ' teams' + (t ? '; the target this season is ' + n(t) + '.' : '.')] : [],
    weaknesses: [], fix: [why === 'registration sheet not connected yet' ? 'Add the registration sheet link in Settings; the analysis starts from its numbers.' : 'The analysis starts when the first team registers.'], grow: [],
    fallback: true, empty: true, at: new Date().toISOString(), teams: 0 };
}

function analysis_(id, fresh, mgmt) {
  // The saved analysis belongs to the numbers it was made from: when the numbers change, a new one is made.
  var cache = CacheService.getScriptCache(), c = config_(id), p = null;
  try { p = project_(id); } catch (e) {}
  if (!p) return emptyAnalysis_(id, c, c.sheet ? 'no data could be read from the registration sheet' : 'registration sheet not connected yet');
  if (!p.teams && !p.pending) return emptyAnalysis_(id, c, 'no teams registered yet');
  var key = 'ai12:' + id + ':' + [p.teams, p.pending, p.weekNew, p.funnel && p.funnel[1] ? p.funnel[1].n : '', p.people].join('-') + (mgmt ? ':m' : ''); // management copy: no money in it
  if (!fresh) { var hit = cache.get(key); if (hit) return JSON.parse(hit); }
  var facts = analysisFacts_(id, p, c);
  if (mgmt) { delete facts.income; delete facts.currency; } // money is hidden from management everywhere else too
  var base = pmpFallbackAnalysis_(facts);
  // Under 10 registrations there is nothing to analyse beyond the plain numbers: the data engine says it exactly.
  if ((p.teams || 0) + (p.pending || 0) < 10) { base.teams = p.teams; cache.put(key, JSON.stringify(base), 43200); return base; }
  delete facts.lastYearPctOfTarget;
  var prompt = 'You are a senior data analyst (PMP) writing for a manager who is a data analyst himself. Project data for "' + facts.project + '" (a GIE student competition, Egypt):\n'
    + JSON.stringify(facts) + '\n(lastYearSameDay is the TOTAL number of teams last season registered in its first dayOfSeason days. Compare this season\'s teams only with lastYearSameDay, always written as a total over the first days of registration, like \'56 teams in the first 7 days of registration vs 7 teams in last year\'s first 7 days\' — never \'on the same day\', never with the final count, never as a share of a target. Never mention filtering.)\n\nRULES — a line that breaks one is deleted automatically:\n'
    + '1. Every line must contain at least one number copied exactly from the data above, and no number that is not in the data. Do not compute new numbers; the shares, gaps and changes you may need are already in the data.\n'
    + '2. Say only what the data shows. No claims about things it does not contain (social media, marketing, sponsors\' interest, quality of ideas, satisfaction, support, history before last year).\n'
    + '3. No praise words or filler (excellent, strong, robust, impressive, leverage, ecosystem, responsiveness, momentum, baseline). State the fact and what it means.\n'
    + '4. weaknesses: the biggest gaps, each with its size. fix and grow: one concrete action each — who or where to act on, and the number it moves (e.g. "Call the 2 unpaid teams…").\n'
    + '5. Whole-number percentages only. ' + (facts.kind === 'ideas' ? 'This competition takes no payment: never mention payment. ' : '') + 'Teams not approved yet did not pass filtration yet; never call them pending payment. An empty breakdown is not a weakness.\n'
    + '6. Short lines (max 25 words), plain English. Never write the data field names (like dayOfSeason or sharePct): say the first 7 days of registration, the first 7 days of last year, or a share of teams in %.\n'
    + '7. Tone: calm and positive, for senior management. Never write behind, late, lagging, falling, fell, dropped, weak, poor, only, fail or risk. Write a gap as room to grow, with the action that grows it. Early in the season never judge progress against the full-season target: compare with lastYearSameDay.\n'
    + 'Return JSON: {"headline": "one line with the key numbers", "strengths": [2-4], "legacy": [1-3: what this season adds to last year, with numbers], "weaknesses": [2-4], "fix": [2-4], "grow": [2-3]}';
  var a;
  try {
    var raw = gemini_(prompt, true, true);
    a = groundAnalysis_(raw, facts, base);
    a.at = new Date().toISOString(); a.teams = p.teams;
    cache.put(key, JSON.stringify(a), 43200);
  } catch (e) {
    a = base; a.teams = p.teams;
    cache.put(key, JSON.stringify(a), 300);
  }
  return a;
}
// Run from the editor: makes the analysis of every project again and logs it (nothing is written anywhere).
function testAnalysisAll() {
  ['iot-eg', 'seaperch-na', 'minesweepers', 'fanni', 'deeptech'].forEach(function (id) {
    var a = analysis_(id, true);
    console.log('=== ' + id + (a.fallback ? ' (data engine)' : ' (AI, ' + (a.dropped || 0) + ' lines dropped)') + '\n' + JSON.stringify({ headline: a.headline, strengths: a.strengths, legacy: a.legacy, weaknesses: a.weaknesses, fix: a.fix, grow: a.grow }, null, 1));
  });
}
