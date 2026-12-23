// Institution (university / school) name merging, location lookup, and Top-10 ranking
// for GP (university) and STEM (school) projects (Egypt AI & IoT, Deep Tech).
import { pct } from './insight.js';

const GOV_PLACES = [
  ['Ismailia', /suez\s*canal|قناة السويس|ismailia|الإسماعيلية|الاسماعيلية/i],
  ['Suez', /galala|الجلالة|suez\s*univ|جامعة السويس|\bsuez\b|السويس/i],
  ['Gharbia', /tanta|mahalla|samanoud|طنطا|المحلة|سمنود|الغربية|الغربيه/i],
  ['Dakahlia', /mansoura|new\s*mansoura|mans\.edu|delta\s*univ|gamasa|المنصورة|الدلتا|جمصة|الدقهلية|الدقهليه/i],
  ['Sharqia', /zagazig|zu\.edu|10th\s*of\s*ramadan|\bhti\b|الزقازيق|العاشر من رمضان|الشرقية|الشرقيه/i],
  ['Qalyubia', /benha|bu\.edu\.eg|shubra\s*el.?kheima|obour|بنها|شبرا الخيمة|العبور|القليوبية|القليوبيه/i],
  ['Monufia', /shebin|shibin|menoufia|monufia|menofia|sadat\s*city|sers|شبين الكوم|السادات|المنوفية|المنوفيه/i],
  ['Beheira', /damanhour|دمنهور|البحيرة|البحيره/i],
  ['Kafr El Sheikh', /kafr\s*el.?sheikh|kafrelsheikh|kfs\.edu|كفر الشيخ/i],
  ['Damietta', /damietta|horus|دمياط|حورس/i],
  ['Port Said', /port\s*said|portsaid|بورسعيد|بور سعيد/i],
  ['Giza', /6th\s*of\s*october|6\s*october|sixth\s*of\s*october|sheikh\s*zayed|zewail|nile\s*univ|\bnile\b.*\buniv|cairo\s*univ|cu\.edu|o6u|october\s*6|\bmsa\b|\bmust\b|new\s*giza|\bngu\b|akhbar\s*el\s*yom|\beelu\b|أكتوبر|الشيخ زايد|زويل|جامعة النيل|جامعة القاهرة|الجيزة|الجيزه/i],
  ['Cairo', /ain\s*shams|asu\.edu|helwan|maadi|nasr\s*city|new\s*cairo|al[\s-]*azhar|\bguc\b|\bgiu\b|\bauc\b|\bbue\b|\bfue\b|\bmiu\b|\bmti\b|\bcic\b|canadian\s*int|\bbuc\b|\beru\b|badr\s*univ.*cairo|shorouk|heliopolis|modern\s*acad|\beui\b|knowledge\s*hub|hertfordshire|عين شمس|حلوان|الأزهر|الازهر|المعادي|مدينة نصر|التجمع|القاهرة الجديدة|الشروق|الجامعة الألمانية|الجامعة الأمريكية|البريطانية|المستقبل|مصر الدولية|بدر|القاهرة|القاهره/i],
  ['Alexandria', /alexandria|alexu|e-?just|egypt[\s-]*japan|pharos|\bpua\b|borg\s*el\s*arab|\bbatu\b|\baast\b|arab\s*academy|الإسكندرية|الاسكندرية|اسكندرية|برج العرب|فاروس|الأكاديمية العربية/i],
  ['Fayoum', /fayoum|fayyoum|faiyum|fayum|الفيوم/i],
  ['Beni Suef', /beni[\s-]*suef|bani[\s-]*suef|nahda|\bnub\b|بني سويف|بنى سويف|النهضة/i],
  ['Minya', /minya|menya|deraya|المنيا|دراية/i],
  ['Assiut', /assiut|asyut|aun\.edu|badr\s*univ.*assiut|\bbua\b|أسيوط|اسيوط/i],
  ['Sohag', /sohag|suhag|سوهاج/i],
  ['Qena', /qena|kena|south\s*valley|\bsvu\b|قنا|جنوب الوادي/i],
  ['Luxor', /luxor|الأقصر|الاقصر/i],
  ['Aswan', /aswan|أسوان|اسوان/i],
  ['Red Sea', /red\s*sea|hurghada|البحر الأحمر|البحر الاحمر|الغردقة/i],
  ['New Valley', /new\s*valley|الوادي الجديد/i],
  ['Matrouh', /matrouh|matruh|marsa\s*matrouh|مطروح/i],
  ['North Sinai', /north\s*sinai|arish|sinai\s*univ|شمال سيناء|العريش|جامعة سيناء/i],
  ['South Sinai', /south\s*sinai|king\s*salman|\bksiu\b|جنوب سيناء|الملك سلمان/i]
];

const STEM_SCHOOL_RULES = [
  ['STEM School 6th of October', 'Giza', /6\s*oct|6th\s*of\s*oct|sixth\s*of\s*oct|october|اكتوبر|أكتوبر|السادس من اكتوبر/i],
  ['STEM School New Cairo', 'Cairo', /new\s*cairo|القاهره الجديده|التجمع/i],
  ['STEM School Maadi', 'Cairo', /maadi|المعادي/i],
  ['STEM School Obour', 'Qalyubia', /obour|العبور/i],
  ['STEM School Dakahlia', 'Dakahlia', /dakahlia|daqahliya|dakahleya|gamasa|الدقهليه|جمصه/i],
  ['STEM School Kafr El Sheikh', 'Kafr El Sheikh', /kafr|kfs|كفر الشيخ/i],
  ['STEM School Alexandria', 'Alexandria', /alexandria|alex\b|borg\s*el\s*arab|الاسكندريه|اسكندريه|برج العرب/i],
  ['STEM School Gharbia', 'Gharbia', /gharbia|gharbeya|tanta|الغربيه|طنطا/i],
  ['STEM School Monufia', 'Monufia', /monufia|menofia|menoufia|sadat|sers|المنوفيه|السادات/i],
  ['STEM School Ismailia', 'Ismailia', /ismailia|ismailiya|الاسماعيليه/i],
  ['STEM School Assiut', 'Assiut', /assiut|asyut|اسيوط/i],
  ['STEM School Luxor', 'Luxor', /luxor|الاقصر/i],
  ['STEM School Red Sea', 'Red Sea', /red\s*sea|hurghada|البحر الاحمر|الغردقه/i],
  ['STEM School Qena', 'Qena', /qena|kena|قنا/i],
  ['STEM School Sharqia', 'Sharqia', /sharqia|sharqiya|sharkia|zagazig|الشرقيه|الزقازيق/i],
  ['STEM School Beni Suef', 'Beni Suef', /beni\s*suef|bani\s*suef|بني سويف/i],
  ['STEM School Minya', 'Minya', /minya|menya|المنيا/i],
  ['STEM School Sohag', 'Sohag', /sohag|suhag|سوهاج/i],
  ['STEM School Fayoum', 'Fayoum', /fayoum|faiyum|fayum|الفيوم/i],
  ['STEM School Qalyubia', 'Qalyubia', /qalyubia|qaliubiya|qalioubiya|qalubia|بنها|القليوبيه/i],
  ['STEM School Suez', 'Suez', /\bsuez\b|السويس/i]
];

const GP_UNIV_RULES = [
  ['New Mansoura University', 'Dakahlia', /new\s*mansoura|المنصوره الجديده/i],
  ['Delta University', 'Dakahlia', /delta\s*univ|جامعه الدلتا/i],
  ['Mansoura University', 'Dakahlia', /mansoura|mans\.edu|المنصوره/i],
  ['E-JUST', 'Alexandria', /e-?just|egypt[\s-]*japan|المصريه اليابانيه/i],
  ['AASTMT', 'Alexandria', /\baast|\baastmt\b|arab\s*academy|الاكاديميه العربيه/i],
  ['Pharos University', 'Alexandria', /pharos|\bpua\b|فاروس/i],
  ['Borg El Arab Technological University', 'Alexandria', /borg\s*el\s*arab.*tech|\bbatu\b|برج العرب التكنولوجيه/i],
  ['Alexandria University', 'Alexandria', /alexandria|alexu|الاسكندريه|اسكندريه/i],
  ['German University in Cairo', 'Cairo', /\bguc\b|german\s*univ.*cairo|الجامعه الالمانيه/i],
  ['German International University', 'Cairo', /\bgiu\b|german\s*international/i],
  ['American University in Cairo', 'Cairo', /\bauc\b|american\s*univ.*cairo|الجامعه الامريكيه/i],
  ['British University in Egypt', 'Cairo', /\bbue\b|british\s*univ|الجامعه البريطانيه/i],
  ['Future University in Egypt', 'Cairo', /\bfue\b|future\s*univ|جامعه المستقبل/i],
  ['Misr International University', 'Cairo', /\bmiu\b|misr\s*international|مصر الدوليه/i],
  ['Canadian International College', 'Cairo', /\bcic\b|canadian\s*int|الكنديه/i],
  ['Badr University in Assiut', 'Assiut', /\bbua\b|badr.*assiut|بدر.*اسيوط/i],
  ['Badr University in Cairo', 'Cairo', /\bbuc\b|badr\s*univ|جامعه بدر/i],
  ['Egyptian Russian University', 'Cairo', /\beru\b|egyptian\s*russian|المصريه الروسيه/i],
  ['MTI University', 'Cairo', /\bmti\b|modern\s*univ.*tech/i],
  ['Heliopolis University', 'Cairo', /heliopolis|هليوبوليس/i],
  ['Egypt University of Informatics', 'Cairo', /\beui\b|informatics|مصر للمعلوماتيه/i],
  ['New Cairo Technological University', 'Cairo', /new\s*cairo\s*tech|\bnctu\b|القاهره الجديده التكنولوجيه/i],
  ['Zewail City', 'Giza', /zewail|زويل/i],
  ['Nile University', 'Giza', /nile\s*univ|\bnu\b|جامعه النيل/i],
  ['October 6 University', 'Giza', /october\s*6|6\s*october|6th\s*of\s*october|\bo6u\b|6 اكتوبر|السادس من اكتوبر/i],
  ['MSA University', 'Giza', /\bmsa\b|modern\s*sciences\s*and\s*arts|اكتوبر للعلوم الحديثه/i],
  ['MUST University', 'Giza', /\bmust\b|misr\s*univ.*science|مصر للعلوم والتكنولوجيا/i],
  ['New Giza University', 'Giza', /new\s*giza|\bngu\b|الجيزه الجديده/i],
  ['EELU', 'Giza', /\beelu\b|e-?learning|التعلم الالكتروني/i],
  ['Cairo University', 'Giza', /\bcairo\s*univ|\bcu\b|cu\.edu|جامعه القاهره/i],
  ['Ain Shams University', 'Cairo', /ain\s*shams|\basu\b|asu\.edu|عين شمس/i],
  ['Helwan University', 'Cairo', /helwan|حلوان/i],
  ['Al-Azhar University', 'Cairo', /azhar|الازهر/i],
  ['HTI (10th of Ramadan)', 'Sharqia', /\bhti\b|higher\s*technological|المعهد التكنولوجي العالي|العاشر من رمضان/i],
  ['Zagazig University', 'Sharqia', /zagazig|zu\.edu|الزقازيق/i],
  ['Benha National University', 'Qalyubia', /benha\s*national|بنها الاهليه/i],
  ['Benha University', 'Qalyubia', /benha|bu\.edu|بنها/i],
  ['Tanta University', 'Gharbia', /tanta|طنطا/i],
  ['University of Sadat City', 'Monufia', /sadat\s*city|مدينه السادات/i],
  ['Menoufia University', 'Monufia', /menoufia|menofia|monufia|المنوفيه/i],
  ['Kafrelsheikh University', 'Kafr El Sheikh', /kafr\s*el\s*sheikh|kafrelsheikh|kfs\.edu|كفر الشيخ/i],
  ['Damanhour University', 'Beheira', /damanhour|دمنهور/i],
  ['Horus University', 'Damietta', /horus|حورس/i],
  ['Damietta University', 'Damietta', /damietta|دمياط/i],
  ['Port Said University', 'Port Said', /port\s*said|بورسعيد/i],
  ['Suez Canal University', 'Ismailia', /suez\s*canal|قناه السويس/i],
  ['Galala University', 'Suez', /galala|الجلاله/i],
  ['Suez University', 'Suez', /\bsuez\b|السويس/i],
  ['Fayoum University', 'Fayoum', /fayoum|faiyum|fayum|الفيوم/i],
  ['Nahda University', 'Beni Suef', /nahda|\bnub\b|النهضه/i],
  ['Beni-Suef University', 'Beni Suef', /beni\s*suef|bani\s*suef|بني سويف/i],
  ['Minia University', 'Minya', /minya|menya|المنيا/i],
  ['Assiut University', 'Assiut', /assiut|asyut|aun\.edu|اسيوط/i],
  ['Sohag University', 'Sohag', /sohag|suhag|سوهاج/i],
  ['South Valley University', 'Qena', /south\s*valley|\bsvu\b|جنوب الوادي/i],
  ['Luxor University', 'Luxor', /luxor|الاقصر/i],
  ['Aswan University', 'Aswan', /aswan|اسوان/i],
  ['New Valley University', 'New Valley', /new\s*valley|الوادي الجديد/i],
  ['Matrouh University', 'Matrouh', /matrouh|matruh|مطروح/i],
  ['Arish University', 'North Sinai', /arish|العريش/i],
  ['Sinai University', 'North Sinai', /sinai\s*univ|جامعه سيناء/i],
  ['King Salman International University', 'South Sinai', /king\s*salman|\bksiu\b|الملك سلمان/i]
];

export function orgGovOf(org) {
  const s = String(org || '').trim();
  if (!s) return '';
  for (const [gov, re] of GOV_PLACES) if (re.test(s)) return gov;
  return '';
}

function cleanKey(raw) {
  return String(raw || '').toLowerCase()
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[.,/#!$%^&*;:{}=\-_`~()'"]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

export function normOrg(raw, level) {
  const s = String(raw || '').trim(), k = cleanKey(s);
  if (!k || k.length < 2 || /^(none|na|n a|null|test|testing|تجربه|لا يوجد|غير محدد|\d+)$/i.test(k)) {
    return { name: 'Needs review', gov: '' };
  }
  if (level === 'STEM') {
    const hasStem = /stem|متفوق|المتفوقين/i.test(k);
    for (const [name, gov, re] of STEM_SCHOOL_RULES) {
      if (re.test(k) && (hasStem || /school|مدرسه|ثانوي/i.test(k))) return { name, gov };
    }
    if (/^(stem|stem school|مدرسه المتفوقين|المتفوقين)$/i.test(k)) return { name: 'Needs review', gov: '' };
    return { name: s, gov: orgGovOf(s) };
  }
  for (const [name, gov, re] of GP_UNIV_RULES) {
    if (re.test(k)) return { name, gov };
  }
  if (/^(university|univ|college|جامعه|كليه)$/i.test(k)) return { name: 'Needs review', gov: '' };
  return { name: s, gov: orgGovOf(s) };
}

export function resolveTeamOrg(t) {
  if (t?.orgName) return { name: t.orgName, gov: (t.orgGov || orgGovOf(t.orgName) || '').replace(/^asyut$/i, 'Assiut') };
  return normOrg(t?.org, t?.level);
}

/** Rank institutions for one level ('GP' or 'STEM'), capping top10 at 10 named rows. */
export function orgRanking(teams = [], level) {
  const scoped = teams.filter(t => t.paid !== false && t.level === level);
  const by = new Map();
  const review = { name: 'Needs review', gov: '', n: 0 };
  for (const t of scoped) {
    const o = resolveTeamOrg(t);
    if (!o.name || o.name === 'Needs review') { review.n++; continue; }
    const cur = by.get(o.name);
    if (cur) { cur.n++; if (!cur.gov && o.gov) cur.gov = o.gov; }
    else by.set(o.name, { name: o.name, gov: o.gov || '', n: 1 });
  }
  const named = [...by.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  const top10 = named.slice(0, 10);
  const rest = named.slice(10);
  const restTeams = rest.reduce((s, r) => s + r.n, 0);
  return {
    total: scoped.length,
    named,
    top10,
    rest,
    restCount: rest.length,
    restTeams,
    review
  };
}

const fmt = n => (n ?? 0).toLocaleString('en');

export function orgTakeaway(rank, kind = 'universities') {
  if (!rank?.total || !rank.top10.length) return '';
  const top = rank.top10[0];
  if (rank.named.length <= 10) {
    return `${top.name} leads with ${fmt(top.n)} of ${fmt(rank.total)} teams (${pct(top.n, rank.total)}%).`;
  }
  const top10Sum = rank.top10.reduce((s, r) => s + r.n, 0);
  const top10Pct = pct(top10Sum, rank.total);
  const share = top.n >= 2 ? pct(top.n, rank.total) : 0;
  if (share >= 7 && share <= 50) {
    return `${top.name} brought ${share}% of the ${fmt(rank.total)} ${kind === 'schools' ? 'school' : 'university'} teams; the top 10 ${kind} brought ${top10Pct}%.`;
  }
  return `${top.name} leads with ${fmt(top.n)} teams; the top 10 ${kind} brought ${top10Pct}% of the ${fmt(rank.total)} ${kind === 'schools' ? 'school' : 'university'} teams.`;
}

// ---------- the UAE: the same Top 10 as Egypt's universities and schools ----------
// One school written in many ways is one school: small words, spaces and spelling do not matter. The place is the emirate its teams registered from.
const UAE_NAMES = [['Al Muniae Boys School', /muniae/], ['Global Indian School', /global indian/], ['Dubai National School', /dubai national/], ['Abu Dhabi University', /^adu$|^abu dhabi uni/], ['American University of Sharjah', /^american uni\w* of sharjah/], ['GEMS United Indian School', /gems united indian/]];
const uaeKey = k => k.replace(/\bboy s\b/g, 'boys').replace(/\bacadmey\b/g, 'academy').replace(/\b(the|schools?|private|for|of)\b/g, ' ').replace(/\s+/g, '');
const nice = s0 => { const s = String(s0).replace(/acadmey/gi, 'Academy'); return (/[a-z]/.test(s) ? String(s) : String(s).replace(/[A-Z]{4,}/g, w => w.toLowerCase())).trim().replace(/\s+/g, ' ').replace(/\b([a-z])([a-z']*)/g, (_, a, b) => (/^(of|for|and|in|bin)$/.test(a + b) ? a + b : a.toUpperCase() + b)); };
// ATS and Sheikh Saud Bin Saqr have many schools: each one is its own school (Ahmed, Dec 23). No branch written = the emirate of the team.
const ATS = /\bats\b|applied tech|^technology schools?\b/;
const ATS_AT = [['Al Aqabiya, Al Ain', /aqb|aqabi/], ['Al Hili, Al Ain', /hili/], ['Baniyas', /baniyas/], ['Abu Dhabi Girls', /girls/], ['Abu Dhabi Boys', /auhb|boys/],
  ['Umm Al Quwain', /uaq|umm? ?al ?q/], ['Ras Al Khaimah', /\brak\b|ras al/], ['Fujairah', /fujair/], ['Ajman', /ajman/], ['Sharjah', /sharjah/], ['Dubai', /dubai/]];
const branchName = (k, t) => {
  if (ATS.test(k)) { const at = ATS_AT.find(([, re]) => re.test(k)); return `ATS ${at ? at[0] : t.country && !/^(not given|outside)/i.test(t.country) ? t.country + (/abu dhabi/i.test(t.country) ? ' (branch not written)' : '') : '(branch not written)'}`; }
  if (/saud bin saqr/.test(k)) { const b = k.match(/branch (\d+)/); return 'Sheikh Saud Bin Saqr School' + (b ? `, Branch ${b[1]}` : ''); }
  return '';
};
export function placeOrgName(t) {
  const k = cleanKey(t?.org); if (!k || k.length < 3 || /^(none|na|n a|null|test|testing|\d+)$/.test(k)) return null;
  const br = branchName(k, t); if (br) return { key: br, name: br };
  const rule = UAE_NAMES.find(([, re]) => re.test(k)); return rule ? { key: rule[0], name: rule[0] } : { key: uaeKey(k) || k, name: nice(t.org) };
}
/** What the team wrote decides: technology schools (ATS) have grad projects too and are right to register there (Ahmed, Dec 23).
    They stay in the Grad Projects track and its target; only the Top 10 lists put a school with the schools. */
const SCHOOL = /school|\bats\b/, UNI = /univ|colleg|institut|polytech|^adu$|جامع|كلي/;
export function placeOrgKind(t) {
  if (t.track === 'High Schools') return placeOrgName(t) ? 'school' : 'review';
  if (t.track !== 'Grad Projects') return '';
  const s = String(t.org || '').toLowerCase().trim();
  return SCHOOL.test(s) ? 'school' : UNI.test(s) ? 'university' : 'review';
}
const wantKind = track => (track === 'Grad Projects' ? 'university' : 'school');
export const placeOrgTeams = (teams = [], track, key) => teams.filter(t => placeOrgKind(t) === wantKind(track) && placeOrgName(t)?.key === key);
/** Under each Top 10: where the grad projects of technology schools are counted, so the two lists add up. */
export const placeOrgTakeaway = (rank, kind) => orgTakeaway(rank, kind) + (!rank.moved || !rank.total ? '' : kind === 'schools' ? ` ${rank.moved} of these teams are Grad Projects from technology schools.` : ` Technology schools brought ${rank.moved} more Grad Projects teams; they are in the schools list.`);
export function placeOrgRanking(teams = [], track) {
  const kind = wantKind(track), unclear = teams.filter(t => t.track === track && placeOrgKind(t) === 'review'), scoped = teams.filter(t => placeOrgKind(t) === kind), by = new Map(), review = { name: 'Needs review', gov: '', n: unclear.length };
  for (const t of scoped) { const o = placeOrgName(t); if (!o) continue; const c = by.get(o.key) || { key: o.key, n: 0, names: {}, at: {} }; c.n++; c.names[o.name] = (c.names[o.name] || 0) + 1; if (t.country) c.at[t.country] = (c.at[t.country] || 0) + 1; by.set(o.key, c); }
  const named = [...by.values()].map(c => { const at = Object.entries(c.at).sort((a, b) => b[1] - a[1]); const o = { key: c.key, n: c.n, name: Object.entries(c.names).sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0], gov: at.length ? (at[0][1] / c.n >= .6 ? at[0][0] : `${at.length} emirates`) : '' };  if (o.name.includes(o.gov)) o.gov = ''; return o; }).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  const top10 = named.slice(0, 10), rest = named.slice(10);
  return { total: scoped.length + (kind === 'school' ? unclear.length : 0), moved: teams.filter(t => t.track === 'Grad Projects' && placeOrgKind(t) === 'school').length, named, top10, rest, restCount: rest.length, restTeams: rest.reduce((s, r) => s + r.n, 0), review };
}
