// Puts the built installers on the MARSAD-downloads release, where installed apps look for updates.
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const v = JSON.parse(readFileSync('package.json', 'utf8')).version;
const repo = 'ahmedemad-ui/MARSAD-downloads';
const tag = `v${v}`;
const gh = (...a) => spawnSync('gh', a, { stdio: 'inherit' }).status === 0;
const quiet = (...a) => spawnSync('gh', a, { stdio: 'ignore' }).status === 0;

if (!quiet('release', 'view', tag, '--repo', repo)) {
  gh('release', 'create', tag, '--repo', repo, '--title', `MARSAD ${v}`,
     '--notes', `MARSAD ${v} — Windows: MARSAD-Setup.exe · Mac: MARSAD-mac.dmg`);
}
for (let i = 0; i < 6 && !quiet('release', 'view', tag, '--repo', repo); i++) {
  await new Promise((r) => setTimeout(r, 10000));
}
const files = (process.platform === 'win32'
  ? ['MARSAD-Setup.exe', 'MARSAD-Setup.exe.blockmap', 'latest.yml']
  : ['MARSAD-mac.dmg', 'MARSAD-mac.dmg.blockmap', 'MARSAD-mac.zip', 'MARSAD-mac.zip.blockmap', 'latest-mac.yml']
).map((f) => `release/${f}`).filter(existsSync);
if (!gh('release', 'upload', tag, ...files, '--repo', repo, '--clobber')) process.exit(1);
