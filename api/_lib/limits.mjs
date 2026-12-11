import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const TURNS_TTL_SECONDS = 2 * 60 * 60;
const BRIEF_CLAIM_TTL_SECONDS = 24 * 60 * 60;

export function createRedisLimits(config) {
  if (!config.redisUrl || !config.redisToken) return createLimits({});
  const redis = new Redis({ url: config.redisUrl, token: config.redisToken });
  return createLimits({
    redis,
    ipLimiter: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(config.chatsPerIpPerHour, '1 h'),
      prefix: 'bbs:chat:ip',
    }),
    dailyLimiter: new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(config.dailyChatCap, '1 d'),
      prefix: 'bbs:chat:day',
    }),
  });
}

// Redis errors fail open: the turn and character caps still apply per request,
// and prepaid xAI credits without auto top-up bound the worst case.
export function createLimits({ redis, ipLimiter, dailyLimiter, log = console }) {
  const enabled = Boolean(redis && ipLimiter && dailyLimiter);

  return {
    enabled,

    async checkNewChat(ip) {
      if (!enabled) return { ok: true };
      try {
        const perIp = await ipLimiter.limit(ip || 'unknown');
        if (!perIp.success) return { ok: false, code: 'rate_limited' };
        const daily = await dailyLimiter.limit('all');
        if (!daily.success) return { ok: false, code: 'daily_cap' };
        return { ok: true };
      } catch (error) {
        log.error('Rate limit check failed; allowing chat', error);
        return { ok: true };
      }
    },

    async countTurn(sessionId) {
      if (!enabled) return null;
      try {
        const key = `bbs:turns:${sessionId}`;
        const turns = await redis.incr(key);
        if (turns === 1) await redis.expire(key, TURNS_TTL_SECONDS);
        return turns;
      } catch (error) {
        log.error('Turn counter failed', error);
        return null;
      }
    },

    async claimBrief(sessionId) {
      if (!enabled) return true;
      try {
        const result = await redis.set(`bbs:brief:${sessionId}`, '1', {
          nx: true,
          ex: BRIEF_CLAIM_TTL_SECONDS,
        });
        return result === 'OK';
      } catch (error) {
        log.error('Brief claim failed; allowing submission', error);
        return true;
      }
    },
  };
}
