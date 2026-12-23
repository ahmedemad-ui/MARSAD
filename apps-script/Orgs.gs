// Institution (university / school) name merging, institution governorate, AI OrgMap cache,
// and Management (viewer) orgName/orgGov support. Kept in its own file loaded after Code.gs,
// wrapping project_() and forUser_() without touching verify_() or Code.gs.
var ORG_MOD_HEAD_ = ['Raw Key', 'Level', 'Canonical Name', 'Governorate', 'Source', 'Updated'];
var ORG_MOD_PLACES_ = [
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
var ORG_MOD_STEM_ = [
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
var ORG_MOD_GP_ = [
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
function orgModGov_(org) {
  var s = String(org || '').trim();
  if (!s) return '';
  for (var j = 0; j < ORG_MOD_PLACES_.length; j++) if (ORG_MOD_PLACES_[j][1].test(s)) return ORG_MOD_PLACES_[j][0];
  return '';
}
function orgModKey_(raw) {
  return String(raw || '').toLowerCase()
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()'"]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function orgModNorm_(raw, level) {
  var s = String(raw || '').trim(), k = orgModKey_(s);
  if (!k || k.length < 2 || /^(none|na|n a|null|test|testing|تجربه|لا يوجد|غير محدد|\d+)$/i.test(k)) {
    return { name: 'Needs review', gov: '' };
  }
  if (level === 'STEM') {
    var hasStem = /stem|متفوق|المتفوقين/i.test(k);
    for (var i = 0; i < ORG_MOD_STEM_.length; i++) {
      var sr = ORG_MOD_STEM_[i];
      if (sr[2].test(k) && (hasStem || /school|مدرسه|ثانوي/i.test(k))) return { name: sr[0], gov: sr[1] };
    }
    if (/^(stem|stem school|مدرسه المتفوقين|المتفوقين)$/i.test(k)) return { name: 'Needs review', gov: '' };
    return { name: s, gov: orgModGov_(s), unknown: true };
  }
  for (var j = 0; j < ORG_MOD_GP_.length; j++) {
    var gr = ORG_MOD_GP_[j];
    if (gr[2].test(k)) return { name: gr[0], gov: gr[1] };
  }
  if (/^(university|univ|college|جامعه|كليه)$/i.test(k)) return { name: 'Needs review', gov: '' };
  return { name: s, gov: orgModGov_(s), unknown: true };
}
function orgModMap_() {
  var hit = cacheGet_('orgmap:v1');
  if (hit) return hit;
  var map = {};
  try {
    var ss = dataBook_(), sh = ss.getSheetByName('OrgMap');
    if (sh) sh.getDataRange().getValues().slice(1).forEach(function (r) {
      var rk = String(r[0] || '').trim(), lv = String(r[1] || '').trim();
      if (rk && r[2]) map[lv + '|' + rk] = { name: String(r[2]).trim(), gov: String(r[3] || '').trim() };
    });
  } catch (e) {}
  cachePut_('orgmap:v1', map, 1800);
  return map;
}
function orgModResolve_(teams) {
  if (!teams || !teams.length) return;
  var map = null, missing = {}, missList = [];
  teams.forEach(function (t) {
    if (t.level !== 'GP' && t.level !== 'STEM') return;
    var r = orgModNorm_(t.org, t.level);
    if (!r.unknown) { t.orgName = r.name; t.orgGov = r.gov; return; }
    if (!map) map = orgModMap_();
    var rk = orgModKey_(t.org), mk = t.level + '|' + rk;
    if (map[mk]) { t.orgName = map[mk].name; t.orgGov = map[mk].gov || orgModGov_(t.org); return; }
    t.orgName = r.name; t.orgGov = r.gov;
    if (!missing[mk] && missList.length < 25) { missing[mk] = true; missList.push({ mk: mk, rk: rk, level: t.level, raw: t.org }); }
  });
  if (!missList.length) return;
  try {
    if (!PropertiesService.getScriptProperties().getProperty('GEMINI_KEY')) return;
    var prompt = 'Normalize these Egyptian university/school names for a competition dashboard.\n'
      + 'Return ONLY JSON mapping each "id" to {"name":"Canonical English Name","gov":"Egyptian Governorate"}.\n'
      + 'Use standard English names like "Mansoura University", "STEM School Dakahlia". Use the governorate where the INSTITUTION is located (e.g. Cairo University -> Giza, Suez Canal University -> Ismailia, STEM Obour -> Qalyubia, STEM Fayoum -> Fayoum).\n'
      + 'If a value is meaningless/unclear, set {"name":"Needs review","gov":""}.\nItems:\n'
      + JSON.stringify(missList.map(function (x) { return { id: x.mk, level: x.level, raw: x.raw }; }));
    var res = gemini_(prompt, true, true);
    if (!res || typeof res !== 'object') return;
    var sh = dataTab_('OrgMap', ORG_MOD_HEAD_), now = new Date();
    missList.forEach(function (x) {
      var ans = res[x.mk];
      if (!ans || !ans.name) return;
      var nm = String(ans.name).trim(), gv = String(ans.gov || orgModGov_(nm) || orgModGov_(x.raw) || '').trim();
      map[x.mk] = { name: nm, gov: gv };
      sh.appendRow([x.rk, x.level, nm, gv, 'AI', now]);
    });
    cachePut_('orgmap:v1', map, 1800);
    teams.forEach(function (t) {
      if (t.level !== 'GP' && t.level !== 'STEM') return;
      var mk = t.level + '|' + orgModKey_(t.org);
      if (map[mk]) { t.orgName = map[mk].name; t.orgGov = map[mk].gov || t.orgGov; }
    });
  } catch (e) {}
}
var projectMainOrg_ = project_;
project_ = function (id, rebuild) {
  var out = projectMainOrg_(id, rebuild);
  if (out && out.lists && out.lists.teams && (id === 'iot-eg' || id === 'deeptech')) {
    try { orgModResolve_(out.lists.teams); } catch (e) {}
  }
  return out;
};
var forUserMainOrg_ = forUser_;
forUser_ = function (p, user) {
  var safe = forUserMainOrg_(p, user);
  if (user && user.viewer && safe && safe.lists && safe.lists.teams && p && p.lists && p.lists.teams) {
    var byKey = {};
    var k = function (t) { return [t.key, t.level, t.team, t.date].join('|'); }; // a school and a university can hold the same number
    p.lists.teams.forEach(function (t) { byKey[k(t)] = t; });
    safe.lists.teams.forEach(function (t) {
      var src = byKey[k(t)];
      if (src) { t.orgName = src.orgName || ''; t.orgGov = src.orgGov || ''; }
    });
  }
  return safe;
};
