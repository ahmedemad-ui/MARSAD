// Settlement rules.  node tests/settlement.test.mjs
import { foundOf, resultOf, countsOf, openTeams, filesFor } from '../src/lib/settlement.js';
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const T = (level, files, decision) => ({ level, files, decision });
const good = { ids: 'ok', contract: 'ok', letter: 'ok' };
ok(filesFor('STEM').length === 2 && resultOf(T('STEM', { ids: 'ok', contract: 'ok' })) === 'correct', 'a school team needs no university letter');
ok(resultOf(T('GP', { ids: 'ok', contract: 'ok' })) === 'missing', 'a university team without the letter is not complete');
ok(resultOf(T('GP', {})) === 'missing' && resultOf({ level: 'GP' }) === 'missing', 'nothing uploaded');
ok(foundOf(T('GP', { ...good, ids: 'wrong', contract: 'review' })) === 'wrong', 'a clear mistake comes before a doubt');
ok(foundOf(T('GP', { ...good, contract: 'review' })) === 'review', 'one doubt sends the team to Need review');
ok(foundOf(T('GP', { ...good, ids: 'wrong', letter: 'waiting' })) === 'waiting', 'no result until every file was read');
ok(resultOf(T('GP', { ...good, contract: 'review' }, { v: 'correct' })) === 'correct' && resultOf(T('GP', good, { v: 'wrong' })) === 'wrong', "a person's decision wins");
ok(resultOf(T('GP', { ids: 'ok' }, { v: 'correct' })) === 'missing', 'a decision cannot pass a team whose files are missing');
const all = [T('GP', good), T('GP', { ...good, ids: 'wrong' }), T('GP', { ...good, ids: 'review' }), T('GP', { ...good, ids: 'waiting' }), T('STEM', { ids: 'ok', contract: 'ok' }), T('STEM', {})], c = countsOf(all);
ok(c.total === 6 && c.checked === 4 && c.uploaded === 5 && c.correct + c.wrong + c.review + c.waiting + c.missing === c.total, 'the groups add up to all teams');
ok(countsOf(all, 'GP').total === 4 && countsOf(all, 'STEM').correct === 1 && countsOf(null).total === 0, 'counts per track');
ok(openTeams(all).length === 4, 'only Correct teams go to the final sheet');
