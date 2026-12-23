// Arab FinTech: reading, filtration by stage, partner teams, countries.  node tests/startup.test.mjs
import { P, make, tab, names, addPartners, keepPassed, reg, g, run, wipe } from './startup.setup.mjs';
import { ROWS } from './startup-data.mjs';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
let p = P();
ok(p.teams === 22 && p.hiddenTests === 1 && p.duplicates === 1, `24 rows → 22 startups (1 test, 1 repeat): ${p.teams}`);
ok(p.lists.teams.find(t => t.team === 'HOTEL').key === String(100 + 11), 'registered twice: the last registration is kept');
ok(p.byTrack.MVP === 8 && p.byTrack.Seed === 6 && p.byTrack.Prototype === 4 && p.byTrack.Growth === 3 && p.byTrack.Idea === 1, 'stages: ' + JSON.stringify(p.byTrack));
ok(p.byCountry.Jordan === 5 && p.byCountry.Tunisia === 5 && Object.keys(p.byCountry).length === 8, 'countries: ' + JSON.stringify(p.byCountry));
ok(p.byDay['2026-09-08'] === 3 && !p.byDay[''], 'the day comes from Submission Date');
ok(Object.keys(p.byGovernorate).length === 0 && !p.dataIssues.id && !p.dataIssues.name, 'no governorates, no national ID or three-names checks');
const made = make();
ok(made.ok && names('After filtration').length === 21 && names('Idea Stage').join() === 'Kilo Eye' && names('Duplicates').join() === 'HOTEL' && !tab('Stage not clear'), 'the rules: 21 pass with Prototype counted, Idea out');
const h = tab('After filtration').rows[0], ck = h.indexOf('MARSAD check'), marked = tab('After filtration').rows.slice(1).filter(r => r[ck]).map(r => r[0]);
ok(marked.includes('India Farm') && marked.includes('Quebec Hire') && !marked.includes('Charlie Gate (CG)') && !marked.includes('TANGO'), 'marked, not removed: ' + marked.join(', '));
ok(names('Partner teams').length === 0 && tab('Partner teams').rows[0].includes('Country'), 'an empty Partner teams tab with the form columns');
addPartners(); const up = make({ update: true });
ok(up.ok && names('After filtration').length === 24 && names('After filtration').includes('Xray'), 'partner teams join After filtration by themselves');
p = P(); ok(p.teams === 25 && p.byCountry.Egypt === 4 && p.byTrack.MVP === 11 && !Object.keys(p.byTrack).some(k => /not set|not given/i.test(k)), 'partner teams count as registered: 25, every one with a stage');
const beforeCut = tab('After filtration').rows.map(r => [...r]); keepPassed(); p = P();
ok(p.funnel[1].n === 9 && p.matching.sure === 9 && !p.matching.review && !p.matching.notFound, '9 passed, all linked');
make({ update: true, auto: true }); p = P();
ok(p.funnel[1].n === 9 && names('After filtration').length === 9, 'the automatic update brings nothing back');
ok(!JSON.stringify(p).includes('_partner'), 'the partner mark never reaches the app');
// A startup deleted by a person and pasted back later counts again, and gets the emails of the teams that passed (Ahmed, Dec 23).
{ const A = tab('After filtration'), kept = A.rows.map(r => [...r]), nm = kept[0].indexOf('Startup Name') >= 0 ? kept[0].indexOf('Startup Name') : kept[0].findIndex(h => /startup name|team name/i.test(h)), lost = beforeCut.slice(1).find(r => !kept.some(k => k[nm] === r[nm]));
  A.rows.push([...lost]); wipe(); p = P(); ok(p.funnel[1].n === 10 && p.matching.sure === 10, 'pasted back: 10 passed'); make({ update: true, auto: true }); p = P(); ok(p.funnel[1].n === 10, 'and it stays after the automatic update');
  ok(run("readTab_(config_('fintech').filSheet, 'After filtration')").length === 10, 'the emails read the same tab'); A.rows.length = 0; kept.forEach(r => A.rows.push(r)); wipe(); p = P(); }
reg.s[0].rows.push(ROWS[0].map((v, i) => i === 4 ? 'New Bank App' : i === 17 ? 'new@example.com' : i === 1 ? '999' : i === 12 ? '' : v)); make({ update: true });
ok(names('Stage not clear')?.join() === 'New Bank App', 'an empty stage goes to a person'); reg.s[0].rows.pop();
const post = b => { wipe(); return JSON.parse(g.doPost({ postData: { contents: JSON.stringify({ idToken: 'x', id: 'fintech', ...b }) } })); };
ok(/not open/.test(post({ action: 'project', viewAs: 'management' }).error), 'closed for management until it is ticked in Open now');
run("openIds_ = function () { return ['iot-eg', 'fintech']; }");
const mv = post({ action: 'project', viewAs: 'management' }).project;
ok(mv.byCountry.Jordan === 5 && mv.lists.teams[0].country && !mv.lists.teams[0].email && !mv.lists.teams[0].phone, 'management sees countries, never emails or mobiles');
ok(run("classifyRow_({ Track: 'x' }, { filterMode: 'uae' }, true).ok") && run("cleanTrack_('High Class')") === 'High', 'other projects keep their own rules');
const an = run("analysis_('fintech', true)");
ok(an.fixed && /UAE/.test(Object.keys(P().byCountry).join()) && ![...an.strengths, ...an.legacy, ...an.weaknesses, ...an.grow].some(l => /student|governorate|undefined|NaN/i.test(l)), 'analysis: ' + [an.headline, ...an.strengths, ...an.legacy, ...an.weaknesses, ...an.grow].join(' | '));
