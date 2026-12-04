// Decides whether this push should build new installers (version changed, or run by hand).
import { execSync } from 'node:child_process';
import { readFileSync, appendFileSync } from 'node:fs';

const now = JSON.parse(readFileSync('package.json', 'utf8')).version;
let before = '';
try { before = JSON.parse(execSync('git show HEAD~1:package.json', { stdio: ['ignore', 'pipe', 'ignore'] }).toString()).version; } catch {}
const changed = now !== before || process.env.EVENT === 'workflow_dispatch';
appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
