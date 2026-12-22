# XusPalane Cloud - uptime monitor

Zero-cost external uptime check for XusPalane Cloud. A GitHub Actions scheduled workflow runs `check.mjs` every 15 minutes and checks, from GitHub's infrastructure (outside the app):

| Check | What it proves |
| --- | --- |
| `web-app` | `https://xuspalane-cloud.github.io/` answers HTTP 200 with the XusPalane Cloud landing page |
| `web-bundle` | The deployed JavaScript bundle referenced by the page loads (HTTP 200) |
| `supabase-auth` | Supabase Auth health endpoint answers HTTP 200 (GoTrue) |
| `supabase-data-api` | Supabase Data API (PostgREST) answers and still enforces least privilege (anon gets 401 / 42501 - the expected healthy answer) |

**Alert channel:** when a check fails, the workflow run fails (GitHub e-mails the account that owns the workflow) and the workflow opens an issue labelled `uptime-alert` in this repository (or comments on the open one). When the checks pass again, the issue is commented on and closed.

**No secrets:** the only credential in this repository is the publishable client key (`sb_publishable_...`), which is public by design and is already shipped in the public web bundle. No service key, no personal data.

Run locally: `node check.mjs` (Node 20+; zero dependencies).
