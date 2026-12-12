# Aikido API Dashboard

A demo app that shows what you can build on the [Aikido Security public REST API](https://apidocs.aikido.dev): a custom security dashboard, an issue triage view with **read and write** calls, and an API explorer. A live console at the bottom of every page lists each call made to Aikido (method, path, status, latency), so you can see what the API is doing during a demo.

## Features

| Page | What it shows | Aikido endpoints |
|---|---|---|
| **Dashboard** | Severity KPIs, severity breakdown, issues by scanner, most-affected assets, highest-risk issues, remediation workflow | `GET /workspace`, `GET /issues/counts`, `GET /open-issue-groups`, `GET /repositories/code` |
| **Issues** | Filterable list of issue groups, detail panel, notes | `GET /open-issue-groups`, `GET /issues/groups/{id}`, `GET /issues/groups/{id}/notes` |
| **Issues: write actions** | Ignore, unignore, snooze, unsnooze, add note | `PUT /issues/groups/{id}/ignore`, `…/unignore`, `…/snooze`, `…/unsnooze`, `POST …/notes` |
| **API Explorer** | Run read endpoints with parameters, see raw JSON and a cURL equivalent | 11 allowlisted `GET` endpoints |
| **API console** | Every upstream call, with reads, writes and the OAuth token request shown in different colors | all |

## Quick start

```bash
npm install
cp .env.example .env.local   # optional: leave empty for demo mode
npm run dev                  # http://localhost:3000
```

### Demo mode vs live mode

- **Demo mode** (no credentials): uses a fictional sample workspace ("Acme Corp (Demo)"), emulating the same endpoints and response shapes. Writes change the in-memory data, so ignoring an issue updates the dashboard. Use **Reset demo data** in the top bar to start over.
- **Live mode**: set `AIKIDO_CLIENT_ID` and `AIKIDO_CLIENT_SECRET` (create them in Aikido under *Settings → Integrations → REST API*). Set `AIKIDO_REGION` (`eu`, `us`, `au`, `me`) to match the workspace.

Write actions against a live workspace are **off by default**. Set `AIKIDO_ALLOW_WRITES=true` to turn them on, preferably only on a demo workspace.

Required API scopes: `basics:read`, `issues:read`, `repositories:read`, `teams:read`, `users:read`, `clouds:read`, plus `issues:write` for write actions.

## How it works

```
Browser ──► Next.js route handlers (/api/*) ──► lib/aikido/client.ts ──► Aikido REST API
                                                   │  OAuth2 client credentials,
                                                   │  token cached until expiry
                                                   └─► lib/aikido/log.ts (API console)
```

- Credentials and the access token stay on the server. The browser only talks to this app's `/api/*` routes.
- Only specific operations are exposed. The explorer calls endpoints from an allowlist in `lib/catalog.ts` and checks every parameter. Nothing proxies arbitrary paths.
- `lib/aikido/mock.ts` stands in for the API in demo mode.

## Project layout

```
app/
  page.tsx                 Dashboard
  issues/page.tsx          Issue triage and write actions
  explorer/page.tsx        API explorer
  api/                     Server routes (dashboard, issues, actions, explorer, calls, webhooks, demo reset)
components/                Shell, API console, charts, severity chip
lib/aikido/
  client.ts                OAuth token and request wrapper (live or demo)
  operations.ts            Dashboard aggregation
  mock.ts                  Demo-mode data and endpoint emulation
  log.ts                   In-memory call log
  webhooks.ts              In-memory store of the last 20 webhooks
lib/catalog.ts             Explorer endpoint allowlist
```

## Notes

- The dashboard pages through at most 500 open issue groups (5 × 100) to keep loading quick. The card at the bottom says when that cap was hit.
- Severity filtering and search on the Issues page apply to the current page, because `/open-issue-groups` has no severity filter.
- The call log lives in server memory and is meant for a single presenter running the app locally. It is not meant for a shared deployment.
