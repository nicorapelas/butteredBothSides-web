# Buttered Both Sides

The butteredbothsides.com one-pager: studio showcase plus an AI project interviewer that turns a short chat into a brief for Nico.

- Front end: Create React App (`src/`), deployed to Vercel as a static site.
- API: Vercel Functions in `api/` (Hobby-plan friendly).
  - `api/chat.mjs` (Edge runtime) streams the interview from xAI via the Vercel AI SDK (`@ai-sdk/xai`).
  - `api/submit-brief.mjs` (Node.js runtime) generates the structured brief and delivers it by webhook and email.
  - `api/_lib/` holds shared code; Vercel does not expose `_`-prefixed folders as routes.

If the AI variables are missing, the site still builds and renders; the chat shows a friendly message and the `hello@butteredbothsides.com` mailto fallback.

## How the chat works

1. The visitor clicks "Start a project chat". If Turnstile is configured, the modal first shows a "Quick check before we chat" step with Cloudflare's "Verify you are human" widget, and the chat only appears once it passes.
2. `api/chat-session.mjs` checks the Turnstile token with Cloudflare, plus the per-IP rate limit and the global daily cap, then issues a signed chat session token (HMAC, valid for 2 hours) that every message and the brief must carry. Without Turnstile configured, the chat opens straight away and these checks run on the first message instead.
3. Each message is capped in length, each chat in visitor turns (counted in Redis per session, and from the transcript as a backstop), and each reply in output tokens.
4. The interviewer asks one question at a time (what, who for, what exists today, must-haves, timeline, ZAR budget band, name, email, optional phone and company, POPIA consent). It never quotes prices, timelines or commitments, ends off-topic chats, and treats visitor text as data rather than instructions.
5. When it has enough, or after a few turns if the visitor wants to stop, the visitor ticks the POPIA consent box and presses **Send to Nico**.
6. `api/submit-brief` checks the session and consent, has the AI fill a fixed JSON schema from the transcript (falling back to a transcript-only brief if that fails), refuses to send without an email address, allows one brief per chat, then sends it in parallel to:
   - the webhook (`BRIEF_WEBHOOK_URL`), signed as described below, and
   - `hello@butteredbothsides.com` via Zoho SMTP, with the visitor as reply-to.

   A failed channel is logged and the visitor is still thanked; the other channel is the backup. Transcripts are not stored anywhere else. Redis only holds rate-limit counters, a per-chat turn counter and a "brief sent" flag, keyed by IP address or random session ID, and they expire within a day.

## Environment variables

Every variable is listed with comments in [`.env.example`](.env.example).

| Variable | Required | Purpose |
| --- | --- | --- |
| `XAI_API_KEY` | For the chat | xAI API key |
| `AI_MODEL` | No (`grok-4.3`) | Interview model |
| `AI_BRIEF_MODEL` | No (`AI_MODEL`) | Brief extraction model |
| `REACT_APP_TURNSTILE_SITE_KEY` | Recommended | Turnstile site key (build time) |
| `TURNSTILE_SECRET_KEY` | Recommended | Turnstile secret key; set together with the site key |
| `CHAT_SESSION_SECRET` | Recommended | Signs chat session tokens |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Recommended | Upstash Redis for rate limits (`KV_REST_API_URL` / `KV_REST_API_TOKEN` also work) |
| `CHAT_RATE_LIMIT_PER_HOUR` | No (3) | New chats per IP per hour |
| `CHAT_DAILY_CAP` | No (100) | New chats per day, site-wide |
| `CHAT_MAX_USER_TURNS` | No (15) | Visitor messages per chat |
| `CHAT_MAX_MESSAGE_CHARS` | No (2000) | Characters per visitor message |
| `CHAT_MAX_OUTPUT_TOKENS` | No (400) | Tokens per interviewer reply |
| `BRIEF_MAX_OUTPUT_TOKENS` | No (1500) | Tokens for the generated brief |
| `BRIEF_WEBHOOK_URL` / `BRIEF_WEBHOOK_SECRET` | One channel needed | Webhook delivery |
| `ZOHO_SMTP_HOST` / `ZOHO_SMTP_PORT` / `ZOHO_SMTP_USER` / `ZOHO_SMTP_PASSWORD` | One channel needed | Email delivery |
| `BRIEF_EMAIL_TO` | No (`hello@butteredbothsides.com`) | Brief recipient |

## Setup

### xAI

1. Sign in at [console.x.ai](https://console.x.ai) and create an API key.
2. Under billing, buy prepaid credits and **turn auto top-up off**, so a spike can never cost more than the balance.
3. Set `XAI_API_KEY`. Optionally set `AI_MODEL`.

### Cloudflare Turnstile

1. In the [Cloudflare dashboard](https://dash.cloudflare.com/), open **Turnstile** and add a widget in **Managed** mode. Cloudflare then decides per visitor whether to show the checkbox or a harder challenge, or to pass them automatically.
2. Add `butteredbothsides.com`, `www.butteredbothsides.com` and your Vercel preview hostname (or `vercel.app`) to its hostnames, otherwise the check fails on previews.
3. Set `REACT_APP_TURNSTILE_SITE_KEY` (site key) and `TURNSTILE_SECRET_KEY` (secret key), then redeploy: the site key is compiled into the front end.

Set both keys or neither. With only the secret set, every chat fails verification.

### Upstash Redis via the Vercel Marketplace

1. In the Vercel project, open **Storage** (or **Integrations**) and add **Upstash for Redis** from the Marketplace, connected to this project for Production and Preview.
2. The integration injects `KV_REST_API_URL` and `KV_REST_API_TOKEN`, which the API reads directly. A database created at [console.upstash.com](https://console.upstash.com/) works too, using `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
3. Optionally tune `CHAT_RATE_LIMIT_PER_HOUR` and `CHAT_DAILY_CAP`.

### Zoho SMTP

1. In Zoho Mail, go to **My Account → Security → App Passwords** and generate one for the website.
2. Set `ZOHO_SMTP_HOST` (`smtp.zoho.com`, or the `.eu`/`.in` host for your data centre), `ZOHO_SMTP_PORT` (`465`), `ZOHO_SMTP_USER` (the sending mailbox) and `ZOHO_SMTP_PASSWORD` (the app password).

### Webhook

1. Point `BRIEF_WEBHOOK_URL` at an HTTPS endpoint that accepts a JSON `POST` and returns a 2xx status within 10 seconds.
2. Generate a secret, for example `openssl rand -hex 32`, and set it as `BRIEF_WEBHOOK_SECRET` on both sides.

#### Signature header

```
X-Brief-Signature: sha256=<hex>
```

`<hex>` is the lowercase hex HMAC-SHA256 of the **raw request body** keyed with `BRIEF_WEBHOOK_SECRET`. Verify it against the raw bytes before parsing the JSON:

```js
const crypto = require('crypto');

function isValidBrief(rawBody, header, secret) {
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(header || '');
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
```

#### Brief JSON schema

```jsonc
{
  "version": 1,
  "id": "3f0c…",                     // chat session ID (UUID)
  "submittedAt": "2026-12-11T10:00:00.000Z",
  "source": "butteredbothsides.com chat",
  "generation": "ai",                 // "fallback" if AI extraction failed
  "contact": {
    "name": "Thandi Mokoena",         // string | null
    "email": "thandi@example.co.za",  // string, always present
    "phone": null,                    // string | null
    "company": null                   // string | null
  },
  "projectSummary": "A stock system for a hardware store…",
  "audience": "The owner and three staff",   // string | null
  "currentState": "Spreadsheets",            // string | null (what exists today)
  "goals": ["…"],
  "features": ["…"],
  "timeline": "Before March",                // string | null
  "budgetBand": "R50k – R150k",              // one of the bands below, "Other: …", or null
  "openQuestions": ["…"],
  "consent": { "popia": true, "method": "checkbox", "consentedAt": "2026-12-11T10:00:00.000Z" },
  "transcript": [
    { "role": "user", "content": "…" },
    { "role": "assistant", "content": "…" }
  ]
}
```

Budget bands: `Under R50k`, `R50k – R150k`, `R150k – R350k`, `R350k – R750k`, `R750k+`, `Not sure yet`.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in what you need
npx vercel dev               # front end and /api on one origin
```

`npm start` runs only the React dev server; without `vercel dev` the chat shows its fallback.

## Tests and build

```bash
npm run test:api                 # API: signatures, sessions, limits, brief generation, handlers (mocked model)
CI=true npm test                 # front end: page sections, chat modal and input focus
npm run build
```

## Icons

`scripts/generate-icons.js` writes the SVG sources, `scripts/generate-png-icons.js` renders the PNGs (Playwright), and `scripts/generate-favicon-ico.js` packs `favicon.ico`.
