// Every GIE project MARSAD knows about. Numbers here are the agreed facts (last year + targets).
// Live numbers come from the sheets through the backend; dates and targets can be overridden in Settings.
//
// kind: 'robotics' → paid teams, ministry teams join free, money only in More details.
//       'ideas'    → teams register project ideas, AI labels each idea.
// region: 'EG' | 'AE' | 'ARAB' — where the project sits on the globe.
// liveNow / closedNow: status until dates are set in Settings. Open now (Dec 2026): SeaPerch North Africa, Deep Tech, Egypt AI & IoT.

// flex: the project's sheet may change from season to season (backend: apps-script/Rules.gs). MARSAD shows what the sheet has:
// who = what a team is called · place = how teams are placed · group = how they are grouped (stage or track).
export const PROJECTS = [
  {
    id: 'iot-eg', name: 'Egypt AI & IoT', short: 'AI & IoT', logo: 'iot.png', kind: 'ideas', region: 'EG', liveNow: true,
    lat: 30.0, lon: 31.2, theme: 'iot', hasFiltration: true, governorates: 'management',
    tracks: ['Graduation Projects', 'STEM'], levels: true, kitPlan: true,
    // This year: GP (university) 250–300 · STEM (school) 200–250. (550 was last year — not the target.)
    target: { range: { GP: [250, 300], STEM: [200, 250] } },
    dates: { opens: '2026-12-06' }, // registration opened 6 Dec 2026 (closing date not set yet)
    lastYear: { total: 757, byLevel: { GP: 357, STEM: 400 } },
    labels: ['HealthTech', 'AgriTech', 'Smart Cities & Transport', 'Energy & Environment', 'EdTech', 'Industrial & Safety', 'FinTech', 'Networks & Communications']
  },
  {
    id: 'deeptech', name: 'Deep Tech Geeks Egypt', short: 'Deep Tech', logo: 'dt.png', kind: 'ideas', region: 'EG', autoSheet: true, // the 2027 sheet is linked; it starts by itself with the first team
    dates: { opens: '2026-12-25' }, // Ahmed, Dec 23
    lat: 31.2, lon: 29.9, theme: 'deeptech', hasFiltration: true, governorates: 'management',
    tracks: ['Graduation Projects', 'STEM'], levels: true, kitPlan: true,
    target: { range: { GP: [250, 300], STEM: [200, 250] } },
    lastYear: { total: 473, byLevel: { GP: 245, STEM: 228 } },
    labels: ['HealthTech', 'AgriTech', 'Smart Cities & Transport', 'Energy & Environment', 'EdTech', 'Industrial & Safety', 'FinTech', 'Networks & Communications'] // same as Egypt AI & IoT (Ahmed, Dec 25)
  },
  {
    id: 'fanni', name: 'Fanni Mobtaker', short: 'Fanni Mobtaker', logo: 'fanni.png', kind: 'ideas', region: 'EG',
    lat: 27.2, lon: 31.2, theme: 'fanni', hasFiltration: true, governorates: 'management',
    tracks: null, // read from the new form
    target: { total: 3300, people: 9900 },
    lastYear: { total: 3000, people: 9000, girlsPct: 50, funnel: { semi: 32, final: 10, winners: 6 } },
    dates: { opens: '2027-07-01' }, quietDate: true, // the day is not shown (Ahmed, Dec 23); it still opens by itself
    stages: ['Registered', 'Approved', 'Semi-final', 'Final', 'Winner'], kitsForApproved: true, kitPlan: true // no fee; approved = in the after-filtration sheet, gets a kit
  },
  {
    id: 'seaperch-na', name: 'SeaPerch North Africa', short: 'SeaPerch', logo: 'spna.png', kind: 'robotics', region: 'EG',
    lat: 30.6, lon: 32.3, theme: 'seaperch', governorates: 'details',
    tracks: ['High', 'Middle', 'Open'],
    fee: { amount: 250, currency: 'USD', alsoEGP: true }, kitPlan: true, pipeline: true,
    target: { total: 45 }, lastYear: { total: 35 },
    dates: { opens: '2026-12-04', closes: '2027-03-15', event: '2027-04-15' }
  },
  {
    id: 'minesweepers', name: 'Minesweepers', short: 'Minesweepers', logo: 'mine.png', kind: 'robotics', region: 'EG',
    lat: 29.3, lon: 30.8, theme: 'mine', governorates: 'details',
    tracks: ['Scouts', 'Junior', 'Academia'],
    fee: { currency: 'EGP', byTrack: { Scouts: 5000, Junior: 10000, Academia: 10000 } }, hasKits: true, kitPlan: true, pipeline: true, // kit prices: to add
    target: { total: 50 }, lastYear: { total: 49, byTrack: { Scouts: 20, Junior: 17, Academia: 12 } }, closedNow: true
  },
  {
    id: 'metal-monsters', name: 'Metal Monsters', short: 'Metal Monsters', logo: 'mm.png', kind: 'robotics', region: 'EG',
    lat: 30.9, lon: 31.6, theme: 'mm', governorates: 'details',
    tracks: ['Light weight', 'Mid weight'],
    fee: { currency: 'EGP', byTrack: { 'Light weight': 5000, 'Mid weight': 10000 } }, hasKits: true, kitPlan: true, pipeline: true, // kit prices: to add
    target: { total: 50 }, lastYear: { total: 20, byTrack: { 'Light weight': 8, 'Mid weight': 12 } }, closedNow: true
  },
  {
    id: 'safe-ai', closedNow: true, name: 'Safe AI Cup', short: 'Safe AI Cup', logo: 'safe.png', kind: 'ideas', region: 'AE',
    lat: 25.2, lon: 55.3, theme: 'safe', hasFiltration: true, emirates: true,
    tracks: ['Tweens (11–14)', 'Teens (15–18)', 'University (18–25)'],
    target: { total: 513 }, lastYear: { total: 466, people: 1500, girls: 760 }
  },
  {
    id: 'iot-ae', liveNow: true, hasFiltration: true, name: 'UAE AI & IoT Challenge', short: 'UAE AI & IoT', logo: 'iotae.png', kind: 'ideas', region: 'AE',
    lat: 24.45, lon: 54.4, theme: 'iotae',
    tracks: ['High Schools', 'Startups', 'Grad Projects'], kitPlan: true,
    flex: { who: 'teams', one: 'team', place: ['emirate', 'emirates'], group: 'track' },
    // Target = last year + 10%, per track too.
    target: { total: 576, byTrack: { 'High Schools': 480, Startups: 44, 'Grad Projects': 53 } }, lastYear: { total: 524, byTrack: { 'High Schools': 436, Startups: 40, 'Grad Projects': 48 } }
  },
  {
    id: 'nasa', name: 'NASA Space Apps UAE & Oman', short: 'NASA Space Apps', logo: 'nasa.png', kind: 'ideas', region: 'AE',
    lat: 25.4, lon: 56.3, theme: 'nasa',
    // The 271 target is for the next season (2026 + 10%): write it in Settings when registration opens.
    dates: { opens: '2026-09-01', closes: '2026-11-13', done: '2026-11-15' },
    flex: { who: 'teams', one: 'team', place: ['city', 'cities'] }
  },
  {
    id: 'hackathon-ae', name: 'Hackathon UAE', short: 'Hackathon UAE', logo: 'hack.png', kind: 'ideas', region: 'AE',
    lat: 24.2, lon: 55.7, theme: 'safe', closedNow: true
  },
  {
    id: 'tdra', name: 'TDRA Camp', short: 'TDRA Camp', logo: 'tdra.png', kind: 'ideas', region: 'AE',
    lat: 24.0, lon: 54.0, theme: 'safe', closedNow: true
  },
  {
    id: 'fintech', name: 'Arab FinTech Challenge', short: 'Arab FinTech', logo: 'afc.png', kind: 'ideas', region: 'ARAB',
    lat: 31.95, lon: 35.9, theme: 'fintech', closedNow: true, hasFiltration: true, teamsForm: true,
    // The target of 10 is for the next season, so it is not shown against 2026's numbers: write it in Settings when registration opens.
    flex: { who: 'startups', one: 'startup', place: ['country', 'countries'], group: 'stage' }
  }
];

// Arab FinTech arcs on the globe: Amman → Arab capitals.
export const FINTECH_ARCS = [[31.95, 35.9], [30.0, 31.2], [24.7, 46.7], [33.9, -6.8], [36.8, 10.2], [25.2, 55.3]];

export const byId = id => PROJECTS.find(p => p.id === id);
