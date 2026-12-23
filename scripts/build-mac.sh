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
  export ELECTRON_SKIP_BINARY_DOWNLOAD=1 # fetched below instead, in a way that survives a slow connection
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
  # Electron is big (over 100 MB for each kind of Mac). curl continues where it stopped, and a finished file is kept for the next build.
  E="$(node -p 'require("./node_modules/electron/package.json").version')"; C="$HOME/Library/Caches/marsad-electron"; mkdir -p "$C"
  KINDS="arm64 x64"; ARGS="--mac"; HOST=x64; [ "$(uname -m)" = arm64 ] && HOST=arm64
  [ "$B" = main ] || { KINDS="$HOST"; ARGS="--mac dmg --$HOST"; } # a trial build is for this Mac only: half the download
  U="https://github.com/electron/electron/releases/download/v$E"
  curl -fsSL --retry 5 "$U/SHASUMS256.txt" -o sums.txt
  sha() { if command -v shasum >/dev/null; then shasum -a 256 "$1"; else sha256sum "$1"; fi | cut -d' ' -f1; }
  for K in $KINDS; do
    F="electron-v$E-darwin-$K.zip"; WANT="$(grep " \*$F\$" sums.txt | cut -d' ' -f1)"; [ -n "$WANT" ] || stop "Electron $E has no Mac file."
    say "Getting Electron $E for Mac ($K). If the internet drops it continues by itself"
    for i in $(seq 1 40); do
      [ -f "$C/$F" ] && break
      curl -fL -C - --speed-limit 1000 --speed-time 60 --progress-bar -o "$C/$F.part" "$U/$F" || true
      if [ -f "$C/$F.part" ] && [ "$(sha "$C/$F.part")" = "$WANT" ]; then mv "$C/$F.part" "$C/$F"; break; fi
      sleep 3
    done
    [ -f "$C/$F" ] || stop "Electron did not finish downloading. Run the same command again: it continues from where it stopped."
  done
  [ -z "${MARSAD_TEST:-}" ] || { echo "test run ok"; exit 0; }
  say "Building MARSAD $V (5-10 minutes)"
  CSC_IDENTITY_AUTO_DISCOVERY=false npm run dist -- $ARGS -c.electronDist="$C"
  [ -f release/MARSAD-mac.dmg ] || stop "The dmg was not made."
  D="$(date +%F)"; OUT="$HOME/Downloads/MARSAD-mac-$V-$D"; mkdir -p "$OUT"
  cp release/MARSAD-mac.dmg "$OUT/MARSAD-mac-$V-$D.dmg"
  mkdir -p "$OUT/for-github"; for f in MARSAD-mac.dmg MARSAD-mac.dmg.blockmap MARSAD-mac.zip MARSAD-mac.zip.blockmap latest-mac.yml; do [ -f "release/$f" ] && cp "release/$f" "$OUT/for-github/"; done || true
  cd "$HOME"; rm -rf "$W"
  say "DONE: $OUT/MARSAD-mac-$V-$D.dmg"
  open "$OUT"
}
main "$@"
