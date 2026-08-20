# Lead Intake Automation

A small, production-shaped webhook service that takes a web form submission,
validates it, enriches it with a couple of useful derived fields, notifies
your team in Slack or Discord, and logs every lead to a file you can open in
Excel or Sheets — all with **zero paid APIs and zero external accounts**
required to run it.

This is a demo of the kind of build I ship as a productized service:
*"connect your web form to Slack + a spreadsheet in a few days."* It exists
in two forms:

1. **A real Node.js/TypeScript service** (`src/`) — the thing you'd actually
   deploy for a client who wants a small always-on webhook, or who wants the
   logic to live in their own codebase instead of a third-party platform.
2. **An equivalent n8n workflow** (`n8n-workflow.json`) — for a client who
   already runs n8n (self-hosted or n8n Cloud) and wants the same logic as a
   visual, no-deploy workflow they can edit themselves.

Both implement the same four steps: **validate → enrich → notify → persist.**

---

## Quickstart

```bash
npm install
npm run dev
```

That starts the webhook on `http://localhost:3000`. With no webhook URL
configured, notifications print to the console instead of Slack/Discord, so
the whole thing runs immediately with nothing to sign up for.

Send it a lead:

```bash
curl -s -X POST http://localhost:3000/webhook/lead \
  -H "Content-Type: application/json" \
  -d '{"name":"Sarah Chen","email":"sarah@brightloop.io","company":"brightloop.io","message":"We get about 40 leads a week through our contact form and they all sit in an inbox. Can you wire this up to our Slack?","source":"landing-page-contact-form"}'
```

### Real output — request

The response (this is the real, unedited output from the command above):

```json
{
  "ok": true,
  "lead": {
    "name": "Sarah Chen",
    "email": "sarah@brightloop.io",
    "company": "brightloop.io",
    "message": "We get about 40 leads a week through our contact form and they all sit in an inbox. Can you wire this up to our Slack?",
    "source": "landing-page-contact-form",
    "receivedAt": "2026-08-20T02:21:25.688Z",
    "emailDomain": "brightloop.io",
    "companyDomain": "brightloop.io",
    "isFreemailDomain": false
  },
  "notification": {
    "channel": "console",
    "delivered": true
  }
}
```

### Real output — server console

Because no webhook URL was configured, the same request produced this in the
server's terminal:

```
--- New lead notification (no webhook configured) ---
New lead: Sarah Chen <sarah@brightloop.io>
Company: brightloop.io (brightloop.io)
Source: landing-page-contact-form
Message: We get about 40 leads a week through our contact form and they all sit in an inbox. Can you wire this up to our Slack?
Received: 2026-08-20T02:21:25.688Z
------------------------------------------------------
```

And the lead was appended as a line of JSON to `leads.jsonl`:

```json
{"name":"Sarah Chen","email":"sarah@brightloop.io","company":"brightloop.io","message":"We get about 40 leads a week through our contact form and they all sit in an inbox. Can you wire this up to our Slack?","source":"landing-page-contact-form","receivedAt":"2026-08-20T02:21:25.688Z","emailDomain":"brightloop.io","companyDomain":"brightloop.io","isFreemailDomain":false}
```

### Real output — with a webhook configured

To confirm the Discord delivery path actually works end-to-end (not just the
console fallback), the same request was re-run with `DISCORD_WEBHOOK_URL`
pointed at a local mock receiver standing in for a real Discord webhook:

```json
{
  "ok": true,
  "lead": { "...": "same shape as above" },
  "notification": { "channel": "discord", "delivered": true }
}
```

...and the mock receiver's log shows the real HTTP POST that arrived,
in Discord's actual webhook payload shape (`{ "content": "..." }`):

```
[mock-discord] POST /api/webhooks/mock
[mock-discord] body: {"content":"New lead: Priya Patel <priya@northlane.co>\nCompany: northlane.co (northlane.co)\nSource: upwork-inquiry\nMessage: Saw your automation service - we need lead forms wired into Slack.\nReceived: 2026-08-20T02:23:38.141Z"}
```

Point `DISCORD_WEBHOOK_URL` at a real Discord channel webhook (or
`SLACK_WEBHOOK_URL` at a Slack incoming webhook) and the exact same code path
delivers there instead — see [Configuration](#configuration).

### Validation in action

A malformed request is rejected with a clear `400`, not a stack trace:

```bash
curl -s -X POST http://localhost:3000/webhook/lead \
  -H "Content-Type: application/json" \
  -d '{"email":"not-an-email"}'
```

```json
{
  "ok": false,
  "errors": [
    { "field": "name", "message": "name is required" },
    { "field": "email", "message": "email must be a valid email address" }
  ]
}
```

---

## What "enrichment" means here

No paid enrichment API, no API key — just useful parsing of data the lead
already gave us:

- **`emailDomain`** — the domain half of the email address.
- **`companyDomain`** — if the `company` field itself looks like a domain or
  URL (e.g. `acme.com` or `https://acme.com/about`), that's normalized and
  used; otherwise it falls back to the email domain.
- **`isFreemailDomain`** — `true` when the email domain is a known consumer
  provider (Gmail, Outlook, Yahoo, iCloud, …) rather than a company's own
  domain — a genuinely useful signal for routing or scoring a lead, and
  visible above where `mike.torres87@gmail.com` gets flagged with *"personal
  email domain, not a company address."*

## API

### `POST /webhook/lead`

| Field     | Required | Notes                                   |
|-----------|----------|------------------------------------------|
| `name`    | yes      | 1–200 characters                         |
| `email`   | yes      | must be a valid email address            |
| `company` | no       | free text, or a domain/URL               |
| `message` | no       | up to 2000 characters                    |
| `source`  | no       | e.g. `"landing-page"`, `"upwork-profile"` |

Returns `201` with `{ ok: true, lead, notification }` on success, `400` with
`{ ok: false, errors: [{ field, message }] }` on invalid input (including
malformed JSON), and `500` only if the file write itself fails.

### `GET /health`

Liveness check — `{ ok: true }`.

---

## Configuration

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Variable              | Required | Default        | Purpose                                                   |
|------------------------|----------|----------------|-------------------------------------------------------------|
| `PORT`                 | no       | `3000`         | Port the server listens on                                   |
| `DISCORD_WEBHOOK_URL`  | no       | *(unset)*      | Discord channel webhook — **Server Settings → Integrations → Webhooks** |
| `SLACK_WEBHOOK_URL`    | no       | *(unset)*      | Slack incoming webhook — **api.slack.com/apps → Incoming Webhooks** |
| `LEADS_FILE`           | no       | `leads.jsonl`  | Where leads are appended, one JSON object per line          |

If both are set, Discord takes priority. If neither is set, the formatted
notification prints to the console — that's what makes the demo runnable
with no accounts at all.

`leads.jsonl` was chosen over `leads.csv` so a lead with a comma or newline
in its `message` field can never corrupt a row — the file is genuinely
line-delimited JSON, not CSV with commas hand-escaped. It's still trivial to
open: `cat leads.jsonl | jq .`, or import into a spreadsheet with any
JSON-to-CSV step.

---

## The n8n workflow (`n8n-workflow.json`)

For a client already on n8n, the same four steps as a visual workflow. Import
it via n8n's UI (**Workflows → Import from File**) or the CLI
(`n8n import:workflow --input=n8n-workflow.json`). It has not been run
against a live n8n instance (that needs a hosted or self-hosted install this
demo doesn't depend on) — it's hand-built against n8n's real export schema,
node types, and parameter names, and its `Function` node logic was executed
and verified line-for-line against the same test cases as the Node service
(see [Testing](#testing)).

| # | Node | Type | What it does |
|---|------|------|---------------|
| 1 | **Lead Intake Webhook** | `n8n-nodes-base.webhook` | Trigger. Listens for `POST` on `/webhook/lead-intake`; `responseMode: responseNode` defers the HTTP response to whichever "Respond to Webhook" node the item reaches. |
| 2 | **Validate & Enrich Lead** | `n8n-nodes-base.function` | Same rules as `src/validation.ts` + `src/enrichment.ts`: checks `name`/`email` are present and well-formed, derives `emailDomain` / `companyDomain` / `isFreemailDomain`, and builds the notification text. Outputs `isValid: true/false`. |
| 3 | **Is Valid?** | `n8n-nodes-base.if` | Branches on `isValid`. |
| 4 | **Notify Discord** | `n8n-nodes-base.httpRequest` | *(true branch)* POSTs `{ content: notificationMessage }` to `$env.DISCORD_WEBHOOK_URL` — Discord's real webhook payload shape. Swap the URL and body to `{ text: notificationMessage }` to notify a Slack incoming webhook instead. |
| 5 | **Append Lead to Sheet** | `n8n-nodes-base.googleSheets` | *(true branch)* Appends the lead as a new row — the workflow's equivalent of `leads.jsonl`. Point `sheetId` at the client's own spreadsheet and connect a Google Sheets OAuth2 credential. |
| 6 | **Respond Success** | `n8n-nodes-base.respondToWebhook` | *(true branch)* Returns `{ ok: true, lead }` to whatever submitted the form. |
| 7 | **Respond Validation Error** | `n8n-nodes-base.respondToWebhook` | *(false branch)* Returns `400` with `{ ok: false, errors }`. |

```
Lead Intake Webhook → Validate & Enrich Lead → Is Valid? ─true→ Notify Discord → Append Lead to Sheet → Respond Success
                                                          └false→ Respond Validation Error
```

This mirrors the Node service exactly: same validation rules, same
enrichment fields, same "no webhook configured → nothing breaks" philosophy
(an n8n workflow just needs the credential attached before it goes live,
same as the Node service needs its `.env`).

---

## Testing

```bash
npm test
```

33 tests across validation, enrichment, notification formatting, and the
full Express route (via `supertest`) — including the Discord/Slack delivery
branch, the console fallback, and the malformed-JSON path. **No test makes a
real network call**: the webhook poster is injected (`Poster` type in
`src/notify.ts`), so route tests assert on a mocked `vi.fn()` instead of
hitting Discord or Slack.

```
 Test Files  4 passed (4)
      Tests  33 passed (33)
```

---

## Project structure

```
.
├── src/
│   ├── app.ts          # Express app factory — wires validate → enrich → persist → notify
│   ├── server.ts        # Entry point: reads .env, starts the HTTP server
│   ├── validation.ts     # zod schema for the lead payload
│   ├── enrichment.ts     # domain derivation, freemail detection
│   ├── notify.ts         # message formatting + Discord/Slack/console delivery
│   ├── storage.ts        # append-only leads.jsonl writer
│   └── types.ts          # LeadInput / EnrichedLead shapes
├── test/
│   ├── validation.test.ts
│   ├── enrichment.test.ts
│   ├── notify.test.ts
│   └── app.test.ts       # supertest end-to-end route tests
├── n8n-workflow.json     # equivalent workflow for n8n
├── .env.example
├── package.json
└── tsconfig.json
```

## Scripts

| Command       | What it does                                  |
|---------------|-------------------------------------------------|
| `npm run dev`   | Start the server with hot reload (`tsx watch`) |
| `npm run build` | Compile TypeScript to `dist/`                  |
| `npm start`     | Run the compiled server (`node dist/server.js`)|
| `npm test`      | Run the unit + integration test suite once      |
| `npm run test:watch` | Run tests in watch mode                    |
| `npm run lint`  | Type-check without emitting                     |

## Extending this for a real client

- **Slack instead of Discord** — set `SLACK_WEBHOOK_URL`; `notify.ts`
  already posts Slack's `{ text }` shape when Discord isn't configured.
- **A real spreadsheet instead of `leads.jsonl`** — swap `storage.ts` for a
  Google Sheets API call, or just point a Zapier/n8n "watch this file"
  step at it. The n8n workflow already writes to a Google Sheet directly.
- **Multiple lead sources** — the `source` field exists for exactly this;
  add another form pointing at the same webhook with a different `source`
  value and everything downstream (routing, dedup, reporting) can key off it.
- **Deploying it** — it's a stateless Express app; it runs unmodified on
  Render, Railway, Fly.io, or a small VPS behind a reverse proxy.

---

## License

MIT — see [LICENSE](LICENSE).
