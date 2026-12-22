// Startup competitions (Arab FinTech Challenge). Its own file, loaded after Code.gs, Orgs.gs and IdFix.gs.
// These teams are chosen by the stage of the startup and shown by country: no national IDs and no governorates.
//   test rows out, registered twice = the last one kept (the same fixed rules as every project)
//   Prototype / MVP / Seed / Growth → After filtration · Idea → "Idea Stage", not counted (Ahmed, Dec 22) · empty stage → "Stage not clear"
//   not clearly about finance, or no website and no files → stays in, marked in "MARSAD check"
// Teams that a partner brings (they never fill the form) are typed in the "Partner teams" tab of the filtration sheet,
// under the form's own column names. They count as registered teams and go to After filtration by themselves.
// Never touches verify_() or CLIENT_ID.
var PARTNER_TAB = 'Partner teams';
PRESETS['fintech'] = { kind: 'ideas', stages: ['Registered', 'Approved'], approvedStage: 'Approved', dedupe: true, dedupeKeep: 'last', filterMode: 'startup', ideaLabel: 'FinTech',
  sheet: 'https://docs.google.com/spreadsheets/d/1hgkds9z2rUltwfOV7rgfIMyUytPyq-ULXb266MnJ9Ug', teamsTab: "Startups' Application Responses",
  team: 'Startup Name', date: 'Submission Date', country: 'Country', city: 'City', track: 'Stage of Development', idea: 'What is your solution?',
  supervisor: 'Member 1: Full name in English', email: ['Member 1: Email Address'], phone: 'Member 1: Mobile Phone',
  matchKeys: [{ label: 'Startup name', reg: 'Startup Name', fil: 'Startup Name', kind: 'name' }],
  extraTab: PARTNER_TAB, tabNames: { schoolReview: 'Stage not clear', nonStem: 'Idea Stage' } };
NAMES['fintech'] = 'Arab FinTech Challenge';

var FINANCE_RE = /fin\s?tech|financ|bank|pay(ment|ments|ing|out|roll|or)?\b|pays?\b|wallet|money|cash|credit|debit|loan|lend|borrow|debt|invest|stock|etf|equity|fund|capital|insur|takaful|zakat|sharia|halal|islamic|tax|invoic|account(ing|ant)|cfo\b|treasury|liquidity|wage|salary|remittance|transfer|transaction|fraud|aml\b|kyc|regtech|compliance|escrow|contract|crypto|blockchain|token|currency|trading|budget|saving|tip(s|ping)?\b|donat|crowdfund|purchase|checkout|commerce|مال|بنك|دفع|تمويل|استثمار|تأمين|زكاة|محفظة|قرض/i;
function startupStage_(v) {
  var m = String(v || '').match(/\b(idea|prototype|mvp|seed|growth)\b/i);
  if (!m) return '';
  var s = m[1].toLowerCase();
  return s === 'mvp' ? 'MVP' : s.charAt(0).toUpperCase() + s.slice(1);
}
function startupText_(r) {
  return Object.keys(r).filter(function (k) { return /pitch|solution|problem|need are you|target market|revenue|competitive/i.test(k); }).map(function (k) { return String(r[k] || ''); }).join(' ');
}
// Has anything to show: a website, or a link to files or a video.
function startupProof_(r) {
  return Object.keys(r).some(function (k) { return (/^website$/i.test(k) || /link\(?s?\)?.*(document|video)/i.test(k)) && /[a-z0-9-]+\.[a-z]{2,}/i.test(String(r[k] || '')); });
}

// The partner's teams. Marked with a hidden flag, so it never becomes a column.
function extraTeams_(c) {
  if (!c.extraTab || !c.filSheet) return [];
  var rows = [];
  try { rows = readTab_(c.filSheet, c.extraTab); } catch (e) { return []; }
  return rows.filter(function (r) { return String(r[c.team] || '').trim(); }).map(function (r) { Object.defineProperty(r, '_partner', { value: true, enumerable: false }); return r; });
}

var classifyMainStartup_ = classifyRow_;
classifyRow_ = function (r, c, aiVerdict) {
  if (c.filterMode !== 'startup') return classifyMainStartup_(r, c, aiVerdict);
  if (r._partner) return { ok: true, yellow: false, ideaFlag: false, reasons: [], notes: [], bucket: 'ready' };
  var stage = startupStage_(r[c.track]), reasons = [], notes = [], bucket = 'ready';
  if (stage === 'Idea') { bucket = 'non_stem'; reasons.push('Idea stage: no product yet'); }
  else if (!stage) { bucket = 'school_review'; reasons.push('The stage is empty or not clear (' + (String(r[c.track] || '').trim() || 'empty') + ')'); }
  if (!FINANCE_RE.test(startupText_(r))) notes.push('Check: is it about FinTech?');
  if (!startupProof_(r)) notes.push('Check: no website and no files to show the product');
  if (reasons.length && notes.length) reasons = reasons.concat(notes);
  return { ok: !reasons.length, yellow: !!notes.length || !!reasons.length, ideaFlag: !!notes.length, reasons: reasons, notes: notes, bucket: bucket };
};

// "MVP-Stage" in the form → "MVP" on screen.
var cleanTrackMainStartup_ = cleanTrack_;
cleanTrack_ = function (s) { return /^\s*(idea|prototype|mvp|seed|growth)[\s-]*stage\s*$/i.test(String(s || '')) ? startupStage_(s) : cleanTrackMainStartup_(s); };

// Startups come from many countries: the "three names" and national ID checks do not apply. Emails are still checked.
var dataIssuesMainStartup_ = dataIssues_;
dataIssues_ = function (rows, c) {
  var l = dataIssuesMainStartup_(rows, c);
  if (c.filterMode !== 'startup') return l;
  return l.filter(function (x) { return x.kinds.indexOf('email') >= 0; }).map(function (x) {
    x.problems = x.problems.filter(function (_, i) { return x.kinds[i] === 'email'; }); x.kinds = x.kinds.filter(function (k) { return k === 'email'; }); return x;
  });
};

var filterRulesMainStartup_ = filterRulesOf_;
filterRulesOf_ = function (c, isDual) {
  if (c.filterMode !== 'startup') return filterRulesMainStartup_(c, isDual);
  var r = filterRulesMainStartup_(c, isDual);
  return [r[0], ['A startup that registered twice is counted once: the last registration is kept.', 'الشركة التي سجلت أكثر من مرة تُحسب مرة واحدة: نأخذ آخر تسجيل.'],
    ['Prototype, MVP, Seed and Growth go to After filtration.', 'مراحل Prototype و MVP و Seed و Growth تذهب إلى After filtration.'],
    ['A startup with no clear stage goes to "Stage not clear". If it qualifies, move its row to After filtration.', 'الشركة التي لم تحدد مرحلتها تذهب إلى "Stage not clear". إذا كانت مؤهلة، انقل صفها إلى After filtration.'],
    ['Idea goes to "Idea Stage" and is not counted.', 'مرحلة Idea تذهب إلى "Idea Stage" ولا تُحسب.'],
    ['A startup that may not be about FinTech, or has no website and no files, stays in After filtration, marked in "MARSAD check" so you can review it.', 'الشركة التي قد لا تكون عن FinTech، أو ليس لديها موقع أو ملفات، تبقى في After filtration مع علامة في عمود "MARSAD check" للمراجعة.'],
    ['Startups brought by a partner are written in "Partner teams". They count as registered and are added to After filtration by themselves.', 'الشركات التي يرشحها شريك تُكتب في "Partner teams". تُحسب ضمن المسجلين وتُضاف إلى After filtration تلقائيًا.'],
    r[r.length - 1]];
};

// A new filtration sheet gets an empty "Partner teams" tab with the form's columns.
var createFiltrationMainStartup_ = createFiltrationSheet_;
createFiltrationSheet_ = function (user, id, req) {
  var c = config_(id), out = createFiltrationMainStartup_(user, id, req);
  if (c.extraTab && out && out.ok && out.url && !out.exists && !out.updated) {
    try {
      var ss = openSheet_(out.url);
      if (!ss.getSheetByName(c.extraTab)) {
        var raw = readTab_(c.sheet, c.teamsTab), heads = orderFilHeaders_(cleanFilHeaders_(Object.keys(raw[0] || {})), c);
        var sh = ss.insertSheet(c.extraTab, ss.getSheets().length);
        sh.getRange(1, 1, 1, heads.length).setValues([heads]).setFontWeight('bold').setBackground('#1E1B4B').setFontColor('#FFFFFF');
        sh.setFrozenRows(1); sh.setTabColor('#0EA5E9');
      }
    } catch (e) {}
  }
  return out;
};

// Management sees the countries too: here they are the main chart.
var forUserMainStartup_ = forUser_;
forUser_ = function (p, user) {
  var safe = forUserMainStartup_(p, user);
  if (user && user.viewer && safe && safe.lists && p.byStartupStage) {
    var by = {}; p.lists.teams.forEach(function (t) { by[t.key] = t.country; });
    safe.byCountry = p.byCountry; safe.lists.teams.forEach(function (t) { t.country = by[t.key] || ''; });
  }
  return safe;
};
var projectMainStartup_ = project_;
project_ = function (id, rebuild) {
  var out = projectMainStartup_(id, rebuild);
  if (out && (PRESETS[id] || {}).filterMode === 'startup') {
    out.byStartupStage = true;
    var short = { 'United Arab Emirates': 'UAE', 'Kingdom of Saudi Arabia': 'Saudi Arabia' }, by = {};   // the full name does not fit on the charts
    out.lists.teams.forEach(function (t) { t.country = short[t.country] || t.country; if (t.track === 'Not set') t.track = 'Stage not given'; });
    if (out.byTrack && out.byTrack['Not set']) { out.byTrack['Stage not given'] = out.byTrack['Not set']; delete out.byTrack['Not set']; }
    Object.keys(out.byCountry || {}).forEach(function (k) { var n = short[k] || k; by[n] = (by[n] || 0) + out.byCountry[k]; });
    out.byCountry = by;
  }
  return out;
};

// AI Analysis tab: written from the numbers only. The general one speaks of students, governorates and teams still to approve.
function startupAnalysis_(p) {
  var top = function (m) { return Object.keys(m || {}).filter(function (k) { return k && k !== 'Stage not given'; }).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); };
  var pc = function (a, b) { return b ? Math.round(a / b * 100) : 0; }, one = function (n) { return n + (n === 1 ? ' startup' : ' startups'); };
  var N = p.teams, cs = top(p.byCountry), st = top(p.byTrack), ok = p.funnel && p.funnel[1] ? p.funnel[1].n : 0, S = [], L = [], W = [], G = [];
  var passed = {}, pst = {}; p.lists.teams.forEach(function (t) { if (t.paid && t.stage && t.stage !== 'Registered') { passed[t.country] = (passed[t.country] || 0) + 1; pst[t.track] = (pst[t.track] || 0) + 1; } });
  var pcs = top(passed), ready = (p.byTrack.MVP || 0) + (p.byTrack.Seed || 0) + (p.byTrack.Growth || 0);
  if (cs.length) S.push('Startups came from ' + cs.length + ' countries.');
  if (ready) S.push(one(ready) + ' (' + pc(ready, N) + '%) are at MVP stage or later.');
  if (ok) S.push(ok + ' of ' + N + ' startups passed filtration (' + pc(ok, N) + '%), from ' + pcs.length + ' countries.');
  if (cs[1]) L.push(cs[0][0] + ' (' + cs[0][1] + ') and ' + cs[1][0] + ' (' + cs[1][1] + ') brought ' + pc(cs[0][1] + cs[1][1], N) + '% of the startups.');
  if (st[0]) L.push('The biggest group is ' + st[0][0] + ' with ' + one(st[0][1]) + ' (' + pc(st[0][1], N) + '%).');
  if (p.people) L.push(p.people + ' team members took part.');
  var few = cs.filter(function (x) { return x[1] <= 2; }); if (few.length) W.push(few.length + ' countries have only 1 or 2 startups: ' + few.map(function (x) { return x[0]; }).join(', ') + '.');
  if (p.girlsPct != null && Math.abs(p.girlsPct - 50) > 5) W.push((p.girlsPct < 50 ? 'Women are ' + p.girlsPct : 'Men are ' + (100 - p.girlsPct)) + '% of the team members.');
  if (few.length) G.push('Next season, look for partners in ' + few.slice(0, 4).map(function (x) { return x[0]; }).join(', ') + ' to bring more than 2 startups from each.');
  if (pcs[0]) G.push('Invite the ' + one(ok) + ' that passed to recommend other startups from their countries.');
  return { headline: N + ' startups from ' + cs.length + ' countries' + (ok ? ', ' + ok + ' passed filtration' : ''), strengths: S, legacy: L, weaknesses: W, fix: [], grow: G, fixed: true, at: new Date().toISOString(), teams: N };
}
var analysisMainStartup_ = analysis_;
analysis_ = function (id, fresh) {
  if ((PRESETS[id] || {}).filterMode !== 'startup') return analysisMainStartup_(id, fresh);
  var p = null; try { p = project_(id); } catch (e) {}
  return p && p.teams ? startupAnalysis_(p) : analysisMainStartup_(id, fresh);
};
