#!/bin/bash
# Builds the Mac version on Ahmed's Mac, for when GitHub has no free Mac machine. Run in Terminal:
#   curl -fsSL https://raw.githubusercontent.com/ahmedemad-ui/MARSAD/main/scripts/build-mac.sh | bash
# Makes ~/Downloads/MARSAD-mac-<version>-<date>/ with the dmg (and the files installed apps need to update themselves).
# The Google sign-in settings are not in this public repo: they are read from the MARSAD app already installed on this Mac.
set -euo pipefail
main() {
  say() { printf '\n==> %s\n' "$1"; }
  stop() { printf '\nSTOPPED: %s\n' "$1"; exit 1; }
  [ "$(uname -s)" = Darwin ] || [ -n "${MARSAD_TEST:-}" ] || stop "This runs on a Mac only."
  W="$(mktemp -d "${TMPDIR:-/tmp}/marsad-build.XXXXXX")"; cd "$W"
  if ! command -v node >/dev/null || [ "$(node -p 'parseInt(process.versions.node)')" -lt 20 ]; then
    say "Getting Node (for this build only)"
    A=x64; [ "$(uname -m)" = arm64 ] && A=arm64
    mkdir node; curl -fsSL "https://nodejs.org/dist/v20.18.1/node-v20.18.1-darwin-$A.tar.gz" | tar xz -C node --strip-components 1
    export PATH="$W/node/bin:$PATH"
  fi
  B="${MARSAD_BRANCH:-main}" # a branch = a trial build for Ahmed only, before anything is released
  say "Getting the latest MARSAD code ($B)"
  mkdir src; curl -fsSL https://github.com/ahmedemad-ui/MARSAD/archive/refs/heads/$B.tar.gz | tar xz -C src --strip-components 1
  cd src; V="$(node -p 'require("./package.json").version')"; echo "Version $V"
  say "Installing the build tools (a few minutes)"
  npm install --no-audit --no-fund --loglevel=error
  say "Reading the sign-in settings from the installed MARSAD"
  APP="${MARSAD_APP:-}"
  for a in /Applications/MARSAD.app "$HOME/Applications/MARSAD.app" "$HOME/Desktop/MARSAD.app" "$HOME/Downloads/MARSAD.app"; do [ -z "$APP" ] && [ -f "$a/Contents/Resources/app.asar" ] && APP="$a"; done
  [ -n "$APP" ] || stop "MARSAD is not installed in Applications on this Mac. Install any earlier version first, then run this again."
  node -e '
    const asar = require("@electron/asar"), fs = require("fs");
    const c = JSON.parse(asar.extractFile(process.argv[1] + "/Contents/Resources/app.asar", "electron/oauth.json").toString());
    if (!c.client_id || !c.client_secret || !/^https:\/\/script\.google\.com\/.+\/exec$/.test(c.backend_url || "")) { console.error("The installed MARSAD has no complete sign-in settings."); process.exit(1); }
    fs.writeFileSync("electron/oauth.json", JSON.stringify(c, null, 2)); console.log("Found.");' "$APP" || stop "Could not read the sign-in settings from $APP."
  npm test >/dev/null || stop "The tests failed."
  [ -z "${MARSAD_TEST:-}" ] || { echo "test run ok"; exit 0; }
  say "Building MARSAD $V (5-10 minutes)"
  CSC_IDENTITY_AUTO_DISCOVERY=false npm run dist -- --mac
  [ -f release/MARSAD-mac.dmg ] || stop "The dmg was not made."
  D="$(date +%F)"; OUT="$HOME/Downloads/MARSAD-mac-$V-$D"; mkdir -p "$OUT"
  cp release/MARSAD-mac.dmg "$OUT/MARSAD-mac-$V-$D.dmg"
  mkdir -p "$OUT/for-github"; for f in MARSAD-mac.dmg MARSAD-mac.dmg.blockmap MARSAD-mac.zip MARSAD-mac.zip.blockmap latest-mac.yml; do [ -f "release/$f" ] && cp "release/$f" "$OUT/for-github/"; done
  cd "$HOME"; rm -rf "$W"
  say "DONE: $OUT/MARSAD-mac-$V-$D.dmg"
  open "$OUT"
}
main "$@"
