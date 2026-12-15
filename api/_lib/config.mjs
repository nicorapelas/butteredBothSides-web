const positiveInt = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export function getConfig(env = process.env) {
  const model = env.AI_MODEL || 'grok-4.3';
  return {
    xaiApiKey: env.XAI_API_KEY || '',
    model,
    briefModel: env.AI_BRIEF_MODEL || model,

    turnstileSecret: env.TURNSTILE_SECRET_KEY || '',
    // Signs chat session tokens. Falls back to other server-only secrets so the
    // chat works without yet another variable, but a dedicated value is better.
    sessionSecret: env.CHAT_SESSION_SECRET || env.TURNSTILE_SECRET_KEY || env.XAI_API_KEY || '',

    // The Vercel Marketplace Upstash integration injects KV_REST_API_*; a
    // database created directly in Upstash uses UPSTASH_REDIS_REST_*.
    redisUrl: env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || '',
    redisToken: env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || '',

    chatsPerIpPerHour: positiveInt(env.CHAT_RATE_LIMIT_PER_HOUR, 3),
    dailyChatCap: positiveInt(env.CHAT_DAILY_CAP, 100),
    maxUserTurns: positiveInt(env.CHAT_MAX_USER_TURNS, 15),
    maxMessageChars: positiveInt(env.CHAT_MAX_MESSAGE_CHARS, 2000),
    maxOutputTokens: positiveInt(env.CHAT_MAX_OUTPUT_TOKENS, 400),
    briefMaxOutputTokens: positiveInt(env.BRIEF_MAX_OUTPUT_TOKENS, 1500),
    sessionTtlSeconds: 2 * 60 * 60,

    webhookUrl: env.BRIEF_WEBHOOK_URL || '',
    webhookSecret: env.BRIEF_WEBHOOK_SECRET || '',

    smtp: {
      host: env.ZOHO_SMTP_HOST || '',
      port: positiveInt(env.ZOHO_SMTP_PORT, 465),
      user: env.ZOHO_SMTP_USER || '',
      password: env.ZOHO_SMTP_PASSWORD || '',
    },
    briefEmailTo: env.BRIEF_EMAIL_TO || 'hello@butteredbothsides.com',
  };
}
