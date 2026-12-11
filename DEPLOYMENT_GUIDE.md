# Deployment guide

Service-by-service setup, the brief schema and the webhook signature are in the [README](README.md). This page is the checklist for getting the chat live on Vercel and fixing it when it misbehaves.

## Checklist

1. **Environment variables.** In Vercel, open **Project Settings → Environment Variables** and add the variables from [`.env.example`](.env.example) for **Production** and **Preview**. At minimum:
   - `XAI_API_KEY`
   - `REACT_APP_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`
   - `CHAT_SESSION_SECRET`
   - Upstash: the Marketplace integration's `KV_REST_API_URL` and `KV_REST_API_TOKEN`
   - At least one delivery channel (Zoho SMTP and/or the webhook), ideally both
2. **Turnstile.** Use a **Managed** widget, and add your production domains and the preview hostname to its hostnames in Cloudflare. Until both Turnstile keys are set, the chat opens without the human check.
3. **Redeploy.** Environment variable changes only apply to new deployments, and `REACT_APP_*` values are compiled into the front end.
4. **Test on the preview** (it is behind Vercel Authentication, so sign in first):
   - "Start a project chat" shows the human check first. Once it passes, the chat appears with the cursor in the message box, and the interviewer replies.
   - An off-topic request ("write me a poem") is declined, and the chat ends if you persist.
   - After you give a name, email and consent, **Send to Nico** appears. Tick the box and send.
   - The email arrives at `hello@butteredbothsides.com`, and the webhook receives JSON with a valid `X-Brief-Signature`.
5. **Merge** the PR to deploy to production, then repeat a quick chat on the live site.

## Limits and costs

- Defaults: 3 new chats per IP per hour, 100 new chats per day site-wide, 15 visitor messages per chat, 2,000 characters per message and 400 output tokens per reply. Change them with the `CHAT_*` variables.
- Each chat makes one model call per visitor message, plus one when the brief is generated.
- The hard cost ceiling is your prepaid xAI balance with auto top-up off.
- Vercel Hobby: the chat runs on the Edge runtime and streams, and the brief function is allowed 60 seconds (`vercel.json`).
- Upstash's free tier comfortably covers the rate-limit traffic. Turnstile is free.

## Troubleshooting

Function logs are under **Vercel → Project → Logs** (filter by `/api/chat` or `/api/submit-brief`).

| Symptom in the chat | Likely cause |
| --- | --- |
| "The project chat isn't available right now" | `XAI_API_KEY` is missing in this environment, or the deployment predates it. Redeploy. |
| "We couldn't confirm you're human" | The site and secret keys don't match or only one is set, or the hostname isn't on the Turnstile widget. |
| "Something went wrong on our side" right after sending | The xAI call failed: invalid key, no credits, or a wrong `AI_MODEL`. Check the logs for `stream failed`. |
| Rate-limit message on the first chat | Limits are too low for your testing; raise `CHAT_RATE_LIMIT_PER_HOUR`. |
| "Nico needs an email address" | The visitor hasn't typed an email address in the chat yet. |
| Brief sent but no email | The logs show `email delivery failed`: check the Zoho host for your data centre, the port and the app password. |
| Brief sent but nothing at the webhook | The logs show `webhook delivery failed`: the endpoint must return 2xx within 10 seconds. |
| No per-IP limit or daily cap | Redis isn't configured, so the per-request caps still apply. Check the `KV_REST_API_*` or `UPSTASH_REDIS_REST_*` variables. |

If both channels fail, the log line `Brief <id> was not delivered by any channel` includes the visitor's email address so Nico can still follow up.
