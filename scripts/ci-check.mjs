// Decides whether this push should build new installers (version changed, or run by hand).
import { execSync } from 'node:child_process';
import { readFileSync, appendFileSync } from 'node:fs';

const out = (v) => appendFileSync(process.env.GITHUB_OUTPUT, `changed=${v}\n`);
if (process.env.HAS_TOKEN !== 'true') {
  console.log('::notice::RELEASE_TOKEN secret not set yet - skipping build');
  out(false);
  process.exit(0);
}
const now = JSON.parse(readFileSync('package.json', 'utf8')).version;
let before = '';
try { before = JSON.parse(execSync('git show HEAD~1:package.json', { stdio: ['ignore', 'pipe', 'ignore'] }).toString()).version; } catch {}
out(now !== before || process.env.EVENT === 'workflow_dispatch');
