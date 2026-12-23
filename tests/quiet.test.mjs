// Fanni Mobtaker: Closed until 1 July 2027, then Live by itself.
import assert from 'assert'; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { statusOf } = await import('../src/lib/status.js'); const { PROJECTS } = await import('../src/data/projects.js'); const at = (id, d) => statusOf(PROJECTS.find(p => p.id === id), new Date(d)).label;
assert.equal(at('fanni', '2026-12-23T22:00'), 'Closed'); assert.equal(at('fanni', '2027-06-30T12:00'), 'Closed'); assert.equal(at('fanni', '2027-07-01T09:00'), 'Live'); assert.equal(at('deeptech', '2026-12-23T22:00'), 'Opens 25 Dec'); assert.equal(at('deeptech', '2026-12-25T09:00'), 'Live');
console.log('quiet dates ok');
