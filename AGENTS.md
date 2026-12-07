# MARSAD — Project Rules & Agent Instructions

Every AI assistant / editor working on this repository MUST follow these rules strictly:

1. **Read & Update `HANDOFF.md`:** Before starting any task, read [HANDOFF.md](./HANDOFF.md) to know the exact current version, latest commits, and what has already been implemented. Before finishing any session or push, update [HANDOFF.md](./HANDOFF.md) with every change made and the new version.
2. **Verify Before Re-implementing:** Always inspect the codebase and recent git commits first so you never overwrite or redo features that are already implemented and working.
3. **Edit & Show First — Push Only After Approval:** Make all code edits locally first, run tests (`npm test`), and present a clear summary to the user for review. **Do not commit, bump version, or push to GitHub until the user approves.**
4. **Always Save Everything on GitHub with a Version Bump:**
   - Every modified file (frontend, backend `apps-script/Code.gs`, `HANDOFF.md`, `AGENTS.md`) must be committed and pushed to `main` on GitHub (`ahmedemad-ui/MARSAD`) so any other tool/environment stays in sync.
   - Always check the current `"version"` in `package.json` and bump it to the next version before pushing.
5. **Current Platform Focus — Mac Only Until Approved:** Until the user explicitly says **"طلع ويندز"** (or asks to publish all platforms), build and test **Mac only** locally (`npm run build && CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac --publish never`) instead of triggering Windows/Android/Web releases, to save CI minutes and tokens during testing.
6. **Post-Push Release Links:** When the user asks to release/push a bumped `"version"` in `package.json` to `main`, `.github/workflows/release.yml` builds `MARSAD-Setup.exe` and publishes it to `ahmedemad-ui/MARSAD-downloads` under tag `v<version>`. Monitor the release and provide the Windows (and Android, if available) download links.
7. **CRITICAL — Auth & GIE Pulse Compatibility:**
   - **NEVER modify `verify_()` in `apps-script/Code.gs`.**
   - **NEVER delete or overwrite `CLIENT_ID` in Google Apps Script `Script Properties`**, because **GIE Pulse** shares/depends on it.
8. **PMP & Data Analysis Standard:** Management views must reflect scientific PMP & Data Analysis principles and fairly account for late-wave S-curve registration patterns (never penalizing early outreach weeks with unfair linear daily quotas).
