# Buttered Both Sides

A software development studio website featuring an AI-powered project interviewer.

## Features

- **Studio showcase**: Case studies, services, and about sections
- **AI project interviewer**: Conversational chat powered by xAI's Grok
- **Dual delivery**: Project briefs sent via webhook (with HMAC signature) and email
- **Abuse protection**: Cloudflare Turnstile, honeypot, rate limiting, and message caps
- **Privacy-first**: POPIA-compliant data handling

## Tech Stack

- **Frontend**: React (Create React App)
- **Backend**: Vercel Serverless Functions
- **AI**: Vercel AI SDK + xAI provider (Grok 4.3)
- **Rate limiting**: Upstash Redis
- **Email**: Nodemailer + Zoho SMTP
- **Bot protection**: Cloudflare Turnstile

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and `.env.local`:

```bash
cp .env.example .env
cp .env.example .env.local
```

Then fill in the values:

#### xAI API Key

1. Go to [console.x.ai](https://console.x.ai)
2. Create an account or sign in
3. Navigate to API Keys
4. Create a new API key
5. **Important**: Set up prepaid credits and disable auto top-up to control costs
6. Add the key to `XAI_API_KEY` in your `.env` files

#### Cloudflare Turnstile

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Navigate to Turnstile
3. Create a new site
4. Copy the Site Key to `REACT_APP_TURNSTILE_SITE_KEY`
5. Copy the Secret Key to `TURNSTILE_SECRET_KEY`

#### Upstash Redis (via Vercel Marketplace)

1. In your Vercel project dashboard, go to the Integrations tab
2. Add the Upstash Redis integration
3. Connect it to your project
4. The environment variables will be automatically set in Vercel
5. For local development, copy the values to your `.env.local`:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

Alternatively, create directly at [console.upstash.com](https://console.upstash.com/).

#### Zoho SMTP

1. Go to [Zoho Mail settings](https://mail.zoho.com/)
2. Navigate to Security > App Passwords
3. Generate a new app-specific password
4. Configure:
   - `ZOHO_SMTP_HOST`: `smtp.zoho.com` (or `smtp.zoho.eu` for EU accounts)
   - `ZOHO_SMTP_PORT`: `465` (SSL) or `587` (TLS)
   - `ZOHO_SMTP_USER`: Your Zoho email address
   - `ZOHO_SMTP_PASSWORD`: The app-specific password you generated

#### Webhook Configuration

1. Set up a webhook endpoint that can receive POST requests with JSON
2. The endpoint will receive project briefs with this structure:

```json
{
  "contact": {
    "name": "string",
    "email": "string",
    "phone": "string (optional)",
    "company": "string (optional)"
  },
  "projectSummary": "string",
  "goals": ["string"],
  "features": ["string"],
  "timeline": "string",
  "budgetBand": "string",
  "openQuestions": ["string"],
  "transcript": [
    { "role": "user", "content": "string" },
    { "role": "assistant", "content": "string" }
  ],
  "submittedAt": "ISO 8601 timestamp"
}
```

3. Requests include an HMAC-SHA256 signature in the header:
   - Header name: `X-Brief-Signature`
   - Format: `sha256=<hmac_hex_digest>`
   - Verify by computing HMAC-SHA256 of the request body using `BRIEF_WEBHOOK_SECRET`

Example verification (Node.js):

```javascript
const crypto = require('crypto');

function verifySignature(body, signature, secret) {
  const expectedSignature = 'sha256=' + 
    crypto.createHmac('sha256', secret)
      .update(body)
      .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}
```

4. Configure:
   - `BRIEF_WEBHOOK_URL`: Your webhook endpoint URL
   - `BRIEF_WEBHOOK_SECRET`: A strong random secret for HMAC signing

### 3. Run Development Server

```bash
npm start
```

The app will open at [http://localhost:3000](http://localhost:3000).

For local API testing with Vercel functions:

```bash
# Install Vercel CLI globally if you haven't
npm install -g vercel

# Run with Vercel dev server (handles /api routes)
vercel dev
```

### 4. Build for Production

```bash
npm run build
```

The build output will be in the `build/` directory.

## Deployment

This project is designed for [Vercel](https://vercel.com/) deployment.

### Deploy to Vercel

1. Push your code to GitHub
2. Import the repository in Vercel
3. Configure environment variables in Vercel project settings
4. Deploy

Vercel will automatically:
- Build the React app
- Deploy serverless functions from `/api`
- Handle environment variables
- Provide preview URLs for pull requests

### Environment Variables in Vercel

Add all variables from `.env.example` to your Vercel project:

1. Go to your Vercel project dashboard
2. Navigate to Settings > Environment Variables
3. Add each variable
4. Redeploy for changes to take effect

## Graceful Degradation

If AI environment variables (`XAI_API_KEY`) are not configured:
- The site will still build and render
- The chat interface will show a fallback message directing users to email
- Email contact link remains available

## Rate Limiting Configuration

Default rate limits (configurable in `/api/chat.js`):
- 5 chats per IP per hour
- 15 user messages maximum per chat
- 2000 characters maximum per message
- 500 tokens maximum per AI response

## Privacy & POPIA Compliance

- Full transcripts are delivered via webhook and email only
- No persistent storage of chat data
- xAI API data retention: 30 days (per their privacy policy, for abuse prevention)
- Clear privacy notice displayed to users
- Consent checkbox required before submission

## Project Structure

```
butteredbothsides.com/
├── api/                    # Vercel serverless functions
│   ├── chat.js            # AI chat endpoint (streaming)
│   └── submit-brief.js    # Brief submission (webhook + email)
├── public/                # Static assets
│   ├── sitemap.xml
│   ├── robots.txt
│   └── index.html
├── src/
│   ├── App.js            # Main app component
│   ├── App.css           # Main styles
│   ├── Chat.js           # Chat component
│   ├── Chat.css          # Chat styles
│   └── index.js
├── .env.example          # Environment variables template
├── package.json
└── README.md
```

## Brief Schema

When a user completes the chat interview and submits consent, a structured brief is generated:

```typescript
interface Brief {
  contact: {
    name: string;
    email: string;
    phone?: string;
    company?: string;
  };
  projectSummary: string;
  goals: string[];
  features: string[];
  timeline: string;
  budgetBand: string;
  openQuestions: string[];
  transcript: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
  submittedAt: string; // ISO 8601
}
```

## Webhook Signature Verification

The `X-Brief-Signature` header format is:

```
X-Brief-Signature: sha256=<hmac_hex_digest>
```

Where `<hmac_hex_digest>` is the HMAC-SHA256 hex digest of the raw request body, using `BRIEF_WEBHOOK_SECRET` as the key.

## Support

For questions or issues, contact [hello@butteredbothsides.com](mailto:hello@butteredbothsides.com).

## License

© 2026 Buttered Both Sides. All rights reserved.
