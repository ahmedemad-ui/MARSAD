# MARSAD — Project Handoff & Change Log

> **Purpose:** Single source of truth across tools, editors, and new chat sessions so everyone knows the exact current state, version, rules, and next steps.

---

## 0. READ FIRST — where we stopped (Dec 12, 2026, ~23:30 Cairo)

- **Apps Script backend now: Version 40** (25 Dec 00:01 Cairo, rollback = **Version 39**): warmRun_ locks only around each filtration write; teamKey_ (Order ID 0 = voucher is not a key); members form counted once per team (latest); matching cleans values once (same results, all tests pass); hidden RTL/zero-width marks stripped before ID checks; IdFix never writes over a right number when matched by team name only; management (viewer) gets its own analysis copy without income (warmRun warms both). Same small edits made in live Code.gs, IdFix.gs and the minified live Analysis.gs.
### 0.1 Ahmed's rule for every change (his words, Dec 12)
> «تعليمات عدم تغير اي شي تاني ابدا او المساس بشيء واحنا بنغير التعديلات دي»

Change **only** what Ahmed asked for. Never remove, alter, restyle or "tidy" anything else while you apply a change: no other text, chart, number, page, setting, sheet, trigger or file. When he says «قولي قبل ما تنفذ», explain the plan and change nothing until he says go. Every number on screen must say what it counts, over what days and compared with what; sentences management reads stay gentle and positive (never "behind", "slowed", "fewer", "only").

### 0.2 Live state right now
- **Latest version: `0.2.34` (Dec 23).** What is new since 0.2.29: every project follows Egypt AI & IoT (same questions, three colours, exact days by month, a tapped day shows why); round charts first, then bars; lists from the most to the least; FinTech stages in one card and the Participants’ rating tab; UAE target per track, last year comparison, universities and schools (each ATS school alone); NASA people, ages, team sizes, names and emails for the team; calm status tags on the globe; Fanni Mobtaker Closed until its day; lighter opening on Electron 45. `0.2.29` (Dec 23): Home by country (Egypt, UAE & Oman, Arab region); in each: open, opening, last edition, closed, most registrations first (`sortProjects` in `src/lib/status.js`, used by the project menu too).** 0.2.28: 0.2.27: “startups” in every FinTech card. 0.2.28: closed projects with numbers stand right under the open ones as “Last edition (2026)” (home, globe, project page: `lastEdition()` in `src/lib/status.js`); Deep Tech opens **25 December 2026** (`dates.opens`, `autoSheet`), its sheet is already linked and starts by itself. **0.2.26: Arab FinTech, NASA and UAE AI & IoT for everyone; Deep Tech 2027 starts by itself; End filter; one person, one team (Egypt AI & IoT and Deep Tech too, national ID first); supervisor rule; emails to the teams, Teams data and Feedback tabs; numbers and wording review.** Lines below that say "NOT live" about these are old.
- **23 Dec 23:09, 0.2.33 IS LIVE: web + Windows (main 427d651), backend Version 39 (rollback 38).** Mac: Ahmed builds it with `scripts/build-mac.sh`; the first opening after an install is still to be confirmed. The small stutter in the opening that he saw at 23:06 did not come back after he closed and opened MARSAD two or three times (23:40); nothing was changed for it. **0.2.34 (web + Windows 23 Dec 23:50, Mac 24 Dec 00:30, universal, built on Ahmed's Mac, checked and published; Drive has only the two 0.2.34 files):** Fanni Mobtaker shows Closed like the others (`quietDate` in `src/lib/status.js`) and turns Live by itself on 1 July 2027. All pages except Egypt AI & IoT and Deep Tech: lists always from the most to the least; infographic has the round charts first, then the bars; no grey bars; "How we filter" opens with a tap; no "why" in titles (reasons only after tapping a day). FinTech: one stage card. UAE: every ATS school is its own school (`ATS_AT` in `src/lib/orgs.js`), pass rate per emirate before "What changed", card "This year so far vs last year" (final numbers only: no sheet has last year's days). NASA: city card removed, clearer questions, tapping a day shows names and emails from the “Everybody” sheet (new action `nasaPeople` in `Filter.gs`, team only, nothing kept on the device; that sheet is not generated yet).
- **23 Dec 22:07, WEB IS LIVE from `main` 4f7bfff; Windows still 0.2.29. Version 0.2.32 (Mac + Windows) waits on `claude/globe-tags` for Ahmed's first-opening test on his Mac.** Ahmed: **Egypt AI & IoT is the model for every project**: same questions and charts, wording from the project's own sheet; colours only violet, green, blue (`TRACK_COLORS`, `tracksOf` in `src/lib/insight.js`), no orange; exact days, one month at a time in long seasons (`monthsOf`), a tapped day shows why; infographics are all charts; positive questions. Egypt's own pages must stay the same. UAE: technology schools (ATS) rightly register in Grad Projects, they stay in the track and its target but show in the schools Top 10 (`placeOrgKind` in `src/lib/orgs.js`); UAE schools need not be STEM, the word never shows there. `scripts/build-mac.sh` downloads Electron with resume; a branch build is for the host Mac only.
- **Earlier on the same branch (now live on the web): `claude/globe-tags` (23 Dec, trial builds 0.2.30 and 0.2.31; app only, no backend change).** Globe: calm status tags, no project covers another; Fanni Mobtaker's date hidden (`quietDate`), small card on Home. Infographic: no pale grey bars outside Egypt AI & IoT (schools green, universities violet, startups orange). FinTech tab "Feedback" is now "Participants' rating", new layout, read before the tab is opened and kept on disk (`peekFeedback`). A project that is not open yet never shows saved numbers of an older season. Non-Egypt pages compare the last 7 FULL days everywhere (`fullDays` in `metrics`). First opening after an install: the main window keeps drawing under the setup window (`electron/main.cjs`; this did NOT stop the freeze). Egypt AI & IoT pages compared before / after: the same HTML.
- **Freeze at the first opening after an install, Mac only (seen on 0.2.29 and 0.2.30, 23 Dec).** A process sample on Ahmed's Mac: the page process waits inside the engine (JS call -> `v8::String::MakeExternal` -> `__psynch_cvwait`, all 1,822 samples) while the main and GPU processes are idle. So it is not the keychain and not the window order. Read as: a brand-new colour text for every dot on every frame, handed to the engine while it is still compiling the page. 0.2.31: colours are made once (`src/lib/tint.js`) and Electron 33 -> 45. Not reproduced on Linux; Ahmed's first opening of 0.2.31 is the proof. `scripts/build-mac.sh` takes `MARSAD_BRANCH` for a trial build.
- **Apps Script backend now: Version 39** (23 Dec 2026 23:09, rollback = **Version 38**; 39 adds only the action `nasaPeople`). Version 38 was 20:16. Version 38 = the After filtration count: a row whose first member moved to a newer team (or with no supervisor email) is counted when the team name and another email / mobile agree with one registration; "idea to check" counts ideas only. For every project with the one-team rule (Egypt AI & IoT, Deep Tech, UAE AI & IoT, FinTech); `tests/match.test.mjs`. Fanni Mobtaker has no `filterMode` and no filtration sheet of its own yet: give it both before July 2027 and this works there too. Checked live: UAE 511 of 511, ideas 49; Egypt 115 of 115; FinTech 9. Files in order: Code, Session, Analysis, Orgs, IdFix, Startup, Rules, Nasa, Filter, TeamsData. `apps-script/Analysis.gs` and `Code.gs` differ from the live text (same edits in both, never paste the whole file). The live manifest has no scope list: Google finds the permissions by itself, and Ahmed did not give the full Drive one, so running a function in the editor asks for permissions; do not approve, the timers and the web app work without it.
- **UAE season (Ahmed, Dec 23):** everything from January 2026 is one season (552 teams), never split it.
- **Before that: `0.2.25` (Dec 22): the "Sent" message of `Send email` stays in front of the refreshed list (it was hidden behind it).** Web + Windows by GitHub; Mac built on Ahmed's Mac (§0.5), signed in and checked by him. `0.2.24` (Dec 22): `Send email` for wrong National IDs, §24. Before it: `0.2.23` (AI analysis speed, §23).
- **Apps Script backend before: Version 35** ("MARSAD 0.2.24 - Send email, National ID correction (IdFix.gs)"), rollback = **Version 34**. The live `Code.gs` is NOT the same text as `apps-script/Code.gs` here (the organisation-name and governorate parts differ, since 0.2.21), so never paste the whole file over it: make the same small edit in both.
- **Earlier:** `0.2.22` (Dec 21: wording review for management + clean logos, §22). Before that: `0.2.21` (Dec 14: Top-10 GP/STEM universities & schools charts, visual-first Infographic with `ⓘ` explanations, After filtration Girls & Boys layout fix, §21). Previous: `0.2.20`. Do not bump `package.json` without Ahmed's yes (the bump builds Windows).
- **Web app:** `https://ahmedemad-ui.github.io/MARSAD/`, live from `0.2.21` (pushes to `main` that touch `src/`, `public/`, `index.html`, `vite.config.js` or `package.json` redeploy the web; `.md` files do not).
- **Apps Script backend:** deployment **Version 34** live since Dec 21 ("MARSAD 0.2.22 - management wording review (PDF report + quick analysis)", rollback = **Version 33** "MARSAD 0.2.21 - Top-10 GP/STEM orgs (Orgs.gs) + Management viewer support"). Added `apps-script/Orgs.gs` below `Code.gs` (institution location `orgGov`, `orgModNorm_`, one-time AI `OrgMap` tab, viewer `orgName`/`orgGov` — `Code.gs`, `verify_()`, `CLIENT_ID`, `Session.gs` untouched).
- **Web-only rounds after 0.2.16** (all live, no new installers): `53267ea` → `939d8d7` — gentle wording everywhere, first-N-days comparison with last year (no last-year final count anywhere), infographic fixes, After filtration before → after cards, orange review dot on anything still needing review, governorates fix themselves (spellings, other members' city, school/university name; `governorate_()` / `GOV_PLACES` in `Code.gs`), governorates after filtration sorted by pass rate.
- Windows/Mac users get these web-side changes in the next desktop release only (0.2.17 when Ahmed says).

### 0.3 Agreed changes — APPLIED in 0.2.17 (Dec 13, on Ahmed's go «اعملها كلها … وارفع نسخة»)
Ahmed asked Dec 12 22:46 and 23:02 (screenshots of the project page and Infographic). What was done is in §16. The four as agreed:
1. **One "+50" card only.** The project page and the Infographic each show two cards with the same meaning (this year's first days vs last year's same days). Keep **one** card in each place. His words: «انا عايز كارت واحد من الاتنين لانهم نفس المعنى عندي».
2. **Always count from day 1.** Ranges read `Day 1-8`, never `Day 2-8` (or any range that starts after day 1). His words: «ودايما خليها Day 1-8 … ليه من تاني يوم».
3. **Remove every "days 2-8" repeat**, including the line in the Takeaway.
4. **Reword the orange "Fewer than the days before (-32%)" title positively, in EVERY place it repeats** (it appears in more than one card/page — search the whole of `src/` and `Code.gs` for the string and its generator). His words: «العنوان متكرر هنا ومتكرر في حتة تانية خلي بالك برضه». Keep the number, say it gently (for example, what the recent days added), never "fewer".

### 0.4 High-registration days — BUILT in 0.2.18 (Dec 13, Ahmed: «فين تعديل اكتر يوم … واسبابه», «تحدد لينا سبب الزيادة بشكل ادق»)
What was built is in §17. Ahmed, Dec 13: «الساعه مش هتفرق», so the registration-hour reason (3 below) is **not** used. No posts / ads log and no Facebook or Instagram reading, ever, unless Ahmed asks again: he knows the post dates himself («انا اقدر اقلك او ابقى عارف اليوم اللي نزل فيه البوست»). The original idea, for reference:
**High-registration days and why they happened.** Ahmed asked: «ونقدر نعرف سبب ليه التسجيل مرتفع في اليوم ده إزاي».
- **Which day counts as high:** at least **double the project's own daily average** (registered teams per day since opening), with a **floor**: 10 teams for the big projects (IoT & Deep Tech Egypt, UAE, Safe AI Cup) and 3 for the robotics projects. Example: IoT averages about 8 a day → double is 16 → only 8 Dec (17 teams) counts. Robotics averages about 1 a day → the floor of 3 decides. Ahmed asked «يعني هنثبت ١٠ و ٣ صح؟» — confirm the two floors with him before building.
- **What to show:** only the top day, plus a small collapsible arrow "Show all high days".
- **Reasons we can read from the data** (each shown only when the data supports it):
  1. One school or university registered several teams that day.
  2. Most teams that day came from one governorate.
  3. Registrations came in a bunch within 1–2 hours (likely a post or a message went out).
  4. The same teacher or supervisor registered several teams.
  5. The day itself is special: first day, last days before the deadline, a holiday.
  6. Optional, needs a form change Ahmed approves: a question «عرفت بالمسابقة منين؟».
- Any reason not confirmed by a record is labelled **"possible reason"** («سبب محتمل»).
- Searching Facebook automatically is not reliable. Better: a log of posts / paid ads with date and link that the app matches to the day.

### 0.4b High days — reworked and RELEASED in 0.2.19 (Dec 13). See §18.

### 0.4c High-day dashed line + place-first reasons — RELEASED in 0.2.20 (Dec 13). See §19.
- **High days: a dashed line, bars stay purple** (Ahmed, Dec 13: he turned down sky blue, then 4 other colours, and picked a dashed line from 4 non-colour options). In the 3 daily charts (Overview, After filtration, Infographic) every bar keeps the normal purple; one thin dashed line sits at the project's own number (`highDayOf` / Settings "High day from"), with the number at its right end. The chart's scale stretches to fit the line when no day reached it. Colour `--hi:#D6CCFF` (light lavender) in `styles.css`, `--ig-hi` in the Infographic, slate `#64748B` in the PDF. He asked whether to darken the purple: no (not needed, and it would blur with the bars).
- Under each chart: "Above the dashed line = a high day: N or more teams that day" (N = that project's number: 10 idea projects, 3 robotics). Overview also says "Tap a day to see its teams and why".
- **Reasons, place first** (Ahmed's example: Ola Bassiouny registered 3 teams, all Fayoum, plus a 4th Fayoum team): "4 of the 14 teams came from Fayoum, 3 of them registered by Ola Bassiouny (29% of the day; none from Fayoum on the other days)". The "usually X%" comparison shows only with 5+ teams on the other days, and says "none from <place>" at 0%. A governorate shows with 3+ teams (or 2 = a quarter of the day) when it is above its usual share or a supervisor/school inside it explains it; supervisors and schools not already named inside a governorate follow.

### 0.5 How a release goes out and how Ahmed gets the links (only on his go, e.g. «نزّل مرصاد» / «ارفع»)
1. Web: push to `main` (Pages). Backend: paste `apps-script/Code.gs` into **MARSAD Backend**, Deploy → Manage deployments → edit → **New version** (same URL). Never touch `verify_()` / `CLIENT_ID` / `Session.gs`.
2. Desktop: bump `package.json` → Windows builds (`release.yml`); Mac: Actions → Release → Run workflow with "mac" ticked. When GitHub has no free Mac machine (cancelled Dec 21 and 22), Ahmed runs one line in Terminal on his Mac: `curl -fsSL https://raw.githubusercontent.com/ahmedemad-ui/MARSAD/main/scripts/build-mac.sh | bash` → the dmg lands in Downloads. It always builds the newest `main`. The Google sign-in settings are not in this public repo (a plain local build opens but cannot sign in), so the script takes them from the MARSAD already installed on that Mac and stops if they are missing. Then: open the dmg, replace MARSAD in Applications, **sign out and in again and open a project** before sharing it. Put the dmg on Drive with the date, AND as `MARSAD-mac.dmg` on the MARSAD-downloads release: installed Mac apps show the update bar only from there (they check at start and every 4 hours; the person presses Download). To move it there: Actions → **Mac file from Drive** (`mac-from-drive.yml`) with the version, the Drive file id and the file's SHA-256. Check the assets on `ahmedemad-ui/MARSAD-downloads` tag `v<version>`.
3. **Drive copy** (account `ahmed.emad@gie.xyz`, folder **"MARSAD - GIE"**, id `1dmmy5Avyn0S55pyOAJjt-wOYTTM8S9Hj`): upload `MARSAD-Setup-<version>-<upload date YYYY-MM-DD>.exe` and `MARSAD-mac-<version>-<upload date>.dmg` (Ahmed's rule, Dec 13: every file uploaded to Drive carries its upload date in the name, so a failed upload is easy to spot) with **Composio `GOOGLEDRIVE_UPLOAD_FROM_URL`** from the public GitHub release URLs (the Drive connector refuses files over about 7 MB). Check the sizes match. Trash the previous version's exe/dmg in that folder via Composio only after the new ones are there; leave anything else in the folder alone. Sharing comes from the folder (anyone with the link can view) — add no new shares.
   - Now in the folder (Dec 13): only `MARSAD-Setup-0.2.20-2026-12-13.exe` (id `1zfpSgegV8t7OQE2_YjPVbd6rIb8Ar3Ft`) and `MARSAD-mac-0.2.20-2026-12-13.dmg` (id `1CduGimACsEEzZyGyV8pjvOCpeWSHlEwD`). The 0.2.19 (trashed Dec 13 on «امسح اي تحميل قديم لمرصد عالدرايف»), 0.2.18, 0.2.17, 0.2.15 and old `-2` files were moved to trash on Ahmed's word «اي ملفات قديمه امسحها وخلي اخر ملفات بس». The folder sits inside "Apps - Developed by Ahmed Emad" on the GIE Drive; never use the other connected Drive account ("AFC drive").
   - Other apps' folders (same account): Wasel → "Wasl-GIE/Windows" (`10W2MbQpHK4WDEFpcuuMOC3PbCZBB7-bS`) and "Wasl-GIE/Macbook" (`1zqwKyC9imq_1cUaSq1lSrxNdg344TPxN`); Pulse → "GIE Pulse" (`1N0uc4VQQRer4eNLtzcCQghhy1i4SbRWv`).
4. **Give Ahmed the links**, short, in Egyptian Arabic: the Drive file view links (`https://drive.google.com/file/d/<id>/view`) for Windows and Mac, plus the always-latest GitHub links `…/MARSAD-downloads/releases/latest/download/MARSAD-Setup.exe` and `…/MARSAD-mac.dmg`, and the web `https://ahmedemad-ui.github.io/MARSAD/`.

### 0.6 What MARSAD does now, and what is being built (updated Dec 22, 2026)
**Newest features (live):**
- **`Send email` for wrong National IDs (`0.2.24`, §24):** each person gets a private link, corrects the number, and the filtration sheet updates by itself (green row + `National ID review` tab).
- **AI analysis opens at once (`0.2.23`, §23):** the saved analysis shows while the new one loads.
- **Management wording review + clean logos (`0.2.22`, §22).**
- **Top-10 universities / schools charts + visual Infographic (`0.2.21`, §21).**

**Built, waiting for Ahmed's word: Arab FinTech (branch `claude/fintech`, NOT in any release).** Registration is closed; it is shown as the 2026 season.
- `apps-script/Startup.gs` (new file, after Code.gs, Analysis.gs, Orgs.gs and IdFix.gs in the file list) + 4 small edits in `Code.gs` (`extraTab` twice, `tabNames` twice: make the same edits in the live file, never paste the whole file). Front end: `startups: true` on `fintech`.
- Rules (Ahmed, 22 Dec): tests out; registered twice = the last one kept; Prototype, MVP, Seed and Growth count; Idea does not; not clearly FinTech = marked, never removed. No national IDs, no governorates: countries and stage.
- Teams a partner brings without the form go in the sheet's `Partner teams` tab: they count as registered. For 2026: 22 from the form + 3 = 25 registered, 9 passed (36%). On screen there is no note about the 3 (Ahmed's choice).
- To put it live: add the backend file and edits, new version, press Generate for `fintech`, fill `Partner teams`, Update, leave only the 9 rows in `After filtration`, tick the project in Settings → Open now, then release the app.
- `tests/startup.test.mjs` (19 checks, made-up names) on `tests/sheets-mock.mjs`.

**Being built now: Settlement (التسوية), on its own branch, NOT in any release.** Nothing of it is in `main`. Nobody sees it until Ahmed says so. Agreed so far:
- **Buttons:** `Create Settlement`, `Update Settlement`, `End Settlement`, in `More details` for coordinators and PMs. After the first Create, every team that uploads its files is checked by itself; Update checks at once; End closes it and makes the final sheet and the combined PDFs.
- **Checked per team:** ID cards (both sides, clear, valid 6 months from submission), the contract (names, IDs, signatures, delegated student), and for university teams the stamped acknowledgement. School teams have no university letter. Everything is compared with the registration sheet.
- **Results:** Correct / Wrong (with the reason) / Need review. Anything unclear, and any handwritten number that does not match, goes to Need review: the final decision stays human. MARSAD never emails or deletes a team by itself.
- **Drive:** a settlement folder in the coordinator's Drive, laid out like last year's (by team code). Drive permission is asked once, on the first Create.
- **AI reading:** its own separate Gemini key (never MARSAD's), contract read on its own, the other files together, retries when Google is busy, with a spending limit.
- **Accuracy is not established yet.** The pilot is on about 30 of last year's teams and is not finished. An earlier note here said "90-95% on 200 real teams, 3-5 hours": no test in this project supports those numbers, so do not quote them.

---

## 1. Current Version & Sync Status

- **Latest released version on `origin/main`:** `0.2.22` (§22) (web live from `0.2.22`, backend **Version 34** live — see §0.2)
- **Previous version:** `0.2.20`
- **Web app (phones + browsers):** `https://ahmedemad-ui.github.io/MARSAD/` — built by `.github/workflows/pages.yml` on every push to `main`.
- **Downloads (always the latest):** Windows `https://github.com/ahmedemad-ui/MARSAD-downloads/releases/latest/download/MARSAD-Setup.exe` · Mac `https://github.com/ahmedemad-ui/MARSAD-downloads/releases/latest/download/MARSAD-mac.dmg`. The repo is public, so Actions minutes are free: Mac is built on GitHub (Actions → Release → Run workflow, "mac" ticked).
- **Latest backend-only commits after `0.2.10`:** `7a51737`, `5245a22` (owner / Settings fix in `roles_()` — see §10 "Backend hotfixes").
- **Repository:** `https://github.com/ahmedemad-ui/MARSAD` (`main` branch)
- **Windows Releases Repo:** `https://github.com/ahmedemad-ui/MARSAD-downloads` (built automatically by `.github/workflows/release.yml` when `package.json` `"version"` changes on `main`).
- **Android Status:** Configured via `capacitor.config.json` and `npm run android:sync` / `android:open` in `package.json`. No `android/` folder or automated Android APK workflow exists in `.github/workflows/release.yml` yet.

---

## 2. Critical Constraints (Never Violate)

1. **DO NOT modify `verify_()`** in `apps-script/Code.gs` (lines ~102–127).
2. **DO NOT delete or clear `CLIENT_ID`** in Google Apps Script `Script Properties` (GIE Pulse is linked to it).
3. **Review before Push:** Show changes to the user first; only bump `package.json` version, commit, and push after explicit approval.
4. **Update `HANDOFF.md`** on every change/release so other environments and new chats stay aligned.
5. **CORE RULE — no delay, lag or freeze anywhere, ever:** opening, moving between pages, showing numbers, AI analysis, everything. Heavy work runs in the background (Apps Script triggers, background reads); screens draw from cache first.
6. **Push to GitHub once per round**, with every change together, after Ahmed's OK.
7. Coordinators filter by **deleting rows** only. Gender is always **girls AND boys**. **Settings** is for the super admin (Ahmed) only. Don't rely on closing dates (they keep changing) and don't compare with last year in the advice. Keep National ID columns in the filtration sheet (used to settle payments with government sponsors). Never mention the hidden memory tab of the filtration sheet anywhere; it is protected.

---

## 3. Already Completed on `origin/main` (`0.2.5` — commit `4157e45`)

Do **not** re-implement or break these:
- Top bar clickability after sign-in (`src/login/login.css`, `src/pages/login.js`, `src/main.js`).
- Top bar `↻ Refresh` button (`src/pages/ui.js`, `src/lib/api.js`, `Code.gs` `action: 'refresh'`) clearing backend + frontend caches.
- Kit option numbers (`1385 = Drive pack`, `1386 = Kit without battery`, `1387 = Full kit`) in `Code.gs` `PRESETS['seaperch-na'].kitMap` + `settings.js`.
- Website Contact Us messages:
  - First-seen date tracking in `MARSAD — Data → Messages`.
  - Weekly/total/waiting/replied/auto counts on Home & More details.
  - `!` popup (`src/pages/reply.js`) for full message view.
  - AI reply modal + auto-reply (`autoReply` trigger via `installAutoReply()`, `replyFrom`, `replyCc`, `knowledge` in `settings.js` & `Code.gs`).
- AI Agent Analysis with no outside sources (`Based on AI Agent analysis`).

### Three projects in one release (branch `claude/fintech`, not released): Arab FinTech, NASA Space Apps, UAE AI & IoT

- `apps-script/Rules.gs` (new, after Startup.gs, before Session.gs): fixed rules for the `flex` projects. Next season only the sheet link and the "Opens" date change in Settings; tabs and columns are found by name. An .xlsx link is refused with a clear message (needs a Google Sheet).
- NASA: no filtration screen. The latest year only; teams = named teams. People without a team name ("N/A") show only in More details, Data checks (never sent to management). Ahmed is asking the NASA team for the rules; nothing is filtered until then. Parents' data is never read.
- UAE: all universities (any year) and all schools accepted; tests out; duplicates keep the latest; unrelated ideas, teams outside the UAE and someone who registered alone ("1 person only") are only marked. High School tab has 479 rows (it was wrongly called empty before: too big for one read). Real count Dec 23: 552 teams (451 schools, 51 grad projects, 50 startups), 517 after the one-team rule, 99 registered alone.
- One person, one team (rule of Dec 17, `flex` projects with a filtration sheet): 80% or more of the smaller team shared (email or mobile, never names) -> the older registration goes to the "Same people" tab; one or two people of an older team in a newer one -> their member cells are cleared in the OLD team only (it stays, marked, members count corrected), and the details are kept in the "Removed people" tab. One or two people leaving a bigger team never take the whole team out. The team's contact email stays. What a person puts back stays. Egypt AI & IoT and Deep Tech have it too since 0.2.26, each track with its own tabs (`Same people - STEM`, `Removed people - STEM`…); two valid national IDs decide alone, email or mobile only when one is missing or wrong; teams a coordinator deleted or put back are respected. Tests: `tests/oneteam.test.mjs`.
- NASA by itself (`apps-script/Nasa.gs`, after Rules.gs, before Session.gs): Settings → NASA → "Accounts sheet link" (a private Google Sheet: City, Username, Password; never copy its values anywhere). Every 6 hours (`nasaAuto`, timer made by the first "Save and update now") MARSAD signs in to each city on api.spaceappschallenge.org, reads its participants (500 a page, filter location + user "all") and rewrites only that city's rows of that season in its own sheet (script property NASA_SHEET). Kept: city, team, 18 or older / under 18, project submitted, status, type, country, date. Never kept: names, emails, parents, passwords. A failed or half-read city keeps its old rows and shows the reason. The newest season on NASA's site is used once it has a registration. NASA's team agreed (Ahmed, Dec 23). Run for real on Dec 23: 240 teams, 1,006 people, 458 without a team, ages 140 / 66 / 34, 109 teams submitted (same as the old database).
- `apps-script/Filter.gs` (add on the server after Nasa, before TeamsData; NOT live yet, Version 36 is without it). Robotics projects are not touched. (1) Supervisor rule, idea projects only: the same person as participant and supervisor (same name, titles and Arabic spelling ignored) → tab "Supervisor is a member", not counted; only the email or mobile is the same → stays, marked in "MARSAD check". (2) End filter / Open the filter again: a code per team left in the first column (IGP27_001, ISTEM27_, DTGP27_, DTSTEM27_, UAEGP27_, UAEHS27_, UAEST27_, AFC27_, NASA26_), a number is never reused, a closed sheet gets no new teams. (3) NASA: one sheet with everybody from the four cities (tabs After filtration, Without a team), no parents' data. Front end: `sheetCard()` in `src/pages/project.js`. Tests: `tests/filter.test.mjs`. The settlement should start from the closed sheet (`filClosed_`). CHECKED on the server (Dec 23): `DriveApp` and the Drive API are refused (no Drive permission in the manifest), so `setOwner` never works: every generated sheet stays on Ahmed's Drive and the coordinator is only added as editor. Changing that needs the full Drive permission, approved by Ahmed himself.
- Deep Tech Egypt 2027, NOT live: one workbook with a tab per track (`PRESETS['deeptech']` in Rules.gs: High Schools, Graduation Projects, Startups), found by tab name. Empty tabs = nothing shown; it starts by itself with the first team. Same rules as Egypt AI & IoT (STEM schools only, GP 2027 only, supervisor rule). Startups: any kind of project, the other rules apply; third track `Startups`, own tab “After filtration - Startups”, codes `DTST27_001`; nothing about startups is drawn while there are none. Last year stays 473 (teams are moved between AI & IoT and Deep Tech after closing, Ahmed Dec 23). One new link in Settings is enough for all tracks. On deploy: Rules.gs, Filter.gs, small edits in live Code.gs AND IdFix.gs; check that `settings:deeptech` has no old link or tab name. Tests: `tests/deeptech.test.mjs`.
- Arab FinTech next season (2027, 5th edition), NOT live: `apps-script/TeamsData.gs` (add LAST), `src/pages/teamsdata.js`, two links in Settings → Arab FinTech → Teams data form (`teamsForm`, `teamsSheet`). More details → “Teams data & passports”: who still has to answer, whose passport needs a fix, two emails (Arabic + English) from the coordinator's Gmail with the form's link. The passport rules live once, as formulas in the “Passport check” tab of the answers sheet; MARSAD only reads that tab. Passport numbers and scans never leave the answers sheet. The form, answers sheet and both guides are in Ahmed's Drive folder “Arab FinTech Challenge 2027 - 5th Edition”. The three links (`teamsForm`, `teamsSheet`, `teamsTravel`) are ALREADY saved on the live server (Dec 23); they do nothing until this version is released. The 2026 teams are never asked: while After filtration holds an older season than the year in the answers sheet's name, nobody is “still to answer” (`notYet`). Flights & rooms sheet: “Update flights & rooms” adds the teams that answered, one row per person, append only (it needs the heading row “Team” in A and “Name …” in D: do not move them); the sheet also has “Transport - Arrival” and “Transport - Departure”, which are formulas over “Teams & Flights” and “GIE team” (flights within 60 minutes share a trip, the car is at the hotel 3 hours before the flight, both numbers are cells at the top): never type in them; the logo shows as a picture only when the “Team Logo” uploads folder is open to anyone with the link, otherwise as a link. The form asks each member's gender; only “Male, Egyptian nationality” opens the military service question (Google Forms cannot test two answers, so nationality is in the choice). Banner source: `design/afc-2027/`. Emails of the finals (Ahmed, Dec 23): card “Emails to the teams” (`src/pages/teamsmails.js`), six emails in his order, English only: qualified + form, online session, program/travel/hotel, presentation + slides, flight ticket (one team at a time, one PDF or more attached by hand, straight to Gmail, never stored), thank you + feedback form. The coordinator edits the text; `teamsMailSave` keeps it for everybody (script property `tdmail:<project>:<kind>`). “Send to” = all the teams that passed filtration, or one team from the list with all its members' addresses. `[what we cover]` = one member only (the form still asks for two people: the second is the replacement), two for a team from Egypt; written per team, required in the first email, and no team reads the other rule (Ahmed). Any [ ] left stops the sending; “Send a test to me” always works. Feedback form link: Settings `teamsSurvey` (both 2027 forms are PUBLISHED, anyone with the link, Dec 23; the teams form asks for a Google sign-in because of its uploads). Tab “Feedback” (`src/pages/feedback.js`, server `feedback_`): everybody who sees the project, only the 1–5 and yes/no answers, never what people wrote; Settings `teamsSurveySheet` (2027 answers) and `teamsSurveyLast` (2026 answers, 11 people), shown newest first with the older one as a mark. AT RELEASE save the three survey links on the live server. Tests: `tests/teamsdata.test.mjs`.
- Emails to the teams: every member is in To. Wrong, missing or misspelt addresses are listed with the mobile and the teammate's email (`badHtml`).
- Numbers check (23 Dec, NOT live): two teams with one name each count their own members (`_own` in Code.gs `summarize`, needs the same anchored edit in the live Code.gs); non-flex seasons longer than 90 days show the whole season by week or month (`daysSinceOpen`, `bucketDays`); teams registered before the written opening day are in the chart; wording follows the project (teams/startups, day/week/month); Deep Tech shows no filtration numbers before its sheet exists.
- NASA rules (Ahmed, Dec 23): no parent's email = 18 or older; team "N/A" does not continue but counts in the people total. The rules are written in NASA → More details ("How do we count NASA?"). Charts: ages of the teams, teams that submitted a project.
- Messages: FinTech and NASA "Registration is closed. You can still see the numbers."; UAE is Live; the others "Closed, nothing to show right now".
- BACKEND IS LIVE: Version 36 (Dec 23, 11:16), rollback Version 35. File order on the server: Code, Session, Analysis, Orgs, IdFix, Startup, Rules, Nasa. Old and new backend compared on the same data for every other project: identical. The three projects stay hidden until they are ticked in Settings and the app is released.
- Go live order (the backend steps are done): Code.gs small edits (never paste the whole file), add Startup.gs and Rules.gs, new backend version, sheets linked, then one release. Tests: `npm test`.

---

## 4. Released in `0.2.6`

### Backend (`apps-script/Code.gs` & `tests/summarize.test.mjs`)
- **Performance:** Added `dataBook_()` / `dataTabs_()` so `project_()` opens `MARSAD — Data` once per call instead of opening multiple times.
- **Robotics Payment Rule:** `isPaid` now requires a **numeric** `Order ID` (`/^\d+$/`). Text values like `"Ordered"` stay in `pending` and are excluded from revenue (`Amount`).
- **Kits (`No kit`):** Renamed `'Has a kit'` → `'No kit'` in `kitOf_()` so teams without a kit are counted in kit breakdowns while excluded from shipping.
- **Deduplication (`dedupeRows_`):** Matches across multiple keys (team+email, email+member1, team+phone) and keeps the **latest** registration (`dedupeKeep: 'last'`) for `iot-eg`, `deeptech`, `iot-ae`.
- **Automated Filtration Engine + Drive Sheet Generator (`autoFilter_`, `createFiltrationSheet_`):**
  - Runs live rules automatically on registration sheets so `After filtration` numbers appear even before linking an external sheet.
  - **Egypt (`iot-eg`, `deeptech`):** AI/Deep Tech idea flagging, Arabic/English STEM school verification (`Need review to confirm school` vs `Non-STEM schools`), and GP graduation year `2027` check (`Not 2027 GP`).
  - **UAE (`iot-ae`):** Accepts `University track` (any year) and all schools; deduplicates keeping latest and flags unrelated/uncertain AI ideas.
  - **Drive Export:** Generates a multi-tab Google Sheet (`All (Review)` with checkboxes + yellow row highlights, `Unrelated ideas`, Egypt school/graduation tabs, `Ready after filtration`), shares Editor access with the requester, and allows one-click linking.
- **AI Analysis Reliability (`gemini_`, `analysis_`, `pmpFallbackAnalysis_`):**
  - Added retry + model fallback chain (`gemini-2.5-flash` → `gemini-2.0-flash` → `gemini-flash-latest`) to recover from `503`/`429`.
  - Added deterministic PMP & Data Analysis fallback from live project numbers if Gemini is unavailable (prevents `"AI is busy (503)"` lockups).
- **Teams Interested:** Added `Interested` tab storage + `action: 'interested'` endpoint.

### Frontend (`src/pages/*`, `src/lib/*`, `src/styles.css`)
- **Project Header Switcher & Layering:** Added `▾` project switcher next to project `<h1>` in `src/pages/project.js`; adjusted `.top` / `.phead` z-index and overflow in `src/styles.css`.
- **PMP & Data Analysis Overview (`src/pages/project.js`, `src/lib/insight.js`):**
  - Removed `"How many teams registered this week?"` and linear `"needed per day/week"` penalty cards.
  - Added **Registered today** (clickable drill-down + average/day since launch) and **Target coverage & PMP status** (variance, actual+pipeline %, S-curve phase).
  - Updated speed chart (`daysSinceOpen`) to start from the **project opening date** up to today.
  - Converted card notes (`Missing · Meaning · Action`) in `src/pages/ui.js` into a clearly highlighted collapsible `<details class="nsheet-wrap">` dropdown.
- **Dedicated `AI Analysis` Tab:** Moved AI Agent analysis to its own tab (`AI Analysis`), removed the speed chart from inside it, and cached its result per project view so tab switching is instant.
- **Unified Robotics Kits & More Details:**
  - Combined Robotics kits into one section (`Kits — Shipping & Breakdown`, showing `No kit` too).
  - Moved `Teams pipeline` to the **top** of `More details`, added `Teams interested` right below it, and made the `Number of teams` input empty with a clear label/placeholder instead of `1`.
- **Redesigned `Infographic` (`src/pages/infographic.js`):** Rebuilt with SVG radial KPI gauges, donut charts, cumulative + daily velocity curve from opening date, and benchmark bars matching Overview cards.
- **Project Theme Art (`src/pages/themeArt.js`, `src/styles.css`):** Added animated vector scenes per competition theme (swimming fish + ROV for SeaPerch, radar + rover + mine for Minesweepers, combat bot + saw/sparks for Metal Monsters, IoT nodes, Deep Tech neural graph, Fanni gears, etc.; static in `.lite`).

### Verification Run
- `npm test` (`tests/summarize.test.mjs`): **27/27 passed**.
- `node --check` on all `src/lib/*.js` and `src/pages/*.js`: **passed**.
- `npm run build` (`vite build`): not run locally (`node_modules` not installed in local workspace; runs in GitHub Actions on push).

---

## 5. Apps Script Deployment Reminder

Whenever `apps-script/Code.gs` is updated:
1. Copy/push `apps-script/Code.gs` to the Apps Script project (keeping `CLIENT_ID`, `ADMINS`, `GEMINI_KEY`, `DATA_SHEET` Script Properties intact).
2. Deploy a new Web App version (`Execute as: Me`, `Who has access: Anyone`).
3. Ensure `installAutoReply()` trigger is installed if using Contact Us auto-replies.
4. The project has a second file, `apps-script/Session.gs` (version 18, Dec 11 2026). It must stay after `Code.gs`: it adds the `session` action (30-day app session for the web sign-in, key in the `SESSION_KEY` script property, made by the script itself) and wraps `verify_()` without changing it.
5. It also has `apps-script/Orgs.gs` (version 33, Dec 14 2026) loaded after `Code.gs`: it wraps `project_()` and `forUser_()` to normalize GP/STEM university & school names (`OrgMap` tab + built-in rules), compute institution governorate `orgGov`, and expose `orgName`/`orgGov` to Management (`viewer`) accounts without touching `Code.gs`, `verify_()`, or `CLIENT_ID`.

---

## 6. Current Testing Mode & Apps Script Reminder

- **Active Testing Focus (Mac Only):** Build and test locally on Mac (`CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac --publish never`) until the user explicitly says **"طلع ويندز"** / publish Windows, Web, and Android — avoiding unnecessary CI/token runs during test iterations.
- **Apps Script (`apps-script/Code.gs`):** Version 11 deployed — `iot-eg` reads strictly from the `2026-2027` tab (`/2026\s*[-–\/]\s*2027/`) in both the STEM High Schools sheet and GP Graduation Projects sheet, and `hideTests` is enabled by default (excluding any `test` / `تجربة` name or `@gie.xyz` / `@gie.ae` email across team, supervisor, school/org, and email fields). Keep `verify_()` and `CLIENT_ID` intact.

---

## 7. Released in `0.2.7`

- **Removed literal `"PMP"` from UI labels:** Renamed to `"Insights & Next Actions"` and `"Target coverage & outlook"` while preserving scientific methodology and S-curve fairness.
- **Aligned & Balanced Cards (`Overview` & `More details`):**
  - Flex-aligned `.qcard` bottoms so all `"Insights & Next Actions"` dropdowns sit on the same baseline; made `.top` opaque/blurred so scrolled `.tabs` never bleed behind it.
  - Balanced 2-column `.details-grid` across all projects (no orphaned square cards next to empty space); moved **Kits** up in Robotics; redesigned **Income** card (`inc-hero` with avg/team and exchange rate).
- **Organized Settings (`src/pages/settings.js`):** Grouped each project into structured sections (`Sheets & Columns`, `Targets, Dates & Kits`, `Website Messages & Auto-Reply`) with a clean left-aligned Save footer clear of the Voice button.
- **In-App Dark Infographic (`src/pages/infographic.js`):** Renders natively in the dark observatory theme on screen (`IG_SCREEN_CSS`), and exports as a clean high-contrast light A4 PDF (`IG_PDF_CSS`) when emailed.
- **`After filtration` Full Overview + Nudge (`src/pages/project.js`):** Displays the exact Overview metrics/cards computed from approved/filtered teams at the top, followed below by `"What changed after filtration?"` and Drive export; added a temporary animated nudge on the `After filtration` tab when opening `Overview`.
- **Speed & Scalability Overhaul (1,000–20,000 rows × 4–5 projects):**
  - **Backend (`apps-script/Code.gs`):** Added `Utilities.zip` + 90KB chunked caching (`cachePut_`/`cacheGet_`/`cacheDel_`) bypassing the 100KB `CacheService` limit, request-scoped `openSheet_` memoization, fast `getValues()` instead of `getDisplayValues()`, single-attempt fast `gemini_` in `analysis_()` with instant fallback, and `warmAll()` / `installWarmTrigger()`.
  - **Frontend (`api.js`, `intro.js`, `home.js`, `project.js`, `ui.js`, `drawer.js`):** Added persistent `localStorage` SWR cache + background revalidation with live topbar sync pill (`↻ Syncing…` → `✓ Live HH:MM` / `⚠ Offline / stale`), 0ms instant startup on Globe & `Home`, and windowed 120-row `IntersectionObserver` rendering + pre-indexed search in `drawer.js` (handling 20,000 rows without lag).

---

## 8. Released in `0.2.8`

1. **Fix Infographic squished text bug (`.note` CSS collision) + Full Data Analysis Visual Upgrade:**
   - **Root cause found:** Global `.note { width: 170px; }` in `src/styles.css` (intended for the kit tracking input in `drawer.js`) collides with `.ig .note` in `src/pages/infographic.js`, forcing every `Missing / Meaning / Action` block into a 170px column (leaving ~66px for text)!
   - **Fix & Redesign:** Scope `.dw-body .note` cleanly so it never leaks globally; set `.ig .note { width: 100% }`; overhaul the entire `Infographic` tab with clean executive Data Analysis visual design (full-width readable callout/insight bands, crisp typography, balanced 2-column chart cards, clean gauges/donuts/velocity curve, zero cramped text).
2. **Full UI/Visual Polish Audit Across EVERY Page & Tab (`Home`, `Overview`, `After filtration`, `Infographic`, `AI Analysis`, `More details`, `Settings`):**
   - **`Home` (`src/pages/home.js`):** Fix the uneven sandwich layout (`Decisions` wide → 3 narrow cards + empty gap → `Messages` wide) by giving the 3 KPI/status cards a clean 3-column row (`grid-template-columns: repeat(3, minmax(0, 1fr))` on desktop) and full-width sections for `Decisions` and `Messages`, with zero orphaned empty space.
   - **`Overview` & `After filtration` (`src/pages/project.js`):** Balance card spans so partial final rows never leave awkward empty columns.
   - **All projects & all pages/modals:** Audit and visually verify **every single project type** (Robotics: SeaPerch, Minesweepers, Metal Monsters; Ideas w/ GP+STEM: Egypt AI & IoT, Deep Tech; Ideas w/ stages/emirates/single-track: Fanni Mobtaker, UAE AI & IoT, Safe AI Cup, NASA Space Apps, Hackathon UAE, TDRA Camp, Arab FinTech) across **every screen** (`Login`, `Globe`, `Home`, `Overview`, `After filtration`, `Infographic`, `AI Analysis`, `More details`, `Settings`, `Drawers`, `Reply modal`, `Compose modal`) so every layout is balanced, aligned, and visually polished with zero orphaned cards or text wrapping bugs.
   - **Clean `After filtration` tab indicator:** Remove the floating `.tab-nudge` tooltip above `.seg` (which crowds/breaks the tab bar in `0.2.7`) and replace it with a subtle, non-intrusive inline pulse dot or clean highlight inside the button that never shifts or overlaps the bar.
4. **Fix `Loading…` Hang & Real Speed Fix (`src/pages/project.js`, `home.js`, `intro.js`):**
   - **Root cause 1 (wiping server cache on every click):** `intro.js`, `home.js`, and `project.js` in `0.2.7` passed `fresh = true` (`getSummary(true)` / `getProject(id, true)`), which told `Code.gs` to delete `summary` and `proj:<id>` caches on every navigation instead of using the 5-minute warm cache! Fix: normal navigation uses `fresh = false` (fast warm cache `< 0.5s`), and ONLY `↻ Refresh` (`refreshAll()`) passes `fresh = true` to force a full sheet re-read.
   - **Root cause 2 (`Loading…` forever when a project has no sheet yet):** In `project.js`, when `getProject(id)` returns `null` (no sheet linked yet, like `deeptech` before linking), `if (d) ... else emitSync('error')` never called `apply(m, {})`, leaving `#view` stuck on `Loading…` and falsely showing `⚠ Offline / stale`. Fix: distinguish `d === null` (valid empty/unlinked project → render Overview with clear `"Connect sheet in Settings"` prompt and `✓ Live` status) from an actual network/API error (`loadErr`).
   - **Root cause 3 (Heavy Mac Electron rendering + slow `AI Analysis`):**
     - `getAnalysis(id)` didn't use `localStorage` SWR cache and `warmAll()` didn't pre-warm `ai:<id>`, so opening `AI Analysis` waited on a synchronous Gemini HTTP call every session. Fix: add `localStorage` SWR for `ai:<id>` (`peekAnalysis`), pre-warm `analysis_` in `warmAll()`, and render instant deterministic analysis immediately while updating from Gemini asynchronously if needed.
     - Remove GPU-heavy `backdrop-filter: blur(10px)` from sticky `.top` and remove infinite CSS keyframe animations on multiple cards simultaneously (`nsheet-dot` `vpulse`, `.tab-nudge` bounce) so scrolling and switching tabs on macOS Electron is 60fps smooth.
3. **Dual Registration & Dual Filtration Sheets Support for `iot-eg` (`Egypt AI & IoT`) — STEM + GP:**
   - Pre-configure `PRESETS['iot-eg']` (and add `regSheetGp` + `filSheetGp` in `Settings` for `levels: true` projects):
     - **STEM / High Schools (`sheet`):** `https://docs.google.com/spreadsheets/d/1nrKhhC-NO95w2NK32NK0nozjLRQJP3EXLXPiZTv-9iY`
     - **GP / Graduation Projects (`gpSheet`):** `https://docs.google.com/spreadsheets/d/1GPMIcgiKsWZ_Z2qU8fO6AdbAwWtFAJ-2PjMoiueMt9Q`
   - Each sheet feeds its own level (`STEM` vs `GP` cards/targets), and the **sum of both** feeds the main `Total` across `Home`, `Globe`, `Overview`, `Infographic`, and `After filtration`.
   - **Separate Filtration Sheets:** `createFiltrationSheet_()` for dual-sheet projects generates **two dedicated Drive sheets** (one for **STEM** with `Need review to confirm school` / `Non-STEM schools` / `Unrelated ideas` / `Ready after filtration`, and one for **GP** with `Not 2027 GP` / `Unrelated ideas` / `Ready after filtration`) — and both can be linked (`filSheet` for STEM + `filSheetGp` for GP) so the dashboard shows **Before → After** for `STEM`, `GP`, and the combined `Total`!
4. **Website Message Reply Modal (`src/pages/reply.js` + `apps-script/Code.gs`):**
   - **Show incoming message preview cleanly:** Display the sender's subject & first ~3–4 lines of their message **open by default** inside a clean bounded card; if the message is longer, show a **`Read more ▾`** toggle/arrow that smoothly expands it inside a max-height scrollable box (`Show less ▴`) so long messages never break the modal layout.
   - **Fast AI Reply Drafts + Clear Approve/Edit UX:** Call `gemini_(prompt, true, true)` (single fast attempt, no multi-retry sleep) in `draftReply_()`, cache drafts by message ID, and provide an instant template fallback if Gemini is busy; display the AI's suggested reply cleanly with clear **"Use suggested reply"** / **"Edit"** actions so the user never stares at an empty box waiting.
   - **Reliable Email Sending FROM Competition Email, CC, Green "Sent" Feedback & Replied Count Sync:**
     - **Requirement:** Replies MUST **always** be sent **from** the competition's `replyFrom` email (never silently falling back to personal Gmail), with `replyCc` in CC.
     - **Root cause to verify/fix:** In Google Apps Script (`MARSAD Backend`), `GmailApp.getAliases()` / `GmailApp.sendEmail()` requires `https://mail.google.com/` to be authorized interactively from the Apps Script editor (a Web App POST cannot trigger the OAuth consent prompt). If `GmailApp` wasn't authorized yet (or `replyFrom` isn't matched), `sendReply_()` fails before `GmailApp.sendEmail()` and `markMsg_()`. Meanwhile `reply.js` showed errors in an unstyled `#rp-st` span and closed without a green confirmation banner.
     - **Fix:** (1) During Apps Script deployment for `0.2.8`, verify `appsscript.json` includes `https://mail.google.com/` and run a quick authorization check function in the editor so `GmailApp` is 100% authorized. (2) Keep `from: c.from` strict as requested — check both `GmailApp.getAliases()` and `Session.getEffectiveUser().getEmail()`, and if `c.from` is genuinely not configured in Gmail, return a clear error telling the user to add it in Gmail → Send mail as. (3) Always pass `opt.cc` (`replyCc` from Settings, plus verify CC delivery for both manual & auto-replies) and display `From`, `To`, and `CC` in the green **✓ Sent** confirmation in `reply.js`, and a bold red error banner if sending fails, plus immediately sync `replied`/`waiting` counts in both the drawer and dashboard.


---

## 10. Released in `0.2.10`

### Backend (`apps-script/Code.gs`) — `verify_()` and `CLIENT_ID` untouched
1. **Universal Uniform Row Heights on All Filtration Tabs (`styleTableBatch_`, `flatCell_`):**
   - Flattens `\r?\n+` in table cells (`flatCell_`) + `WrapStrategy.CLIP` + `SpreadsheetApp.flush()` before `sh.setRowHeights(2, numRows, 36)` so long multi-line descriptions never stretch row heights on any tab or project (laptop or mobile).
2. **`Who should we call?` (`Registered, but team names not added yet`) Rule:**
   - Keeps the 4 robotics projects (`seaperch-na`, `seaperch-asia`, `minesweepers`, `metal-monsters`) on their strict `Members` tab check.
   - All other projects (where member names/info are inside the registration form itself) automatically mark `withMembers = true` when member fields are present on the row.
3. **AI Reply Drafts (`gemini_`, `draftReply_`) & Strict `From` / `CC` Error Clarity (`sendReply_`):**
   - `gemini_` now uses the fallback chain (`gemini-2.5-flash` → `gemini-2.0-flash` → `gemini-flash-latest`) even in `fast` mode, and `draftReply_` never caches fallback errors in `CacheService`.
   - `sendReply_` returns the exact backend Gmail address (`Session.getEffectiveUser().getEmail()`) and exact Gmail "Send mail as" setup steps if a custom project `replyFrom` (e.g. `seaperch-asia`) is not yet added as an alias.
4. **Owner-Only Settings (`roles_`, `saveSettings_`):**
   - Added `user.owner` (matches `PRIMARY_ADMIN` or `Session.getEffectiveUser().getEmail()`, falling back to `ahmed.emad@gie.xyz` / first `ADMINS` entry when `doPost` returns empty effective user); only the primary owner in `admin` view can see/save Settings. (Deployed as **Apps Script Version 14**).

### Frontend (`src/pages/voice.js`, `src/pages/ui.js`, `src/pages/settings.js`)
1. **Full-Data Voice Assistant + Custom Email Sending (`src/pages/voice.js`):**
   - `project_numbers` now returns complete data across **all tabs**: `GP` vs `STEM`, `girls_count` / `girls_percent`, **all** governorates + `Needs review`, `after_filtration` & `filtration_reasons` (duplicates, non-STEM, school review, not 2027 GP, idea-check flags), `kits_by_type`, `kits_shipping`, `pipeline`, `interested`, `questions` (today/week/waiting/replied/auto), `income`, `pending`, and `hidden_tests`.
   - Added **`send_email`** Voice tool so users can send a custom email to any email address or contact name directly by voice (with confirmation card).
2. **Owner-Only Settings UI (`src/pages/ui.js`, `src/pages/settings.js`):**
   - `Settings` link (`#nav-set`) and `#/settings` route are hidden/blocked for everyone except the primary owner (`m.owner`).

### Backend hotfixes after `0.2.10` (Dec 9, 2026 — `Code.gs` only, no app version bump)
1. **`7a51737` (14:36) — owner fallback:** `roles_()` no longer relies only on `Session.getEffectiveUser().getEmail()` (it comes back empty inside Web App `doPost`), so the owner was not recognised and Settings stayed hidden. `user.owner` is now computed **after** the `viewAs` switch and requires `user.admin`.
2. **`5245a22` (14:44) — final owner rule (current code):**
   ```js
   user.owner = user.admin && (primary ? em === primary
                                       : (em === eff || em === firstAdmin || /^ahmed\.?emad@/i.test(em)));
   ```
   - `PRIMARY_ADMIN` Script Property set → only that email is owner.
   - Not set → owner = effective user, OR first email in `ADMINS`, OR any `ahmed.emad@` / `ahmedemad@` address.
   - Owner is never true while a super admin is viewing as Management / Team.
3. **Deployment status:** Must be pasted into `MARSAD Backend` and deployed as a **new Web App version** (after Version 14). Record the live version number here once deployed. `verify_()` and `CLIENT_ID` untouched.
4. **Bug fixed (Dec 9) — Settings disappeared for Ahmed (super admin):**
   - **Cause:** `roles_()` computed `user.owner` correctly, but the `me` action never returned `owner`, so the app always saw `m.owner === undefined` and hid `Settings` (`ui.js`) / redirected away from `#/settings` (`settings.js`).
   - **Fix:** `Code.gs` `case 'me'` now returns `owner: !!user.owner`. Frontend (`ui.js`, `settings.js`): `canSet = m.owner ?? (m.superAdmin && m.view === 'admin')`, so Settings shows only for the super admin in the Super admin view, even with an older backend. Hidden in Management / Team view and for everyone else.
   - The backend line alone fixes the installed `0.2.10` app (no rebuild needed) once Apps Script is redeployed.
5. **Filtration sheet — Update never brings back deleted data (Dec 9, not released yet):**
   - **Rule (Ahmed):** coordinators filter by **deleting rows** in `After filtration - GP` / `After filtration - STEM` (or `After filtration`). MARSAD numbers are read directly from those tabs as edited. Unticking `Approved?` does **not** change numbers (by design) — the `Approved?` header has a note saying so, and the `Summary` tab shows three "How to filter" tips.
   - **`Code.gs`:** hidden tab `_MARSAD memory` (`FIL_META`) remembers every team key (`filKey_` = track | team name | first email) and every tab the sheet has held. **Update** (`createFiltrationSheet_` with `update`) is append-only: rows or tabs the coordinator deleted never come back, edited cells are never rewritten, only teams never seen before are added under existing rows (`appendFilRows_`, matched by column name, keeps the coordinator's filter). `Summary` → `After filtration (Ready)` = live row count of the Ready tabs; other Summary rows are recomputed from the registration sheet. Response has `added` (new Ready teams).
   - **Older sheets with no memory tab:** rows in the sheet now + every team registered before the day of the last Generate/Update (Summary "Generated" time, else file creation date) count as seen.
   - **Generate while a sheet exists:** backend returns `{ exists: true, url }` unless `force: true`. App shows a warning: *Open sheet* / *Update same sheet* / *Generate anyway* (`src/pages/project.js`, `.fil-warn` in `styles.css`). The installed `0.2.10` app shows that message in place of the sheet title and cannot force a new sheet until the next release.
   - **Dashboard "Duplicates removed" / "Test registrations hidden"** are computed live from the main registration sheet, so deleting rows in the Duplicates tabs does not change them.
   - Checked with an offline simulation (generate → delete row + tab → generate again → update ×2 → generate anyway → old sheet without memory).
6. **"Are we speeding up?" rebuilt so a manager reads it at a glance (Dec 9, not released yet) — `src/pages/project.js` (`speedOf`, `daily`), `src/lib/insight.js`, `src/styles.css`:**
   - Headline answer first: *Yes, speeding up (+x%)* / *No, slowing down (−x%)* / *Same pace* / *Too early to tell*, then one line "Yesterday: 15 teams · the day before: 8" (or last N vs previous N full days, N ≤ 7). **Today is shown but never compared** (still counting). Best day + today so far underneath.
   - Every bar has its number on top and a date under it; best day highlighted; today is a hatched bar with a legend. Old "Up +28 (0%) vs prior 7 days · Active Window" removed.
   - After filtration version renamed **"Are approvals coming faster?"** with a correct description.
   - `phase` no longer says "Active Window" when no dates are set ("Registration open"); coverage card asks for the closing date instead. Speed insight says "too soon for week-on-week" in the first 14 days.
8. **Egypt AI & IoT (`iot-eg`) registration opened on 6 Dec 2026** — set as `dates.opens: '2026-12-06'` in `src/data/projects.js` (speed chart, per-day average and week comparisons start from it). Closing date not known yet.
7. **Voice button is now a small turning dot globe (`src/pages/voiceGlobe.js`, `.v-globe` in `styles.css`):** same land mask as the intro (Africa / Middle East in front), purple at rest, green + faster turn + ring pulse while listening, "Talk to MARSAD" tooltip on hover, static with reduced motion / lite mode, pauses when the window is hidden. Pages get 120px bottom padding so the globe never covers the last card.
9. **Girls AND boys everywhere (Dec 9, Ahmed's rule: never girls only):** backend counts `boys` / `boysPct` (male|boy|ذكر|ولد) next to girls, per team too (`lists.teams[].boys`); summary carries `boysPct`. Overview / After filtration card is now **"Girls and boys"** (two % + counts, split bar, members with no gender shown apart); "What changed after filtration?" has a **Boys** block beside Girls; Infographic KPI, gauge and donut, the PDF report and Voice (`boys_count`, `boys_percent`) all show both. Older backend data: boys = members − girls as a fallback. Test added (`boys counted too`).
10. **Home:** a live project with no sheet shows "—  Registration sheet not connected yet" (not 0) and is listed as "sheet not connected" in *Which projects are behind?* (never "push registration" advice). **Decisions this week** is real now (`decisionsOf` in `home.js`): up to 3 actions, most urgent first — waiting website messages, unpaid robotics teams, pace too slow for the closing date, a weekly drop, a sheet not connected, girls/boys imbalance.
11. **Layout fixes:** Live-now cards fill the row (`auto-fit`); "What changed" blocks use 3 or 4 columns with the last block stretched (`baCols`/`baFill`); list rows no longer let the number run into the label ("Cleaned & Flagged"); clickable rows in Data checks line up with the others; empty "What are teams building?" card hidden until idea labels exist; every target bar has a small key (yellow = low end, white = high end, grey = last year).
12. **Voice:** robotics projects answer "no filtration stage" instead of "0 passed filtration". **Gemini:** reply drafts give up after ~12 s in total (template shows), and a 4xx (bad key/request) stops retrying.
13. **Project logos can be uploaded in Settings (owner only) — and every upload is forced into the same look:** `src/lib/logos.js` `shapeLogo()` checks type (PNG/JPG/WebP/SVG ≤ 5 MB) → removes a white background (flood fill from the edges) → refuses a dark/coloured background, a photo/screenshot, a logo under 240 px, one thinner than 6:1 / 1:3, or a white/very light logo → trims the margin → fits it into a 400×400 transparent PNG with the same visual weight as the built-in logos. Settings shows the checks (✓/✕) and a preview in the real tiles (project page, globe chip, menus) before **Save this logo for everyone**; **Use the original logo** resets it. Backend `setLogo` / `logos` keep the PNG in **MARSAD — Data → Logos** (split over cells of 45,000 chars; no Drive permission needed), cached 6 h. The app keeps the logos on the device (`marsad.logos.v1`) and every `<img data-logo>` (intro chips, globe card, Home, project header, project switcher, Settings) updates without a reload.
14. **Theme polish:** "Insights & Next Actions" is now a quiet line under each card (opens into the box as before); logo tiles are a softer off-white with a fine inner edge; Egypt AI & IoT accent moved from stock blue (#3D8BFF) to a blue-violet (#5B7BF5) that sits with the brand purple.

### 0.2.11 deployment
- Apps Script: paste `apps-script/Code.gs` into **MARSAD Backend** and deploy a **new version** of the same web app (Execute as: Me · Anyone). `verify_()` and `CLIENT_ID` untouched. The `Logos` tab is created on the first upload.
- Windows builds through `.github/workflows/release.yml` on the version bump; Mac is built on Ahmed's Mac.

---

## 24. Send email + National ID correction — released in `0.2.24` (Dec 22, on Ahmed's go)
Built Dec 22. `More details → Who should we call? → National ID wrong or missing` has `Send email` and an `Email status` column (Not sent / Waiting / Fixed ✓).
- **`apps-script/IdFix.gs`** (new, in the MARSAD Backend, after Code.gs): log tab `IdFix` in MARSAD — Data, private link per person, writes the number in the filtration sheet (green row + note), `National ID review` tab. Wraps `doPost`, `project_`, `createFiltrationSheet_`. `verify_()` / `CLIENT_ID` / `Session.gs` untouched. `Code.gs`: one field added (`supervisorEmail` in `dataIssues_`).
- **`apps-script/idfix-page/`** (new, a SEPARATE Apps Script project with no permissions): the page behind the link. Never serve HTML from the backend project itself: a visitor could then call its public functions (`warmAll`, `setup`…).
- **Live setup:** page project "GIE National ID correction page" (Script Property `BACKEND_URL` = the MARSAD backend); its address is `IDFIX_PAGE` in `IdFix.gs`. "MARSAD TEST - National ID backend copy" and the "MARSAD TEST" sheets hold made-up teams only.
- **Rules agreed with Ahmed:** link address is Google's own (nothing that shows GitHub); no deadline unless the coordinator types one; the link closes after the correction or when the project closes; reminder = same link; nothing is ever deleted; no "checksum" rule (no official one). Same number in the same team is refused, in another team accepted and noted.
- **Dec 22, real test:** works on real Google Sheets. The plain address (`script.google.com/macros/s/ID/exec`) gave Ahmed "unable to open the file" (most likely Google moving it to another signed-in account), while two colleagues opened it. On the same phone both `script.google.com/a/~/macros/s/ID/exec` and `script.google.com/a/gie.xyz/macros/s/ID/exec` opened. So `IDFIX_PAGE` uses the `a/~/` form (students are outside gie.xyz); it is not documented by Google, so the email also says what to do if the page does not open. Nothing goes in the GIE Pulse Firebase project (Ahmed's decision).
- **Checked live (Dec 22):** pressed in the real MARSAD by Ahmed, delivered from his Gmail (redirected to himself), and the link opened.
- Tests: `tests/idfix.test.mjs` (25 checks on an imitation of Google Sheets).

## 23. `0.2.23` — AI analysis speed (branch `claude/ai-analysis-speed-0.2.23`, NOT released until Ahmed says)
Why it was slow: since 0.2.15 (Dec 12) the AI analysis tab dropped the saved analysis whenever the team count changed and called the backend with `fresh = true`, which skips the copy `warmAll` makes every 15 minutes and waits for a new Gemini answer (the page showed "Loading…" meanwhile). During registration the count changes all the time, so nearly every open waited. The model (`gemini-2.5-flash` first, since 0.2.6) did not change.
Fix (page only: `src/pages/project.js` `fillAnalysis` + new `updateAnalysis`, `src/lib/api.js` `getAnalysis(id, fresh, reload)`, one `.ai-upd` style): the saved analysis stays on screen with the line "Updating the analysis for the new numbers…" (Ahmed asked for it), and the backend is asked with `fresh = false` (ready copy if `warmAll` made it, otherwise written now). The line goes when the new one arrives, when the backend fails (saved one stays), or after 90 s. One try per team count (no loop). ↻ Regenerate still forces a new one and wins over a background update. Backend, model, thinking, replies, org names, voice: untouched. No Apps Script deployment needed.
Checked: `npm test` all ok, `vite build` ok, harness over the extracted page code (same numbers → instant, no call; count changed → old + line, `fresh:false`; redraw while waiting → no 2nd call; new replaces old; backend error → old stays, line gone, no retry; answer with other numbers → no loop; nothing saved → Loading then analysis; Regenerate wins; slow backend → line hidden after the timer, late answer still shown).

## 22. Released in `0.2.22` (Dec 21, on Ahmed's go «١ وخلاص واعمل ال ٣٣ تعديل»)
Wording review for management (his manager studied PMP and data analysis) — the 33 points of the review doc (https://claude.ai/artifact/Xp6u3tTtnHaXs1NB6QAq1U), plus clean logos. Nothing else changed.
1. **Words (src):** "Variance", "milestone", "S-curve", "on track", "Peak Surge Window…" removed; phase = "Early/Middle/Final stage · day X of Y" (`metrics().phase`). Speed / coverage / level / target / filtration notes reworded (`NOTES` in `insight.js`); girls/boys ratio now "About N girls for every 10 boys" (was rounded to "1 for every 1"). Insights box labels "Gap · What it means · Next step". Card titles are questions ("How close is the total to the target?", "How many girls and boys joined?", "When did the approved teams register?", "How many teams reach each stage?", "Which category has the most teams?"). GP/STEM = "Track" everywhere, robotics classes = "Category". No last-year final result anywhere (Total target "we exceeded it" line and Infographic "exceeded the target" removed). Home: no "fewer", "Every open project has at least half of its target". Infographic: no "yr/7d" abbreviations, "Best day: N teams (date)", robotics daily question "How many paid teams join each day?", "need review" plural, top-10 takeaway as % (`orgs.js`). AI tab headings: Strengths · Season facts · Room to grow · Next steps · How to grow. After filtration labels in plain words.
2. **Backend (`apps-script/Code.gs` `reportHtml_`, `apps-script/Analysis.gs` data engine lines):** emailed overview PDF says "teams" for idea projects and "paid teams" + "registered, not paid yet" for robotics only, "girls · boys" together, "new in the last 7 days", no last-year final count, "By track (GP / STEM)" / "By category"; details PDF "Category", "Paid, team members not added yet". Fallback analysis lines say "minimum target" and "the last 7 days". `verify_()`, `CLIENT_ID`, `Session.gs`, `Orgs.gs` untouched. Needs an Apps Script deploy (new version) to go live.
3. **Logos (`public/logos/*.png`, `src/styles.css`):** every built-in project logo reshaped exactly like a Settings upload (`shapeLogo`): white/paper background removed, trimmed, 400×400 transparent with the same visual weight. New Hackathon UAE logo (Ahmed sent it Dec 21) in `hack.png`. Fanni Mobtaker's photo-of-a-sticker cleaned to the sticker only. CSS treats `logos/…` like uploaded logos (`.logo`, `#card .pl`, `.pin`, menus, Settings tile); loader orbit logos 96%. `giew.png` untouched.

## 21. Released in `0.2.21` (Dec 14, on Ahmed's go «ابداء نفذ دايركت .. وارفع علي جيت هب الماك والويب اب يلا»)
1. **Top-10 Universities (GP) & Top-10 Schools (STEM) charts (`src/lib/orgs.js`, `src/pages/project.js`, `src/pages/infographic.js`, `src/styles.css`, `apps-script/Code.gs`):**
   - Added separate Top-10 horizontal bar charts for GP universities and STEM schools across **Overview** (registration numbers), **After filtration** (approved numbers), and **Infographic** on `iot-eg` and `deeptech`.
   - Each bar shows `Institution Name · Governorate` (where the institution itself sits, never student residence — e.g. `Cairo University → Giza`, `Suez Canal University → Ismailia`, `STEM School Fayoum → Fayoum`, `STEM School Obour → Qalyubia`), count at the end, `+ N more universities/schools · M teams` drill-down to the full sorted list drawer, click-to-filter teams per institution, and a one-line Takeaway.
   - Added Arabic/English/abbreviation name merging (`orgModNorm_` in `apps-script/Orgs.gs` + `normOrg` in `src/lib/orgs.js`) plus one-time AI normalization persisted in `MARSAD — Data → OrgMap` (`orgModResolve_`); `Orgs.gs` wraps `project_()` and `forUser_()` to expose `orgName`/`orgGov` to Management (`viewer`) accounts without PII, deployed live as **Apps Script Version 33** (leaving `Code.gs`, `verify_()`, `CLIENT_ID`, and `Session.gs` untouched).
2. **Infographic visual-first redesign (`src/pages/infographic.js`):**
   - Standardized every card to: question title + compact **`ⓘ`** popover (holding long explanations and `Missing / Meaning / Action` notes) + visual + ONE takeaway line.
   - Upgraded KPI cards and target comparisons to rings, split bars, and side-by-side comparison bars with numbers directly on the visuals instead of multi-line prose; added the two Top-10 GP/STEM charts. All existing numbers and charts preserved; PDF export (`infographicDoc`) hides interactive `ⓘ`/tap controls cleanly.
3. **After filtration `Girls and boys` card layout fix (`src/pages/project.js`):**
   - Set `"Where do teams come from?"` (`cls: 'wide'`) to always span full width so it no longer stretches `"Girls and boys"` vertically when paired beside it in `After filtration`.

## 20. Web only after 0.2.20 (Dec 13, on Ahmed's yes «اه اعمل كده ف مرصاد ونزلهم»; no version bump, desktop stays 0.2.20)
- Why: Ahmed opened MARSAD after 0.2.20 and still saw 0.2.19 (amber high days, old reasons). The web service worker showed the saved page first and only the next open got the new one; Windows installs updates only when the app is fully closed; nothing showed which version was running.
- `public/sw.js` → cache `marsad-web-v3`: the page is network first (saved copy only when offline or no answer in 4 s); assets stay cache first. On activate it deletes older `marsad-web-*` caches and, when it replaced an older copy, reloads open pages once.
- Settings → App shows "MARSAD version X · Web/Windows/Mac/Android · updated <build time>" (`__APP_VERSION__` / `__BUILT_AT__` from `vite.config.js` `define`). The desktop line appears only from the next desktop build.

## 19. Released in `0.2.20` (Dec 13, on Ahmed's go «نزل ع مرصد ونفذ فال ٣ اماكن الي فيهم انفوجراف»)
Frontend only (`src/`); `Code.gs`, `verify_()`, `CLIENT_ID`, `Session.gs` untouched, no Apps Script deployment needed.
- High days in all 3 daily charts (Overview, After filtration, Infographic): bars stay purple, one dashed line at the project's own number, legend "Above the dashed line = a high day: N or more … that day". The 0.2.19 amber bars are gone. Details in §0.4c.
- Reasons place first ("4 of the 14 teams came from Fayoum, 3 of them registered by Ola Bassiouny …"), "usually X%" only with a real baseline.

## 18. Released in `0.2.19` (Dec 13, on Ahmed's go «الاختيار الاول نفذ وارفع ماك وويندز»)
Frontend only (`src/`); `Code.gs`, `verify_()`, `CLIENT_ID`, `Session.gs` untouched, no Apps Script deployment needed.
- The 0.2.18 Overview card "Which day brought the most teams, and why?" is **removed** (Ahmed: his busiest day had 14 teams so it showed nothing, and 10–15 high days in one card would be crowded).
- **Infographic → daily chart:** every day is tappable (the whole column, small bars too) and opens that day's teams; the list's description says whether it was a high day and why (`DRILLS.day` in `project.js`, reasons from `highDays().why(date)`). Days at or above the project's number are **amber**, with the legend "High day (N+ teams a day)". The same tap works on the Overview daily chart. The PDF keeps the colours and hides the "Tap a day" line.
- **Ahmed's numbers** (`HIGH_DAY` / `highDayOf()` in `src/lib/highDays.js`): 10 teams a day for Safe AI Cup, Deep Tech Geeks Egypt, Egypt AI & IoT, UAE AI & IoT Challenge; 3 paid teams a day for SeaPerch North Africa, Minesweepers, Metal Monsters, and SeaPerch West Asia (matched by id `seaperch-wa` or the name; not in `src/data/projects.js` yet). The rest have no number: no amber days, but tapping a day still shows why. A number written in Settings → Targets, Dates → "High day from (teams)" wins.
- Reasons need 3+ teams from one school, supervisor, governorate or track, or 2 that are a quarter of the day. No hour, no posts log, no social reading (Ahmed, Dec 13).

## 17. Released in `0.2.18` (Dec 13, on Ahmed's ask «فين تعديل اكتر يوم ؟! واسبابه !» and «يعني تحدد لينا سبب الزيادة بشكل ادق؟»)
Frontend only (`src/`); `Code.gs`, `verify_()`, `CLIENT_ID`, `Session.gs` untouched, no Apps Script deployment needed.
- New Overview card on the project page (not in the After filtration view): **"Which day brought the most teams, and why?"**. Code: `src/lib/highDays.js` (`highDays(p, data, days, m)`), the card in `src/pages/project.js`, `.hd-*` styles in `src/styles.css`.
- A high day = at least double the project's daily average since opening, and at least 10 teams (3 paid teams for robotics). The card shows the top day (count, × the daily average, a "See the N teams" button that opens that day's list) and a collapsible "Show all high days (k)".
- Reasons are read from that day's teams only, each with its numbers: schools/universities with 3+ teams (2+ for robotics), a supervisor (same email or name) with 3+ teams, one governorate with more than half the day's teams (with its share on the other days), one track at 70%+ and 20+ points above the other days, the "How did you know about us?" answer at 40%+ (only shows if a later backend adds a `source` field to the team records; today it doesn't), the first day of registration, the last 3 days before closing, and a fixed-date day off (labelled "Possible reason"). "Usually" figures are the share on all the other days, so a big day doesn't lift its own baseline.
- When nothing stands out, it says the teams came from many places. Viewers (no school/supervisor in their data) still see the governorate and track reasons.
- No registration-hour reason (Ahmed: «الساعه مش هتفرق»), no posts log, no Facebook/Instagram reading.

## 16. Released in `0.2.17` (Dec 13, on Ahmed's go «اعملها كلها … وارفع نسخة»)
Frontend only (`src/`); `Code.gs`, `verify_()`, `CLIENT_ID` untouched, no Apps Script deployment needed.
1. **One "+50" card:** project page keeps "First N days: this year vs last year" (the table with the difference) and drops the "Running total: this year vs last year" chart card; the Infographic keeps the "+50" KPI and drops the "Running total" chart.
2. **Counting from day 1:** the Infographic "How these numbers are counted" line now reads "Days 1–N = every day since registration opened".
3. **No "days 2–8" anywhere:** removed the Infographic KPI "new teams in days 2–8 · last year's days 2–8" (the KPI row is 3 cards when last year exists), the "; days 2–8 of last year's registration" end of the daily chart line, the "Are we speeding up?" Takeaway (days 2–8 vs last year), and the "Last year's days 2–8 brought N more than ours" action in `NOTES.vsLast` (it now always says keep contacting every week).
4. **Orange speed title reworded** in `speedOf()` (`insight.js`), so the Overview, After filtration and the voice all change: "Fewer than the days before (−32%)" → "Last 7 full days added 46 teams (−32% vs the 7 days before)". Same number, same orange colour.

---

## 15. Released in `0.2.16` (Dec 12, on Ahmed's go «نزّل مرصاد»)
Commits cedf070 → this one. Apps Script deployment **version 20** (19 is the rollback). Code.gs pasted whole from this commit.
1. **Auto update every 15 min** (`warmAll`, `WARM_BASE_` 15, brake to 30 after 4 h of runs in a Cairo day). Every run rereads every open project (about 1 s each; a 3000-row × 118-column sheet reads in 2.4 s, measured Dec 12). The filtration update runs only when a registration sheet's row counts changed, and at least hourly (`warmRun_`, `WARM_FIL_` properties). A run stops starting new projects after 4 min. `installWarmTrigger()` also removes the old 10-min `autoUpdateFiltration` trigger (that function now just returns).
2. **Last update line:** "Last update HH:MM · auto, every 15 min" or "· Refresh button" (`LAST_REFRESH_BY`). Loading screen after sign-in (`opening()` in login.js).
3. **Percentages are whole numbers** everywhere (`pct()` in insight.js, capped at 99 below the target); parts that make a whole add to exactly 100 (`split100`, largest remainder; `genderPcts`). Backend girlsPct/boysPct whole too. Counts shown beside shares.
4. **Infographic (analyst review):** no ring gauges or GP/STEM donut (they repeated the bars); target bars on one scale; KPI cards each with a comparison; titles state the takeaway; governorates and filtration full width; PDF gets real colours (no CSS variables); class colours #7C63FF #f47230 #00b894 #d28e05 (colour-blind check passed, no pink/blue).
5. **Overview:** "registered today" card removed (it is in the speed card); coverage card only when there are promised teams; target cards say how many to go. A project with no sheet shows one "No registration sheet linked yet" card, never zeros (Deep Tech now).

---

## 14. Released in `0.2.15` (Dec 12, on Ahmed's go)
Commits b190a5d → this one. Pushing to `main` publishes the web, so push only with the release.
Live: web + Windows from f5d7b9a (Actions 15:10 UTC+0), Mac by hand the same day, Apps Script deployment **version 19** (same `/exec` URL; edited in place, saved code matched the repo Code.gs except the 4 new helper functions sit on one line before `analysis_`). Version 18 is the rollback.
1. **Voice numbers = screen numbers:** `src/lib/voiceFacts.js` builds every number the voice says with the same functions the screens use (`insight.js` exports). Viewer copy carries no names, emails or mobiles. Tested in `tests/voiceFacts.test.mjs`.
2. **Voice email on the web:** if the Gmail permission isn't ready, the card asks for one tap on Send (browsers block the Google popup unless it comes from a tap).
3. **Voice connect:** backend `voiceSession_` now returns `model` from `liveModel_()` (ported from Pulse: newest Live model the key can use, cached 6 h, `GEMINI_LIVE_MODEL` property overrides); the client tries it first. Run `voiceSelfTest()` in the Apps Script editor to see which model it picks.
4. **AI analysis never stale:** cache key `ai3:` includes teams/pending/new/people; the page drops a cached analysis whose team count differs; footer shows the team count.
5. **Test teams:** test-word rule back to the original (the 'tessssst' change in afe2c4a is reverted; Ahmed said leave the test teams as they are).
6. **Speed:** project/settings/voice pages load on demand and are prefetched when idle (first-load JS 348 KB → 160 KB, 30 → 21 files); Google Fonts no longer block the first paint; logos 628 KB → 285 KB.
7. **Release steps:** Apps Script: paste `apps-script/Code.gs` into MARSAD Backend and deploy a new version of the same web app (`verify_()` and `CLIENT_ID` untouched). Run `npm install` and `npm run build` once before the bump (node_modules were not installed in the cloud copy, so the build was not run there). Then bump to 0.2.15 and push.

---

## 13. Released in `0.2.14`
1. **Loading screen** (`loader()` in `ui.js`, static copy in `index.html` so it shows before any script): our project logos orbiting the MARSAD wordmark, "Reading every project, live…", "Designed & built by Ahmed Emad · GIE". CSS only. Replaces the "Loading…" text on Home and project pages.
2. **Faster opening:** backend project + summary caches 420 s, so the 5-minute `warmAll` keeps them always warm; `forget()` keeps the last numbers on disk so a page paints at once and refreshes behind; open projects are prefetched right after Home.
3. AI analysis cache key `ai2:` (old cached analyses that said "Not set" / last year are not served again).
4. Kits plan of idea projects with a filtration sheet = teams **after filtration** only.
5. Wording: "To reach the target: 227 more GP (university) teams and 185 more STEM (school) teams" instead of "GP 227 · STEM 185 to the low end".
6. Phones: infographic rows no longer overflow; the filtration-sheet card says Open sheet · Update · Generate are on the desktop app only.

---

## 12. Released in `0.2.13`

### Backend (`apps-script/Code.gs`) — `verify_()` and `CLIENT_ID` untouched
1. **Missing / wrong data (idea competitions):** `dataIssues_` checks the supervisor and every used member slot: **national ID** (`nidProblem_`: empty, not 14 digits, letters, repeated digits, first digit not 2/3, birth date inside not real or in the future, governorate code not real; Arabic digits accepted), **name** (`nameProblem_`: empty or under 3 names; English name, else Arabic), **email** (`emailProblem_`). One row per person: team, who, name, problems, their mobile, supervisor + supervisor mobile, school/university, level. `project.dataIssues` = counts; `lists.issues` = rows (team only — management never gets them).
2. **`exportSheet` action:** any list from the app → a new Google Sheet on the Drive of the person who pressed (owner = them).
3. **Kits plan:** `Shipped` + `Shipped on` columns (header of an old KitPlan tab is extended on the next save).
4. Teams of level projects: `track` = GP / STEM (was "Not set"); `org` also reads University/Institution (GP rows were empty); `byTrack` = levels.
5. AI fallback analysis: no "last year's cohort" line.

### Frontend
6. **Who should we call?** (ideas) → "Missing or wrong data": National ID / Name / Email / All, each opens the people with their mobile and the supervisor's mobile; **Save as Google Sheet**, Send by email, Copy mobiles. "Team names not added" line is robotics only.
7. Kits plan (ideas): **Kit shipped?** tick + date, "Save as Google Sheet". "Kit type unknown" only for robotics in Data checks.
8. Lists: "Level (GP / STEM)" and "School / university" columns for idea projects.
9. Overview (ideas with a target range): "Target coverage & outlook" (repeated Total target) → **How many passed filtration?**
10. After filtration: **How many teams passed in each governorate?** ("7 of 8 passed · 88%", bar = that governorate's pass rate).
11. Infographic: "All teams vs target · 37 of 450 (target low end)" with a plain key; **Teams per day** chart with each day's number and date under its bar and "37 total" on the line; governorates "8 teams · GP 2 · STEM 6"; no last-year sentence in the notes.
12. "Are we speeding up?" says "No teams yet" when nobody registered.

---

## 11. Released in `0.2.12`

### Backend (`apps-script/Code.gs`) — `verify_()` and `CLIENT_ID` untouched
1. **Automatic update of the filtration sheet:** `autoUpdateFiltration()` runs every 10 minutes (install once: run `installAutoUpdate()` in the editor). For every open project with a generated filtration sheet it adds **new registrations only** (same append-only Update: deleted rows/tabs never come back, edited cells never rewritten). It never creates a sheet and skips sheets without MARSAD's memory. A script lock keeps it and a manual Generate/Update from writing at the same time. Project + summary caches are cleared when rows are added; caches are now 120 s (was 300 s); Generate/Update clear them too.
2. **Summary = first page, always:** rebuilt (and moved back to first) on Generate/Update, or when deleted. English + Arabic "Before you start" box (filter in this sheet only, never a copy · delete the whole row to remove a team · changes are kept · never delete/rename the After filtration tabs · don't change team name / supervisor email / first member email), then the numbers, "How MARSAD reads the numbers", and "How we filter" (`filterRulesOf_`). No gridlines, fixed widths, grey tab.
3. **Sheet layout:** `Approved?` column removed. `Review Flag` → **MARSAD check** (empty unless something needs a look; idea wording per project via `PRESETS[].ideaLabel`: AI / IoT · AI / Deep Tech · AI / smart tech). **Team Name first and frozen**, then school/university, faculty, governorate, supervisor, members count, idea EN/AR, members, and "how did you know us" questions last (`orderFilHeaders_`). National IDs kept. Tab colours: green After filtration, red Duplicates, amber review tabs. `appendFilRows_` understands old sheets (`Review Flag`/`Approved?`).
4. The memory tab is **protected** (only the script owner can edit) and is not mentioned anywhere.
5. `summary` now also returns `approved`, `toCheck` (matching review + not found) and `ideaToCheck` for Home; `project` returns `ideaToCheck`.

### Frontend
6. **Live without Refresh:** Home and project pages read again quietly every 2 minutes (backend cache, never blocks; skipped while a list, the email box or a Generate is open, and only redraws when a number changed). After Generate/Update the page reads the new sheet by itself. After filtration shows "Read from the sheet at HH:MM".
7. **How we filter** card in After filtration (with counts). **Governorates as Total + GP + STEM** (`govTable`) in Overview, After filtration (now also there) and the Infographic (stacked GP/STEM bars).
8. Home card renamed **This week's focus** — "Top 3 actions from the live numbers": waiting messages, unpaid teams, ideas to check, teams to check by hand, a track far behind its target, a weekly drop, sheet not connected, girls/boys balance. No closing-date pace rule.
9. **PDF overview** (`report.js`): `<!DOCTYPE html>` (tables no longer oversized), KPI tiles in one row incl. "after filtration", GP · STEM line, This week's focus per project, governorates with Total/GP/STEM, uploaded logo in the project line.
10. **Web app for phones:** same design; ☰ menu on phones, scrollable tabs, compact header, smaller voice globe; phones skip the heavy globe intro and open Home; Settings and Generate hidden on phones. PWA manifest + icons (Add to Home Screen). Web sign-in = Google button in the browser (`VITE_GOOGLE_CLIENT_ID`), backend from `secrets.BACKEND_URL`; when the 1-hour Google sign-in ends the app goes to sign-in, which signs in again by itself (`auto_select`).

### 0.2.12 deployment
- Apps Script: paste `Code.gs`, deploy a **new version** of the same web app, then run `installAutoUpdate()` once (and keep `installWarmTrigger()`).
- Web: GitHub Pages (source: GitHub Actions). The web OAuth client's authorised JavaScript origin must include `https://ahmedemad-ui.github.io`.
- Regenerate the Egypt AI & IoT filtration sheet once ("Generate anyway") to get the new layout.

---

## 9. Released in `0.2.9`

### Frontend (`src/intro/*`, `src/pages/*`, `src/lib/*`, `src/styles.css`)
1. **Intro Freeze Fix (`src/intro/intro.js`, `src/pages/intro.js`) — visual look unchanged:**
   - Incremental `stepDots(600)` calculation for the 16,000-dot Fibonacci sphere + `LAND` check during the `MARSAD` word phase (`T_WORD`).
   - Protected `frame(t)` with `try/catch`, `alive` flag, `Math.max(0, ...)` time clamp, and `requestAnimationFrame` scheduled at the start of `frame`.
   - Guarded `size()` against redundant `canvas.width/height` resets and applied `document.body.classList.add('immersive')` before `startIntro(...)`.
2. **Governorates `Needs review` Drawer (`src/pages/project.js`, `src/lib/api.js`, `src/styles.css`):**
   - Shows **Track (`GP` / `STEM`)** badge and **Sheet gov** (original raw value or `(empty)`).
   - Added inline **Set governorate** selector (with smart domain/org/raw text suggestion) + **Save** button calling `setGov` (`MARSAD — Data → GovOverrides`) and updating counts immediately.
3. **`After filtration` Direct Open, Update/New & Balanced Grids (`src/pages/project.js`, `src/styles.css`):**
   - Added direct **`Open sheet after filtration`** button alongside **`Update same sheet`** and **`Generate new sheet`**.
   - Removed duplicate `Where do teams come from?` from `After filtration` so **`Which governorates kept their teams?`** is the single governorate comparison card there; updated `.ba-grid` (`auto-fit`) for balanced card rows.

### Backend (`apps-script/Code.gs`) — `verify_()` and `CLIENT_ID` untouched
1. **Unified, Fast, Mobile+Laptop-Friendly Filtration Sheet (`createFiltrationSheet_`):**
   - Generates **one unified Google Sheet** even for dual-sheet / `levels: true` projects (`iot-eg`, `deeptech`).
   - **Tab 1 (`Summary`):** Executive numbers table (`Registered`, `Tests excluded`, `Duplicates removed`, `Unique`, `Removed per reason`, `After filtration (Ready)`, `Soft-flagged in Ready`) for `GP`, `STEM`, and `Total`.
   - **Separate GP & STEM tabs:** `After filtration - GP`, `After filtration - STEM`, `Duplicates - GP`, `Duplicates - STEM`, `School Review - STEM`, `Non-STEM - STEM`, `Not 2027 GP` (with explicit `Removal Reason` column on all issue tabs).
   - **Clean columns:** Strips `Date`, `Time`, `User IP` / `IP Address` / `Submission ID` so tables start cleanly from **`School Name`** / University.
   - **Non-blocking AI Idea Check:** Unclear AI/Deep Tech ideas are **no longer excluded** from `After filtration` — they remain in `Ready` with a soft amber highlight (`#FEF3C7`) and `Review Flag = "Check idea relevance"`.
   - **Fast Batch Formatting & Mobile Dark-Mode Safe:** Explicit light backgrounds + dark `#0F172A` text, `#1E1B4B` bold headers, frozen header row, auto-filters, borders, `WrapStrategy.CLIP`, uniform `34px` row heights, and semantic column widths.
   - **Direct Ownership & Update Support:** Transfers ownership to requester (`DriveApp.getFileById(...).setOwner(user.email)` with `addEditor` fallback), and preserves reviewer `Approved?` / `Notes` when updating the same sheet.
2. **`Deep Tech Geeks Egypt` (`deeptech`) Parity:** Matches `iot-eg` (`2026-2027` tab regex with single-tab fallback in `readTab_`, full dual/level filtration support).
3. **Governorate Overrides (`setGov_`, `applyGovOverrides_`):** Persists manual governorate fixes in `MARSAD — Data → GovOverrides`.
4. **Live Backend (`apps-script/Code.gs`):** Deployed live as **Version 12** in `MARSAD Backend` (Dec 9, 2026) — includes `iot-eg` `2026-2027` tab filter (`32cd0af`), `hideTests` default (`2539003`), unified filtration sheet export, `setGov_`, and `deeptech` parity (`verify_()` and `CLIENT_ID` intact).
5. **Published Releases (`v0.2.9`):** Both `MARSAD-Setup.exe` (Windows) and `MARSAD-mac.dmg` (Mac) are live on `ahmedemad-ui/MARSAD-downloads` under tag `v0.2.9`.

## Dec 25 — backend Version 41 (rollback 40)
- New file `apps-script/Status.gs` (wraps `onlyOpen_`, used only by `summary`): each project in the summary answer has `status` (live / soon / closed / done) and `opens`, same rules as `src/lib/status.js`; defaults copy `src/data/projects.js` (keep both in step). For GIE Pulse's numbers page.
- New file `apps-script/Hidden.gs` (wraps `isTest_`): rows hidden in MARSAD only (Ahmed: hide, never delete from the sheet). The real list is only in the live file (it holds registrants' details; this repo is public): Deep Tech's 15 trial rows of 23-24 Dec. Checked live: Deep Tech 12 → 2 real GP teams, "Test registrations hidden 15".
- Deep Tech filtration sheet generated from the app (After filtration tab): 2 of 2 passed.
- Live file order must stay: Code, Session, Analysis, Orgs, IdFix, Startup, Rules, Nasa, Filter, TeamsData, Status, Hidden. Never press the A-Z sort in the editor (it reorders and saves; Rules must load after Code).

## Dec 25 — backend Version 43 (rollback 41)
- `lastYearCount_` split out of `lastYearLive_` (Code.gs). Rules.gs: a project whose settings (or preset) have `lastSheet` reads last season from that workbook, one tab per level (GP / schools), Contact Us skipped. Test: tests/lastsheet.test.mjs.
- Deep Tech's 2026 workbook (Ahmed's link, Dec 25) is NOT linked yet: it holds 107 registrations (59 GP + 48 schools, Jan–Nov 2026) while Essam's "All Phases numbers" says 473 (245 + 228). Waiting for Ahmed to say which source is right before linking (Settings → Last-year sheet link).
- Version 42 (12:52) had the link in the preset for one minute; 43 removed it.
- Web (main 085496f): reading actions (summary, project, analysis, me, logos) are asked again twice (after 5 s and 15 s) when the connection drops, because Refresh data can take ~1 minute while the server reads every sheet.

## Dec 25 — fast Refresh data (backend Version 49, rollback 43)
- Before: the button filtered every open project, then emptied every saved copy, so the next load reread every project,
  closed ones included (1–2 min); phones showed "Load failed".
- Backend `refreshAll_` → `refreshRun_('button')` (Status.gs): filtration only for a project whose registration row counts
  changed since its last filtration (same WARM_FIL_ property as warmRun_; skipped if the auto refresh holds the lock), then
  `project_(id, true)` for open projects, and each one's line is written straight into the saved Home copy (`homeLine_`,
  same fields as summary_), other lines untouched. Measured 27.8 s from the editor (was 58–78 s). Nothing is emptied.
- Web `refreshAll()` (src/lib/api.js): numbers stay on screen; waits up to 40 s for the answer; if late or lost, no error:
  asks `summary` every 5 s (up to 3 min) until `lastRefresh` is newer than the press, then redraws.
- Versions 44–48 were steps on the way (fingerprints, background trigger); `refreshFilterBg` only remains for a stray trigger.

## Dec 25 night — Deep Tech after filtration (backend Version 50, rollback 49)
- Deep Tech's Settings held the filtration sheet only as `filSheet` (STEM) with `filTab` "After filtration - STEM", which does not
  exist yet (no school registered), and no `filSheetGp` → `filtered` null → "What changed after filtration?", infographic and
  after-filtration numbers empty. Status.gs now wraps `config_`: if `filSheet` is set, `filSheetGp` is empty and `filTabGp` differs
  from `filTab`, the GP tab is read from the same sheet (as Egypt AI & IoT, where both point to one sheet). Checked: Deep Tech
  matching sure 5 of 6 teams, ideaToCheck 1.
- Same night (web, commit below): Deep Tech `labels` = Egypt AI & IoT list (note: no card uses `labels` yet, in either project);
  "1 team / N teams" wording in the first-N-days sentences (home, project, infographic, last-year chart, insight);
  "STEM pass rate" says "No school teams yet" instead of "—%". Backend Status.gs `sameOrgName_` (one university typed two
  ways) is saved in HEAD only; deploy a new version to make the web app use it.

## Dec 26 — backend V51 + V52, infographic order and colours (rollback 50)
- V51: `sameOrgName_` in Status.gs (one university written two ways counts once, Deep Tech + Egypt AI & IoT).
- V52: new file `Wording.gs` (loads last): harsh-word filter adds only/fewer/slow/risk; data-engine analysis drops "% of the target" when a first-N-days comparison exists, drops "N more teams are needed", says "Last season brought N teams in total" instead of "Last year closed at".
- Web: infographic in every project = round charts first, then the day chart, then the horizontal bars (top days, target, last year, places, universities/schools); one colour per bar chart (violet), Registered violet, last year light violet, no grey. Overview: universities and schools bars both violet.
- Web: saved copy older than 20 min is faded with "Updating the numbers…"; unpaid line has no "+"; season total says robotics count paid teams; voice facts compare first N days, not half the target.
- Live editing now works from the cloud browser (signed in as ahmed.emad@gie.xyz): typing into Monaco with browser_type (fill) keeps the code as typed.

## Dec 26 (evening) — 0.2.36
- Every card whose body is horizontal bars (`hbars`) is full width (ui.js qcard), and the infographic's universities/schools cards stack one under the other.
- High day threshold per project (lib/highDays.js): Settings number → last season's busiest 10% of days (from `lastYearLive.cum.all`) → fixed HIGH_DAY → double the average. Legend says the basis.
- Home "This week's focus": Management view = `highlightsOf()` (insight.js): one line per open project, this year's first N days vs last year's first N days (non-robotics only; last season's sheet counts all registrations), plus what the team is working on; strongest = most extra teams; no % when last year's base < 10. Team view unchanged (`decisionsOf`).
- "Values one row lower" in his Mac photos = camera angle, not a layout bug (verified on the live page).

## Dec 26 (evening) — Refresh data speed (backend Version 54)
- Cause: Refresh reread the open projects one after another (plus filtration in the same call): 39 s on V52, near the web's 40 s wait, so phones stayed on "Reading sheets and filtering…".
- apps-script/FastRefresh.gs (loads last): filtration of changed projects runs right after in a one-off background trigger (refreshFilterBg); open projects are reread at the same time with UrlFetchApp.fetchAll to the web app's own URL (doPost action "fastOne", guarded by script property FAST_KEY). Falls back to one-by-one by itself.
- Measured on the live web at phone width, 3 presses in a row: 27 s, 16 s, 17 s (server). Rollback: Version 53 (background filtration only) or 52 (original).

## Dec 29 — 0.2.37
- Windows + Mac 0.2.37 built from main (all web fixes incl. approved-card high day). Drive files replaced in place: Windows 15viLvILlgPukwxnMxYN_sHA8DY6xm4k- (122678367 bytes), Mac 1bl_3T1-vRQ3rCTwWAAgBhZUHG6v_FWXM (226876653 bytes). Links in the Dec 21/23 emails to Katatny unchanged.
