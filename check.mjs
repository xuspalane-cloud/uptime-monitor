// XusPalane Cloud uptime checks - zero-dependency Node script.
// Run by .github/workflows/uptime.yml every 15 minutes. Exit code 0 = all checks pass, 1 = at least one failed.
// The publishable key below is the public client key (the same value shipped in the public web bundle); it is not a secret.

const WEB_URL = process.env.WEB_URL || 'https://xuspalane-cloud.github.io/';
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://teunhawuqbxeghbedfkm.supabase.co';
const PUBLISHABLE_KEY = process.env.PUBLISHABLE_KEY || 'sb_publishable_IZQUic5EPUXocT8jPyVGOQ_VCZFYsNq';
const TIMEOUT_MS = 20000;

const results = [];

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} - ${detail}`);
}

async function get(url, headers = {}) {
  const started = Date.now();
  const res = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS) });
  const text = await res.text();
  return { status: res.status, contentType: res.headers.get('content-type') || '', text, ms: Date.now() - started };
}

async function checkWebApp() {
  const r = await get(WEB_URL);
  const ok = r.status === 200 && /text\/html/i.test(r.contentType) && r.text.includes('<div id="root">') && r.text.includes('XusPalane Cloud Edition');
  record('web-app', ok, `HTTP ${r.status}, ${r.text.length} bytes, ${r.ms} ms`);
  return r.text;
}

async function checkWebBundle(html) {
  const m = /src="(\/assets\/index-[^"]+\.js)"/.exec(html || '');
  if (!m) {
    record('web-bundle', false, 'no /assets/index-*.js script tag found in the landing page');
    return;
  }
  const r = await get(new URL(m[1], WEB_URL).toString());
  const ok = r.status === 200 && r.text.length > 50000;
  record('web-bundle', ok, `HTTP ${r.status}, ${r.text.length} bytes, ${r.ms} ms (${m[1]})`);
}

async function checkSupabaseAuth() {
  const r = await get(`${SUPABASE_URL}/auth/v1/health`, { apikey: PUBLISHABLE_KEY });
  const ok = r.status === 200 && r.text.includes('"name":"GoTrue"');
  record('supabase-auth', ok, `HTTP ${r.status}, ${r.ms} ms`);
}

async function checkSupabaseDataApi() {
  // The public (anon) role has no table grants by design: a healthy API answers 401 with code 42501 (permission denied).
  // A 200 with an empty RLS result is accepted too. 5xx, timeouts or any other shape fail the check.
  const r = await get(`${SUPABASE_URL}/rest/v1/centres?select=id&limit=1`, {
    apikey: PUBLISHABLE_KEY,
    Authorization: `Bearer ${PUBLISHABLE_KEY}`,
  });
  const leastPrivilege = r.status === 401 && r.text.includes('"code":"42501"');
  const ok = leastPrivilege || r.status === 200;
  record('supabase-data-api', ok, `HTTP ${r.status}, ${r.ms} ms${leastPrivilege ? ' (least-privilege enforced)' : ''}`);
}

async function run(name, fn) {
  try {
    await fn();
  } catch (e) {
    record(name, false, `error: ${e && e.name === 'TimeoutError' ? `timeout after ${TIMEOUT_MS} ms` : String(e && e.message ? e.message : e)}`);
  }
}

await run('web-app', async () => {
  const html = await checkWebApp();
  await run('web-bundle', () => checkWebBundle(html));
});
await run('supabase-auth', checkSupabaseAuth);
await run('supabase-data-api', checkSupabaseDataApi);

const failed = results.filter((r) => !r.ok);
const at = new Date().toISOString();
console.log(`\n${failed.length === 0 ? 'ALL CHECKS PASSED' : `${failed.length} CHECK(S) FAILED`} at ${at}`);

if (process.env.GITHUB_STEP_SUMMARY) {
  const fs = await import('node:fs');
  const lines = [`## Uptime check ${failed.length === 0 ? 'passed' : 'FAILED'} at ${at}`, '', '| Check | Result | Detail |', '| --- | --- | --- |'];
  for (const r of results) lines.push(`| ${r.name} | ${r.ok ? 'PASS' : 'FAIL'} | ${r.detail.replace(/\|/g, '/')} |`);
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
}

// Result file read by build-status-page.mjs. Contains no secrets: only check names, pass/fail and HTTP timings.
const fs = await import('node:fs');
fs.writeFileSync('status.json', JSON.stringify({ checkedAt: at, overall: failed.length === 0 ? 'ok' : 'degraded', checks: results }, null, 2) + '\n');

process.exit(failed.length === 0 ? 0 : 1);
