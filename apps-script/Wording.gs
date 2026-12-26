// Dec 26: management wording (review M5). Loads after Analysis.gs and wraps it.
AI_HARSH_ = /\b(behind|lagging|late|falling|fell|dropped|weak\w*|poor\w*|fail\w*|scandal|disappoint\w*|alarming|critical\w*|only|fewer|slow\w*|risk\w*)\b/i;
function lastSeasonLine_(l) {
return String(l).replace(/^Last year closed at ([\d,]+) teams; this season is at ([\d,]+) \(\d+% of last year so far\)\./, 'Last season brought $1 teams in total; this season has $2 teams so far.').replace(/^Last year closed at ([\d,]+) teams/, 'Last season brought $1 teams in total');
}
var pmpFallbackMain_ = pmpFallbackAnalysis_;
pmpFallbackAnalysis_ = function (f) {
var a = pmpFallbackMain_(f);
if (f.lastYearSameDay != null) a.strengths = a.strengths.filter(function (l) { return !/% of the [\d,]+ target\.$/.test(l); });
a.weaknesses = a.weaknesses.filter(function (l) { return !/more teams are needed/.test(l); });
a.legacy = a.legacy.map(lastSeasonLine_);
return a;
};
var emptyAnalysisMain_ = emptyAnalysis_;
emptyAnalysis_ = function (id, c, why) { var a = emptyAnalysisMain_(id, c, why); a.legacy = a.legacy.map(lastSeasonLine_); return a; };
