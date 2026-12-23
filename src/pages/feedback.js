// Tab “Participants' rating” (Arab FinTech Challenge): what the participants chose in the feedback form, never what they wrote or who they are.
// Newest edition with answers first; the edition before it is a white mark on the same bars.
import { esc, num, qcard } from './ui.js';

// The form's sentences as short questions, and the name used in a ranking.
const Q = [[/^schedule/i, 'Running on time', 'Did the days run on time?'], [/^clarity/i, 'Clear instructions, early', 'Did people know what to do, early enough?'], [/^responsive/i, 'Fast, helpful answers', 'When people asked for help, how fast were we?'],
  [/^issue/i, 'Solving problems on the spot', 'When something went wrong, was it solved on the spot?'], [/^expectations/i, 'Keeping our promises', 'Did we deliver what we promised?'], [/^overall/i, 'The whole experience', 'How was the experience from start to end?']];
const known = q => Q.find(([re]) => re.test(q));
const short = q => known(q)?.[1] || q.split(':')[0], ask = q => known(q)?.[2] || q;
const sum = a => a.reduce((n, x) => n + x, 0), avg = c => sum(c) ? c.reduce((n, x, i) => n + x * (i + 1), 0) / sum(c) : 0, one = v => v.toFixed(1), share = (a, b) => (b ? Math.round(a / b * 100) : 0);
const TIP = { 'Running on time': 'Keep a buffer between sessions and announce every change at once.', 'Clear instructions, early': 'Send the program and the presentation rules two weeks before travel.', 'Fast, helpful answers': 'Give the teams one contact person and one number.', 'Keeping our promises': 'Write what is covered and what is not in the first email.' };

export function feedbackHtml(d) {
  const card = (q, desc, body) => `<div class="grid q-grid">${qcard({ q, desc, body, cls: 'wide' })}</div>`;
  if (!d) return '<p class="ph">Reading the answers…</p>';
  if (d.error) return card('Participants’ rating', 'The answers could not be read.', `<p class="err">✕ ${esc(d.error)}</p>`);
  if (!d.seasons.length) return card('No answers yet', 'What the participants say after the finals.', `<p class="ph">${d.linked ? 'The charts appear here with the first answer.' : 'Add the feedback answers sheet in Settings → Arab FinTech.'}</p>`);
  const [S, L] = d.seasons, N = S.answers, sc = S.questions.filter(x => x.scale).map(x => ({ ...x, name: short(x.q), v: avg(x.scale), n: sum(x.scale) })), was = q => { const x = L?.questions.find(y => y.scale && short(y.q) === short(q)); return x ? avg(x.scale) : null; };
  const all = sc.find(x => /^overall/i.test(x.q)), parts = sc.filter(x => x !== all).sort((a, b) => b.v - a.v), best = parts[0], low = parts.at(-1), people = n => `${num(n)} ${n === 1 ? 'person' : 'people'}`;
  const top2 = x => x.scale[3] + x.scale[4], out = [], from = `${people(N)} answered after the ${S.year ? S.year + ' ' : ''}finals.`;
  const row = x => { const w = was(x.q); return `<li><span class="k">${esc(x.name)}</span><span class="t"><i style="width:${x.v / 5 * 100}%"></i>${w != null ? `<em style="left:${w / 5 * 100}%" title="${L.year}: ${one(w)}"></em>` : ''}</span><b>${one(x.v)}</b></li>`; };
  // Row 1: three scores. Row 2: every part, and problems solved. Row 3: who gave what.
  const meter = v => `<span class="fb-m" aria-hidden="true"><i style="width:${v / 5 * 100}%"></i></span>`;
  const score = (q, name, x, line, extra = {}) => qcard({ q, desc: name, body: `<div class="fb-s"><span class="big">${one(x.v)}</span><span class="of">out of 5</span></div>${meter(x.v)}<p class="fb-line">${line}</p>`, ...extra });
  const top = [], mid = [];
  if (all) top.push(score('Overall experience', from, all, `${all.scale[4] === all.n ? 'Everyone gave it 5.' : top2(all) === all.n ? 'Everyone gave 4 or 5.' : `${num(top2(all))} of ${people(all.n)} gave 4 or 5.`}${was(all.q) != null ? ` In ${L.year}: ${one(was(all.q))}.` : ''}`));
  if (best) top.push(score('What did they like most?', best.name, best, `${best.scale[4] === best.n ? 'Everyone' : `${num(best.scale[4])} of ${people(best.n)}`} gave it 5.`));
  if (low && low !== best) { const no = low.scale[0] + low.scale[1] + low.scale[2]; top.push(score('What can be better?', low.name, low, `${no ? `${people(no)} gave it 3 or less.` : `${num(low.n - low.scale[4])} of ${people(low.n)} did not give it 5.`}${TIP[low.name] ? ` Next time: ${TIP[low.name][0].toLowerCase()}${TIP[low.name].slice(1)}` : ''}`)); }
  if (parts.length) mid.push(qcard({ q: 'How did we do in each part?', desc: `Average score from 1 to 5, best first.${L ? ` White mark = ${L.year}.` : ''}`, body: `<ul class="hbars fb-bars">${parts.map(row).join('')}</ul>` }));
  S.questions.filter(x => x.choice).forEach(x => { const c = x.choice, n = sum(Object.values(c)); mid.push(qcard({ q: ask(x.q), desc: `${people(n)} answered yes, maybe or no.`, body: `<div class="fb-s"><span class="big">${share(c.yes, n)}%</span><span class="of">said yes</span></div>${meter(share(c.yes, n) / 20)}<p class="fb-line">${num(c.yes)} yes · ${num(c.maybe)} maybe · ${num(c.no)} no</p>` })); });
  if (sc.length) out.push(qcard({ q: 'How many people gave each score?', cls: 'wide', desc: 'Each bar is everyone who answered. The brighter the green, the higher the score.', body: `<ul class="fb-stack">${[...(all ? [all] : []), ...parts].map(x => `<li><span class="k">${esc(x === all ? 'Overall experience' : x.name)}</span><span class="fb-t" role="img" aria-label="${x.scale.map((n, i) => n ? `${n} gave ${i + 1}` : '').filter(Boolean).join(', ')}">${x.scale.map((n, i) => n ? `<i class="s${i + 1}" style="flex:${n}">${num(n)}</i>` : '').reverse().join('')}</span></li>`).join('')}</ul><p class="fb-key">${[5, 4, 3, 2, 1].map(i => `<span><i class="s${i}"></i>${i}${i === 5 ? ' (best)' : ''}</span>`).join('')}</p>` }));
  const grid = (list, c) => (list.length ? `<div class="grid fb-grid ${c}" style="--n:${list.length}">${list.join('')}</div>` : '');
  return grid(top, 'fb-top') + grid(mid, 'fb-mid') + grid(out, 'fb-all') + (N < 10 ? '<p class="fine">Few answers so far: read these numbers with care.</p>' : '');
}
