/**
 * MARSAD backend — Google Apps Script web app, running as Ahmed (View access on the sheets).
 * Every request must carry a Google ID token from a company account (gie.xyz / gie.ae).
 * Personal data (phones, ID numbers / photos, IP) never leaves this script.
 *
 * Script properties to set (Project settings → Script properties):
 *   CLIENT_ID   = the OAuth web client id used by the app
 *   ADMINS      = comma-separated emails allowed to change Settings (e.g. ahmed.emad@gie.xyz)
 */

var DOMAINS = ['gie.xyz', 'gie.ae'];
var PII = /(phone|mobile|whats ?app|national|id ?(no|number|card)|passport|\bip\b|ip address|photo|image|upload|رقم|هاتف|موبايل|تليفون|بطاق|قومي|صورة)/i;

function doPost(e) {
  var out;
  try {
    var req = JSON.parse(e.postData.contents || '{}');
    var user = verify_(req.idToken);
    switch (req.action) {
      case 'summary': out = { ok: true, projects: summary_() }; break;
      case 'project': out = { ok: true, project: project_(req.id) }; break;
      case 'saveSettings': out = saveSettings_(user, req.id, req.settings); break;
      case 'me': out = { ok: true, email: user.email, admin: isAdmin_(user.email) }; break;
      default: out = { ok: false, error: 'Unknown action' };
    }
  } catch (err) {
    out = { ok: false, error: String(err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- auth ----------
function verify_(idToken) {
  if (!idToken) throw new Error('Sign in with your GIE account.');
  var cache = CacheService.getScriptCache(), key = 'tok:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken));
  var hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('Session expired. Sign in again.');
  var t = JSON.parse(res.getContentText());
  var clientId = PropertiesService.getScriptProperties().getProperty('CLIENT_ID');
  if (clientId && t.aud !== clientId) throw new Error('Wrong app.');
  var domain = String(t.email || '').split('@')[1];
  if (t.email_verified !== 'true' && t.email_verified !== true) throw new Error('Email not verified.');
  if (DOMAINS.indexOf(String(domain).toLowerCase()) < 0) throw new Error('Use your GIE account (gie.xyz or gie.ae).');
  var user = { email: t.email, name: t.given_name || t.name || '' };
  cache.put(key, JSON.stringify(user), 600);
  return user;
}

function isAdmin_(email) {
  var list = (PropertiesService.getScriptProperties().getProperty('ADMINS') || '').toLowerCase().split(',');
  return list.map(function (s) { return s.trim(); }).indexOf(String(email).toLowerCase()) >= 0;
}

// ---------- settings ----------
function getSettings_(id) {
  var raw = PropertiesService.getScriptProperties().getProperty('settings:' + id);
  return raw ? JSON.parse(raw) : {};
}

function saveSettings_(user, id, settings) {
  if (!isAdmin_(user.email)) throw new Error('Only admins can change Settings.');
  if (!/^[a-z0-9-]+$/.test(id || '')) throw new Error('Bad project id.');
  var merged = Object.assign(getSettings_(id), settings || {});
  PropertiesService.getScriptProperties().setProperty('settings:' + id, JSON.stringify(merged));
  CacheService.getScriptCache().remove('proj:' + id);
  return { ok: true };
}

function allIds_() {
  return Object.keys(PropertiesService.getScriptProperties().getProperties())
    .filter(function (k) { return k.indexOf('settings:') === 0; })
    .map(function (k) { return k.slice(9); });
}

// ---------- reading sheets ----------
// Forminator headers look like "Label|type-n" → keep the label, remember the type.
function cleanHeader_(h) {
  var parts = String(h).split('|');
  return { label: parts[0].trim(), type: (parts[1] || '').replace(/-\d+$/, '').trim() };
}

function readSheet_(url, tab) {
  var ss = SpreadsheetApp.openByUrl(url);
  var sh = tab ? ss.getSheetByName(tab) : ss.getSheets()[0];
  var values = sh.getDataRange().getValues();
  var heads = values.shift().map(cleanHeader_);
  var keep = heads.map(function (h) { return !PII.test(h.label) && h.type !== 'upload'; });
  var rows = values.filter(function (r) { return r.join('').trim() !== ''; }).map(function (r) {
    var o = {};
    heads.forEach(function (h, i) { if (keep[i]) o[h.label] = r[i]; });
    return o;
  });
  return { headers: heads.filter(function (h, i) { return keep[i]; }).map(function (h) { return h.label; }), rows: rows };
}

function countBy_(rows, col) {
  var m = {};
  if (!col) return m;
  rows.forEach(function (r) { var k = String(r[col] || 'Not set').trim(); m[k] = (m[k] || 0) + 1; });
  return m;
}

// Settings per project may name: regSheet, regTab, trackCol, genderCol, girlsValue, placeCol, dateCol.
function project_(id) {
  var cache = CacheService.getScriptCache(), hit = cache.get('proj:' + id);
  if (hit) return JSON.parse(hit);
  var s = getSettings_(id);
  if (!s.regSheet) return null;
  var data = readSheet_(s.regSheet, s.regTab);
  var rows = data.rows, weekAgo = Date.now() - 7 * 864e5;
  var out = {
    teams: rows.length,
    headers: data.headers,
    byTrack: countBy_(rows, s.trackCol),
    byPlace: countBy_(rows, s.placeCol),
    weekNew: s.dateCol ? rows.filter(function (r) { return new Date(r[s.dateCol]).getTime() >= weekAgo; }).length : null
  };
  if (s.genderCol) {
    var girls = rows.filter(function (r) { return String(r[s.genderCol]).toLowerCase().indexOf((s.girlsValue || 'female').toLowerCase()) >= 0; }).length;
    out.girlsPct = rows.length ? Math.round(girls / rows.length * 100) : 0;
  }
  cache.put('proj:' + id, JSON.stringify(out), 300);
  return out;
}

function summary_() {
  var out = {};
  allIds_().forEach(function (id) {
    try { var p = project_(id); if (p) out[id] = { teams: p.teams, girlsPct: p.girlsPct, byTrack: p.byTrack, weekNew: p.weekNew }; }
    catch (e) { out[id] = { error: 'Could not read the sheet.' }; }
  });
  return out;
}
