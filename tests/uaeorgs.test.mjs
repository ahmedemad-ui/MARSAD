// A school never shows in the universities list, whatever track its teams registered in (Ahmed, Dec 23).
import assert from 'assert'; import { placeOrgRanking, placeOrgTeams, placeOrgKind, placeOrgName } from '../src/lib/orgs.js';
const t = (track, org) => ({ track, org, country: 'Ajman' });
const T = [t('Grad Projects', 'Ats-Uaq'), t('Grad Projects', 'Technology Schools - AQB'), t('Grad Projects', 'Applied Technology High School'), t('Grad Projects', 'ADU'), t('Grad Projects', 'Abu Dhabi University'), t('Grad Projects', 'Higher college of technology'), t('Grad Projects', 'A Person'), t('High Schools', 'Applied Technology Schools'), t('High Schools', 'Jumeirah college'), t('High Schools', ''), t('Startups', '')];
const u = placeOrgRanking(T, 'Grad Projects'), s = placeOrgRanking(T, 'High Schools');
assert.deepEqual(u.named.map(x => [x.name, x.n]), [['Abu Dhabi University', 2], ['Higher College of Technology', 1]]); assert.equal(u.total, 3); assert.equal(u.review.n, 1);
assert.deepEqual(s.named.map(x => [x.name, x.n]), [['ATS Ajman', 2], ['ATS Al Aqabiya, Al Ain', 1], ['ATS Umm Al Quwain', 1], ['Jumeirah College', 1]]); assert.equal(s.moved, 3); assert.equal(s.total, 6);
assert.equal(placeOrgTeams(T, 'High Schools', 'ATS Ajman').length, 2); assert.equal(placeOrgKind(T[10]), '');
// Every ATS school is its own school, whatever way its name is written.
const at = (org, country) => placeOrgName({ org, country }).name;
assert.equal(at('ATS AUHB', 'Abu Dhabi'), 'ATS Abu Dhabi Boys'); assert.equal(at('Applied Technology Schools, Abudhabi Girls', 'Abu Dhabi'), 'ATS Abu Dhabi Girls'); assert.equal(at('Applied Technology School-Hili campus, Al Ain', 'Abu Dhabi'), 'ATS Al Hili, Al Ain');
assert.equal(at('Applied Technology School - Al Ain - Al Aqabiya', 'Abu Dhabi'), 'ATS Al Aqabiya, Al Ain'); assert.equal(at('ATS Umm Alquwain', 'Umm Al Quwain'), 'ATS Umm Al Quwain'); assert.equal(at('Applied Technology Schools Umm Al Qwain', 'Umm Al Quwain'), 'ATS Umm Al Quwain');
assert.equal(at('Applied Technology Schools-RAK', 'Ras Al Khaimah'), 'ATS Ras Al Khaimah'); assert.equal(at('Applied Technology Schools', 'Abu Dhabi'), 'ATS Abu Dhabi (branch not written)');
console.log('uae schools and universities ok');
