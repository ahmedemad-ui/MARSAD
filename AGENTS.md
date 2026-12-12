# MARSAD — Project Rules & Agent Instructions

Every AI assistant / editor working on this repository MUST follow these rules strictly:

0. **Change only what Ahmed asked for — never touch anything else** while applying a change (his rule, Dec 12). Read `HANDOFF.md` §0 first: where we stopped, the 4 agreed changes not applied yet, and how releases go to Drive.

1. **Read & Update `HANDOFF.md`:** Before starting any task, read [HANDOFF.md](./HANDOFF.md) to know the exact current version, latest commits, and what has already been implemented. Before finishing any session or push, update [HANDOFF.md](./HANDOFF.md) with every change made and the new version.
2. **Verify Before Re-implementing:** Always inspect the codebase and recent git commits first so you never overwrite or redo features that are already implemented and working.
3. **Edit & Show First — Push Only After Approval:** Make all code edits locally first, run tests (`npm test`), and present a clear summary to the user for review. **Do not commit, bump version, or push to GitHub until the user approves.**
4. **Always Save Everything on GitHub with a Version Bump:**
   - Every modified file (frontend, backend `apps-script/Code.gs`, `HANDOFF.md`, `AGENTS.md`) must be committed and pushed to `main` on GitHub (`ahmedemad-ui/MARSAD`) so any other tool/environment stays in sync.
   - Always check the current `"version"` in `package.json` and bump it to the next version before pushing.
5. **Platforms:** Windows builds on the version bump; Mac is built on GitHub by hand (Actions → Release → Run workflow, "mac" ticked — the repo is public, minutes are free); the web app publishes to GitHub Pages on every push (`pages.yml`). Android stays on hold until Ahmed asks.
6. **Post-Push Release Links:** after a release, check the assets on `ahmedemad-ui/MARSAD-downloads` tag `v<version>` and give the direct links: `…/releases/latest/download/MARSAD-Setup.exe`, `…/releases/latest/download/MARSAD-mac.dmg`, and the web app `https://ahmedemad-ui.github.io/MARSAD/`.
7. **CRITICAL — Auth & GIE Pulse Compatibility:**
   - **NEVER modify `verify_()` in `apps-script/Code.gs`.**
   - **NEVER delete or overwrite `CLIENT_ID` in Google Apps Script `Script Properties`**, because **GIE Pulse** shares/depends on it.
8. **CORE RULE — No lag, ever:** no delay, lag or freeze in opening, navigation, numbers, AI analysis or anything else. Draw from cache first, do heavy work in the background.
9. **Push once per round:** collect every change, show it, and push to GitHub one time after approval.
10. **PMP & Data Analysis Standard:** Management views must reflect scientific PMP & Data Analysis principles and fairly account for late-wave S-curve registration patterns (never penalizing early outreach weeks with unfair linear daily quotas).
