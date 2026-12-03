# M A R S A D

**See every project. Decide faster.** — GIE management dashboard for project registrations.

One code base for **web**, **Windows / Mac** (Electron) and **Android** (Capacitor, one build that picks a full or lighter look by the phone's power).

## Run

```bash
npm install
npm run dev          # web, http://localhost:5173
npm run electron     # desktop window
npm run dist:win     # Windows installer → release/
npm run dist:mac     # Mac dmg → release/
npx cap add android  # first time only
npm run android:sync && npm run android:open
```

Without a backend the app runs on **demo numbers** (a "Demo numbers" tag shows in the top bar) and a preview sign-in.

## Structure

```
index.html            entry
src/main.js           routes: #/login · #/ (globe) · #/home · #/p/<id> · #/settings
src/config.js         API_URL + GOOGLE_CLIENT_ID
src/data/projects.js  every project: tracks, targets, last year, fees, dates, theme, globe position
src/intro/            approved intro "Stars → Globe" (canvas)
src/pages/            login, intro, home, project, settings, shared UI
src/lib/              auth (company accounts), api, status (from dates), store, quotes, device (lite mode)
electron/             desktop shell + first-run setup screen (stars fly up, telescope, MARSAD loads, credit Ahmed Emad)
apps-script/          backend (Apps Script web app)
public/logos/         project logos + GIE white logo
```

## Backend (Apps Script)

1. New Apps Script project on Ahmed's account → paste `apps-script/Code.gs` and `appsscript.json`.
2. Script properties: `CLIENT_ID` (OAuth web client id) and `ADMINS` (emails who can change Settings).
   Run `setup()` once — it creates the **MARSAD — Data** sheet (kit shipping log) in your Drive.
3. Deploy → Web app → Execute as **me**, access **Anyone** (every call still checks the company Google token).
4. Put the `/exec` URL in `src/config.js` → `API_URL`, and the client id in `GOOGLE_CLIENT_ID`.
5. Google Cloud (same project as GIE Pulse is fine): enable **Gmail API** and **People API**; on the OAuth consent screen add the scopes
   `gmail.send`, `contacts.readonly`, `contacts.other.readonly`, `directory.readonly` (used only when someone sends a report by email).

## Rules the app follows

- Company accounts only (gie.xyz / gie.ae) — checked again in the backend before any data.
- Phones, ID numbers / photos and IP addresses are dropped in the backend and never reach the app.
- Management tab: every number has a question title, a description line, a takeaway and ⓘ for detail.
- Overview-only people (Settings → Overview only) see the overview and nothing else — the backend strips names, contacts, money and More details for them.
- Robotics: a team has paid when it has an order ID (a 0 amount with a voucher still counts).
- Every number opens the teams behind it; More details lists open with names, mobiles and emails, and kits can be marked as shipped.
- Send by email: one-page PDF of the overview or More details, from the user's own Gmail, with Gmail-style suggestions.
- No money on Home or in the management tab. Robotics only: More details shows fee × paying teams. Ministry teams are added by hand (they are not in the sheet).
- Status comes from the dates (Settings can override). Target = Settings, else agreed target, else last year + 10%.

## Next

- Google sign-in for desktop (system-browser flow; Google sign-in does not run inside `file://`).
- Column mapping per project in Settings (track, gender, governorate / emirate, date).
- AI labels for ideas (Gemini, two passes, "Needs review").
- Voice assistant (same as Pulse Voice) and Send report (one-page PDF via Gmail).
- Accurate world land mask for the globe.
