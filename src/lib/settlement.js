// Settlement (التسوية): the rules, without any screen. Covered by tests/settlement.test.mjs.
// One record per approved team: { code, team, level, email, files: { ids, contract, letter }, reasons: [], decision, checkedOn }
// A file is 'ok' | 'wrong' | 'review' | 'missing' | 'waiting' (uploaded, not read yet).
export const FILES = { ids: 'ID cards', contract: 'Contract', letter: 'University letter' };
export const filesFor = level => (level === 'STEM' ? ['ids', 'contract'] : ['ids', 'contract', 'letter']); // schools have no university letter
export const RESULT = { correct: 'Correct', wrong: 'Wrong', review: 'Need review', waiting: 'Being checked', missing: 'Files not complete' };

// What MARSAD found, before anyone decides.
export function foundOf(t) {
  const f = filesFor(t.level).map(k => t.files?.[k] || 'missing');
  if (f.includes('missing')) return 'missing';
  if (f.includes('waiting')) return 'waiting';
  if (f.includes('wrong')) return 'wrong';
  return f.includes('review') ? 'review' : 'correct';
}
// A person's decision always wins. It only counts once every file is there.
export function resultOf(t) {
  const f = foundOf(t);
  return t.decision?.v && f !== 'missing' && f !== 'waiting' ? t.decision.v : f;
}
export function countsOf(teams, level = '') {
  const c = { total: 0, uploaded: 0, checked: 0, correct: 0, wrong: 0, review: 0, waiting: 0, missing: 0 };
  (teams || []).forEach(t => {
    if (level && t.level !== level) return;
    const r = resultOf(t); c.total++; c[r]++;
    if (r !== 'missing') c.uploaded++;
    if (r === 'correct' || r === 'wrong' || r === 'review') c.checked++;
  });
  return c;
}
// Teams that would be left out if the settlement ended now.
export const openTeams = teams => (teams || []).filter(t => resultOf(t) !== 'correct');
