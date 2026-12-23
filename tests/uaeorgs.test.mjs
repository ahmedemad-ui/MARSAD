// A school never shows in the universities list, whatever track its teams registered in (Ahmed, Dec 23).
import assert from 'assert'; import { placeOrgRanking, placeOrgTeams, placeOrgKind } from '../src/lib/orgs.js';
const t = (track, org) => ({ track, org, country: 'Ajman' });
const T = [t('Grad Projects', 'Ats-Uaq'), t('Grad Projects', 'Technology Schools - AQB'), t('Grad Projects', 'Applied Technology High School'), t('Grad Projects', 'ADU'), t('Grad Projects', 'Abu Dhabi University'), t('Grad Projects', 'Higher college of technology'), t('Grad Projects', 'A Person'), t('High Schools', 'Applied Technology Schools'), t('High Schools', 'Jumeirah college'), t('High Schools', ''), t('Startups', '')];
const u = placeOrgRanking(T, 'Grad Projects'), s = placeOrgRanking(T, 'High Schools');
assert.deepEqual(u.named.map(x => [x.name, x.n]), [['Abu Dhabi University', 2], ['Higher College of Technology', 1]]); assert.equal(u.total, 3); assert.equal(u.review.n, 1);
assert.deepEqual(s.named.map(x => [x.name, x.n]), [['Applied Technology Schools (ATS)', 4], ['Jumeirah College', 1]]); assert.equal(s.moved, 3); assert.equal(s.total, 6);
assert.equal(placeOrgTeams(T, 'High Schools', 'Applied Technology Schools (ATS)').length, 4); assert.equal(placeOrgKind(T[10]), '');
console.log('uae schools and universities ok');
