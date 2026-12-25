// Build-time helper: copies your Cloudflare *build* variables into *runtime* secrets,
// so the Worker can read them. Never fails the build.
import { spawnSync } from 'node:child_process';

const e = process.env;
const payload = {};
if (e.GITHUB_TOKEN) payload.GITHUB_TOKEN = e.GITHUB_TOKEN;
if (e.PASS_ADMIN) payload.PASS_ADMIN = e.PASS_ADMIN;

if (!Object.keys(payload).length) {
  console.log('sync-secrets: GITHUB_TOKEN / PASS_ADMIN build variables not found, skipping');
} else {
  try {
    const r = spawnSync('npx', ['wrangler', 'secret', 'bulk'], {
      input: JSON.stringify(payload), encoding: 'utf8', stdio: ['pipe', 'inherit', 'inherit']
    });
    console.log(r.status === 0 ? 'sync-secrets: runtime secrets updated' : 'sync-secrets: could not update secrets (status ' + r.status + ')');
  } catch (err) {
    console.log('sync-secrets: skipped (' + err.message + ')');
  }
}
process.exit(0);
