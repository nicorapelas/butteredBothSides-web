# Deployment Guide for Buttered Both Sides

This guide walks you through deploying the new site with the AI chat interviewer to Vercel.

## Pre-Deployment Checklist

Before deploying to production, ensure you have:

1. ✅ Reviewed the PR and tested the Vercel preview
2. ✅ Obtained all required API keys and credentials
3. ✅ Set up a webhook endpoint (optional, but recommended)
4. ✅ Configured Zoho SMTP for email delivery
5. ✅ Tested the AI chat on the preview URL

## Step 1: Get xAI API Key

1. Visit [console.x.ai](https://console.x.ai)
2. Sign up or log in
3. Navigate to **API Keys**
4. Create a new API key
5. **Important**: Go to **Billing** > **Prepaid Credits**
   - Add credits to your account
   - **Disable auto top-up** to control costs
6. Save the API key securely

## Step 2: Configure Cloudflare Turnstile

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Navigate to **Turnstile**
3. Click **Add Site**
4. Configure:
   - **Site name**: Buttered Both Sides
   - **Domain**: butteredbothsides.com
   - **Widget mode**: Managed (Recommended)
5. Save and copy:
   - **Site Key** (public, goes in frontend)
   - **Secret Key** (private, goes in backend)

## Step 3: Set Up Upstash Redis

### Option A: Via Vercel Marketplace (Recommended)

1. In your Vercel project dashboard, go to **Integrations**
2. Search for and add **Upstash Redis**
3. Connect it to your project
4. Environment variables will be automatically set

### Option B: Direct from Upstash

1. Go to [console.upstash.com](https://console.upstash.com/)
2. Create a new Redis database
3. Copy:
   - **REST URL**
   - **REST TOKEN**

## Step 4: Configure Zoho SMTP

1. Log in to [Zoho Mail](https://mail.zoho.com/)
2. Go to **Settings** > **Security** > **App Passwords**
3. Generate a new app password for "Buttered Both Sides Website"
4. Save these values:
   - **Host**: `smtp.zoho.com` (or `smtp.zoho.eu` for EU accounts)
   - **Port**: `465` (SSL) or `587` (TLS)
   - **User**: Your Zoho email address (e.g., `hello@butteredbothsides.com`)
   - **Password**: The app-specific password you just generated

## Step 5: Set Up Webhook (Optional)

If you want structured brief delivery to a webhook:

1. Create an endpoint that accepts POST requests with JSON
2. Generate a strong random secret for HMAC signing:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Configure your endpoint to verify the signature (see below)

### Webhook Request Format

**URL**: Your `BRIEF_WEBHOOK_URL`

**Method**: POST

**Headers**:
- `Content-Type: application/json`
- `X-Brief-Signature: sha256=<hmac_hex_digest>`

**Body**: JSON (see Brief Schema below)

### Webhook Signature Verification

```javascript
const crypto = require('crypto');

function verifySignature(body, signature, secret) {
  // body should be the raw request body string
  const expectedSignature = 'sha256=' + 
    crypto.createHmac('sha256', secret)
      .update(body)
      .digest('hex');
  
  // Use timing-safe comparison
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

// Express.js example
app.post('/webhook/briefs', express.raw({ type: 'application/json' }), (req, res) => {
  const signature = req.headers['x-brief-signature'];
  const secret = process.env.WEBHOOK_SECRET;
  
  if (!verifySignature(req.body, signature, secret)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  
  const brief = JSON.parse(req.body);
  // Process the brief...
  
  res.json({ success: true });
});
```

## Step 6: Configure Environment Variables in Vercel

1. Go to your Vercel project dashboard
2. Navigate to **Settings** > **Environment Variables**
3. Add each variable below:

### Required Variables

| Variable | Value | Where to Get It |
|----------|-------|-----------------|
| `XAI_API_KEY` | Your xAI API key | [console.x.ai](https://console.x.ai) |
| `REACT_APP_TURNSTILE_SITE_KEY` | Turnstile site key (public) | Cloudflare Dashboard |
| `TURNSTILE_SECRET_KEY` | Turnstile secret key | Cloudflare Dashboard |
| `ZOHO_SMTP_HOST` | `smtp.zoho.com` | Zoho settings |
| `ZOHO_SMTP_PORT` | `465` or `587` | Zoho settings |
| `ZOHO_SMTP_USER` | Your Zoho email | Your email address |
| `ZOHO_SMTP_PASSWORD` | App password | Generated in Zoho |

### Optional Variables

| Variable | Value | Default | Notes |
|----------|-------|---------|-------|
| `AI_MODEL` | Model name | `grok-4.3` | Change if you want a different xAI model |
| `UPSTASH_REDIS_REST_URL` | Upstash REST URL | - | Auto-set if using Vercel integration |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash REST token | - | Auto-set if using Vercel integration |
| `BRIEF_WEBHOOK_URL` | Your webhook URL | - | Optional webhook delivery |
| `BRIEF_WEBHOOK_SECRET` | Your secret key | - | Required if using webhook |

**Important**: Make sure to set these for all environments (Production, Preview, Development) or selectively as needed.

## Step 7: Deploy

1. Merge the PR to `main` (or deploy from the branch)
2. Vercel will automatically build and deploy
3. Monitor the deployment logs for any errors

## Step 8: Test on Production

Once deployed, test the following:

1. ✅ Page loads correctly
2. ✅ AI chat initialises
3. ✅ Turnstile challenge appears
4. ✅ Chat conversation works
5. ✅ Brief submission succeeds
6. ✅ Email arrives at hello@butteredbothsides.com
7. ✅ Webhook receives brief (if configured)
8. ✅ Mobile view works
9. ✅ Meta tags are correct (use [OpenGraph.xyz](https://opengraph.xyz))

## Brief Schema

When a user completes the chat and submits consent, this JSON structure is sent to both the webhook and email:

```json
{
  "contact": {
    "name": "string",
    "email": "string (required)",
    "phone": "string (optional)",
    "company": "string (optional)"
  },
  "projectSummary": "string",
  "goals": ["string"],
  "features": ["string"],
  "timeline": "string",
  "budgetBand": "string (e.g., 'R50k-R150k')",
  "openQuestions": ["string"],
  "transcript": [
    {
      "role": "user" | "assistant",
      "content": "string"
    }
  ],
  "submittedAt": "ISO 8601 timestamp"
}
```

## Rate Limits & Caps

Default limits (configurable in `/api/chat.js`):

- **Chats per IP**: 5 per hour (sliding window)
- **User turns per chat**: 15 maximum
- **Characters per message**: 2000 maximum
- **AI response tokens**: 500 maximum

## Troubleshooting

### Chat doesn't load
- Check that `XAI_API_KEY` is set correctly
- Verify the API key is active in console.x.ai
- Check Vercel function logs for errors

### Turnstile fails
- Verify `REACT_APP_TURNSTILE_SITE_KEY` matches your domain
- Check `TURNSTILE_SECRET_KEY` is correct
- Ensure domain is added to Turnstile site configuration

### Rate limit errors
- Check Upstash Redis is configured
- Verify `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`
- Monitor Redis usage in Upstash console

### Email not arriving
- Verify Zoho SMTP credentials
- Check spam/junk folder
- Test SMTP connection: `telnet smtp.zoho.com 465`
- Check Vercel function logs for errors

### Webhook not receiving briefs
- Verify `BRIEF_WEBHOOK_URL` is accessible
- Test signature verification logic
- Check webhook endpoint logs
- Ensure endpoint returns 2xx status

## Security Best Practices

1. ✅ Never commit API keys or secrets to git
2. ✅ Use environment variables for all sensitive data
3. ✅ Rotate secrets periodically
4. ✅ Monitor xAI API usage and costs
5. ✅ Set up Vercel log drains for monitoring
6. ✅ Enable Vercel deployment protection
7. ✅ Use HTTPS only
8. ✅ Verify webhook signatures

## Cost Estimation

### Free Tier Coverage
- **Vercel**: Hobby plan (free) - sufficient for this project
- **Upstash Redis**: Free tier - up to 10,000 requests/day
- **Cloudflare Turnstile**: Free - unlimited verifications

### Paid Services
- **xAI API**: Pay-per-token pricing
  - Input: varies by model
  - Output: varies by model
  - Recommend: Start with $20 prepaid, monitor usage
- **Zoho Mail**: Included with your existing email service

## Support

For issues or questions:
- **Email**: hello@butteredbothsides.com
- **Documentation**: See README.md
- **Tests**: Run `node scripts/test-signature.js`

---

Last updated: December 2026
