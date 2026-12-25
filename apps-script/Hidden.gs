// Rows hidden inside MARSAD only (Ahmed, Dec 25: hide them in the app, never delete them from the sheet).
// HIDDEN_ROWS_ lists, per project, "User IP|team name" in lower case. The live Apps Script file holds the real list;
// it is left empty here on purpose because it holds registrants' details and this repository is public.
// Hidden rows count as test registrations everywhere (numbers, charts, the filtration sheet), like names with "test".
var HIDDEN_ROWS_ = {
  // 'deeptech': ['<user ip>|<team name>', ...]   (the 15 trial rows of 23-24 Dec are in the live file)
};
var HIDDEN_ALL_ = (function () { var o = {}; Object.keys(HIDDEN_ROWS_).forEach(function (id) { HIDDEN_ROWS_[id].forEach(function (k) { o[k] = true; }); }); return o; })();
function hiddenRow_(row, c) {
  if (!row) return false;
  var ip = String(row['User IP'] || '').trim();
  if (!ip) return false;
  var name = String((c && c.team && row[c.team]) || row['Team Name'] || row['Startup Name'] || '').trim().toLowerCase();
  return !!HIDDEN_ALL_[ip + '|' + name];
}
var isTestBeforeHidden_ = isTest_;
isTest_ = function (row, c) { return isTestBeforeHidden_(row, c) || hiddenRow_(row, c); };
