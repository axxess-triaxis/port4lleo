# PORT4LLEO on Render (staging)

AXXESS Suite plan, step R11: move off Vercel (account blocked since 2026-11-30) to Render.
`render.yaml` declares one staging web service, `port4lleo-staging`. **Nothing is created or deployed
by this file.** Creating the service, entering secret values, DNS and production cutover are the
founder's steps.

## Environment variable names (names only, never values)

Every `process.env.X` / `env.X` the app reads in `src/`:

| Name | Kind | On Render staging |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | public, inlined at build | entered by you |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public, inlined at build | entered by you |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public, legacy fallback | not set (the publishable key replaces it) |
| `SUPABASE_SECRET_KEY` | secret | entered by you |
| `SUPABASE_SERVICE_ROLE_KEY` | secret, legacy fallback | not set (the secret key replaces it) |
| `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_CLIENT_ID` | setting | entered by you (a staging GitHub App is safer than the production one) |
| `GITHUB_APP_CLIENT_SECRET`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` | secret | entered by you |
| `GITHUB_TOKEN` | secret | entered by you |
| `ENCRYPTION_KEY` | secret | entered by you; a staging-only value |
| `CRON_SECRET` | secret | entered by you; the same value as the repo secret `CRON_SECRET` |
| `ADMIN_GITHUB_LOGINS` | setting | entered by you |
| `GROQ_API_KEY` | secret | entered by you |
| `BOUNTY_AGENT_MODEL` | setting | not set (code default) |
| `PAYPAL_ENV` | setting | `sandbox` in `render.yaml` |
| `PAYPAL_ALLOW_LIVE` | setting | **never set on staging** |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID` | secret | entered by you; sandbox credentials |
| `MARKETPLACE_WEBHOOK_SECRET` | secret | entered by you |

Set by the platform, not by hand: `NODE_ENV`, `PORT`, `RENDER`, `RENDER_GIT_COMMIT`.

## Crons

`vercel.json` runs `/api/cron/sync` (03:00 UTC) and `/api/cron/audit` (03:30 UTC). On Render they
come from `.github/workflows/app-crons.yml`, which stays off until the repo variable
`APP_CRONS_ENABLED` is `true` and `APP_CRONS_BASE_URL` and the secret `CRON_SECRET` are set. Turn it on
only after the cutover, so no cron runs twice. `vercel.json` stays until then.

## Order

1. Founder: create the Render service from this Blueprint and enter the values above (staging).
2. Check `GET /` returns 200 on the `*.onrender.com` host, and a manual run of `app-crons.yml`
   against that host returns 2xx.
3. Production service, DNS and the cron switch-over: a later PR plus the founder's yes.
