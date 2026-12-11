// Web sign-in that lasts: after one Google sign-in the browser gets the app's own session (30 days),
// signed with a key this script makes for itself, so the phone no longer goes back to Google every hour.
// Kept in its own file, loaded after Code.gs: it adds the "session" action and lets verify_ accept that session.
var SESSION_DAYS = 30;
function sessionKey_() {
var props = PropertiesService.getScriptProperties();
var k = props.getProperty('SESSION_KEY');
if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('SESSION_KEY', k); }
return k;
}
function sessionSig_(body) {
return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(body, sessionKey_())).replace(/=+$/, '');
}
function sessionMake_(user) {
var body = Utilities.base64EncodeWebSafe(JSON.stringify({ e: user.email, n: user.name || '', x: Date.now() + SESSION_DAYS * 864e5 })).replace(/=+$/, '');
return 'mss.' + body + '.' + sessionSig_(body);
}
function sessionRead_(tok) {
var p = String(tok).split('.');
if (p.length !== 3 || sessionSig_(p[1]) !== p[2]) throw new Error('Session expired. Sign in again.');
var d = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(p[1] + '==='.slice((p[1].length + 3) % 4))).getDataAsString());
if (!(d.x > Date.now())) throw new Error('Session expired. Sign in again.');
var domain = String(d.e || '').split('@')[1] || '';
if (DOMAINS.indexOf(domain.toLowerCase()) < 0) throw new Error('Use your GIE account (gie.xyz or gie.ae).');
return { email: d.e, name: d.n || '' };
}
var verifyGoogle_ = verify_;
verify_ = function (t) {
if (/^mss\./.test(String(t || ''))) return sessionRead_(t);
return verifyGoogle_(t);
};
var doPostMain_ = doPost;
doPost = function (e) {
var req = {};
try { req = JSON.parse(e.postData.contents || '{}'); } catch (x) {}
if (req.action !== 'session') return doPostMain_(e);
var out;
try { out = { ok: true, session: sessionMake_(verify_(req.idToken)) }; } catch (err) { out = { ok: false, error: String(err.message || err) }; }
return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
};
