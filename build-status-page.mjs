// Builds the public status page (site/index.html) from status.json written by check.mjs.
// Zero dependencies. No secrets: the page only shows check names, pass/fail and timings.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const LABELS = {
  'web-app': 'Web app (sign-in page and screens)',
  'web-bundle': 'Web app program files',
  'supabase-auth': 'Sign-in service (accounts and passwords)',
  'supabase-data-api': 'Centre data service (database)',
};

function esc(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function when(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return esc(iso);
  const utc = d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const sast = new Date(d.getTime() + 2 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 16) + ' SAST';
  return `${sast} (${utc})`;
}

let status = null;
try {
  status = JSON.parse(readFileSync('status.json', 'utf8'));
} catch {
  status = null;
}

const ok = status && status.overall === 'ok';
const overallTitle = !status ? 'Status is not available right now' : ok ? 'All systems are working normally' : 'A service problem has been detected';
const overallText = !status
  ? 'The latest check result could not be read. Please try again in a few minutes.'
  : ok
    ? 'Every check passed at the last run.'
    : 'At least one check failed at the last run. XusPalane has been alerted automatically and is working on it.';

const rows = status && Array.isArray(status.checks)
  ? status.checks.map((c) => `
        <div class="row">
          <div class="name">${esc(LABELS[c.name] || c.name)}<div class="detail">${esc(c.detail)}</div></div>
          <div class="state ${c.ok ? 'ok' : 'bad'}">${c.ok ? 'Operational' : 'Not working'}</div>
        </div>`).join('\n')
  : '\n        <div class="row"><div class="name">No check results available</div></div>';

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="300">
<meta name="robots" content="noindex">
<title>Service status - XusPalane Cloud</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; background: #f4f6f8; color: #1c2733; line-height: 1.5; }
  header { background: #12314f; color: #fff; padding: 18px 16px; }
  header .wrap, main, footer .wrap { max-width: 760px; margin: 0 auto; }
  header h1 { margin: 0; font-size: 1.25rem; font-weight: 600; }
  main { padding: 24px 16px 8px; }
  .banner { border-radius: 10px; padding: 20px; margin-bottom: 20px; color: #fff; }
  .banner.ok { background: #1d6b3f; }
  .banner.bad { background: #a4262c; }
  .banner.unknown { background: #5a6672; }
  .banner h2 { margin: 0 0 6px; font-size: 1.35rem; }
  .banner p { margin: 0; }
  .card { background: #fff; border: 1px solid #d8dee5; border-radius: 10px; overflow: hidden; margin-bottom: 20px; }
  .row { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 14px 18px; border-top: 1px solid #e6eaef; }
  .row:first-child { border-top: 0; }
  .name { font-weight: 600; }
  .detail { font-weight: 400; color: #5a6672; font-size: 0.85rem; }
  .state { white-space: nowrap; font-weight: 600; padding: 3px 10px; border-radius: 999px; font-size: 0.9rem; }
  .state.ok { background: #e2f3e8; color: #1d6b3f; }
  .state.bad { background: #fbe4e4; color: #a4262c; }
  .meta { color: #5a6672; font-size: 0.9rem; margin: 0 0 20px; }
  footer { border-top: 1px solid #d8dee5; margin-top: 12px; padding: 16px; color: #5a6672; font-size: 0.85rem; }
  footer a { color: #12314f; }
</style>
</head>
<body>
<header><div class="wrap"><h1>XusPalane Cloud - Service status</h1></div></header>
<main>
  <div class="banner ${!status ? 'unknown' : ok ? 'ok' : 'bad'}">
    <h2>${esc(overallTitle)}</h2>
    <p>${esc(overallText)}</p>
  </div>
  <p class="meta">Last checked: ${status ? when(status.checkedAt) : 'unknown'}. Checks run every 15 minutes from outside the platform. This page refreshes itself every 5 minutes.</p>
  <div class="card">${rows}
  </div>
  <p class="meta">Problems or questions? E-mail <a href="mailto:matshabasello5@gmail.com">matshabasello5@gmail.com</a> or phone +27 60 762 0419 (Monday to Friday 08:00-17:00 SAST; critical incidents 24/7).</p>
</main>
<footer><div class="wrap">XusPalane Cloud Edition &middot; This page only shows whether each service answered its automatic check. It contains no centre data.</div></footer>
</body>
</html>
`;

mkdirSync('site', { recursive: true });
writeFileSync('site/index.html', html);
console.log(`status page built: ${status ? status.overall : 'no status.json'} (${status && Array.isArray(status.checks) ? status.checks.length : 0} checks)`);
