// Talks to the Apps Script backend. Every call carries the Google ID token;
// the backend checks it is a company account before it returns any data.
import { CONFIG } from '../config.js';
import { session } from './auth.js';

export const isDemo = () => !CONFIG.API_URL;

async function call(action, body = {}) {
  // text/plain avoids the CORS pre-flight Apps Script cannot answer.
  const res = await fetch(CONFIG.API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, idToken: session()?.idToken, ...body })
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Summary for every project: count, people, girls, by track. Demo: believable round numbers.
export async function getSummary() {
  if (isDemo()) return demoSummary();
  return (await call('summary')).projects;
}

export async function getProject(id) {
  if (isDemo()) return demoSummary()[id] || null;
  return (await call('project', { id })).project;
}

export async function saveProjectSettings(id, settings) {
  if (isDemo()) return { ok: true };
  return call('saveSettings', { id, settings });
}

function demoSummary() {
  return {
    'iot-eg': { teams: 412, people: 1284, girlsPct: 46, byTrack: { 'Graduation Projects': 238, STEM: 174 }, weekNew: 63 },
    'deeptech': { teams: 158, people: 511, girlsPct: 41, byTrack: { 'Graduation Projects': 96, STEM: 62 }, weekNew: 22 },
    'seaperch-na': { teams: 6, pending: 3, people: 21, girls: 9, girlsPct: 43, weekNew: 6, prevWeekNew: 0,
      byTrack: { High: 3, Middle: 2, Open: 1 }, byCountry: { Egypt: 5, Tunisia: 1 }, byGovernorate: { Alexandria: 2, Cairo: 2, Giza: 1 },
      kits: { 'Full kit': 2, 'Kit without battery': 1, 'Drive pack': 1, 'Has a kit': 2 },
      questions: { today: 2, yesterday: 1, week: 5, total: 5 },
      followUp: { noMembers: [{ team: 'Blue Fins', supervisor: 'Sample supervisor', phone: '+20 100 000 0001', org: 'Sample STEM School', track: 'High' }], notPaid: [{ team: 'Deep Divers', supervisor: 'Sample supervisor', phone: '+20 100 000 0002', org: 'Sample Language School', track: 'Middle' }] }, income: 136080, currency: 'EGP', hiddenTests: 0,
      byDay: (() => { const t = new Date(), k = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return { [k(t)]: 6 }; })(),
      updated: new Date().toISOString() },
    'safe-ai': { teams: 372, people: 1190, girlsPct: 51, weekNew: 40 },
    'iot-ae': { teams: 298, people: 640, girlsPct: 48, weekNew: 35 },
    'nasa': { teams: 246, people: 1006 },
    'fintech': { teams: 7, people: 19 }
  };
}
