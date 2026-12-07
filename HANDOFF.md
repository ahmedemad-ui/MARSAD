# MARSAD — Project Handoff & Change Log

> **Purpose:** Single source of truth across tools, editors, and new chat sessions so everyone knows the exact current state, version, rules, and next steps.

---

## 1. Current Version & Sync Status

- **Latest released version on `origin/main`:** `0.2.7`
- **Previous version:** `0.2.6` (commit `c2124f5`)
- **Repository:** `https://github.com/ahmedemad-ui/MARSAD` (`main` branch)
- **Windows Releases Repo:** `https://github.com/ahmedemad-ui/MARSAD-downloads` (built automatically by `.github/workflows/release.yml` when `package.json` `"version"` changes on `main`).
- **Android Status:** Configured via `capacitor.config.json` and `npm run android:sync` / `android:open` in `package.json`. No `android/` folder or automated Android APK workflow exists in `.github/workflows/release.yml` yet.

---

## 2. Critical Constraints (Never Violate)

1. **DO NOT modify `verify_()`** in `apps-script/Code.gs` (lines ~102–127).
2. **DO NOT delete or clear `CLIENT_ID`** in Google Apps Script `Script Properties` (GIE Pulse is linked to it).
3. **Review before Push:** Show changes to the user first; only bump `package.json` version, commit, and push after explicit approval.
4. **Update `HANDOFF.md`** on every change/release so other environments and new chats stay aligned.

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

---

## 6. Current Testing Mode & Apps Script Reminder

- **Active Testing Focus (Mac Only):** Build and test locally on Mac (`CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac --publish never`) until the user explicitly says **"طلع ويندز"** / publish Windows, Web, and Android — avoiding unnecessary CI/token runs during test iterations.
- **Apps Script (`apps-script/Code.gs`):** Paste/deploy the updated `apps-script/Code.gs` to Google Apps Script (keeping `verify_()` and `CLIENT_ID` intact). Run `installWarmTrigger()` once in Apps Script if you want 5-minute background cache warming for 4–5 concurrent projects (1,000–20,000 rows).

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
