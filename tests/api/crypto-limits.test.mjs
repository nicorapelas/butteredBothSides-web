import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  createSessionToken,
  signWebhookBody,
  verifySessionToken,
} from '../../api/_lib/crypto.mjs';
import { createLimits } from '../../api/_lib/limits.mjs';
import { getConfig } from '../../api/_lib/config.mjs';
import { silentLog } from './helpers.mjs';

test('webhook signature matches the documented Node.js verification', async () => {
  const secret = 'whsec_test';
  const body = JSON.stringify({ contact: { email: 'a@example.com' }, note: 'ünïcödé ✓' });
  const header = await signWebhookBody(secret, body);

  assert.match(header, /^sha256=[0-9a-f]{64}$/);
  const expected = 'sha256=' + createHmac('sha256', secret).update(body).digest('hex');
  assert.ok(timingSafeEqual(Buffer.from(header), Buffer.from(expected)));
  assert.notEqual(header, await signWebhookBody(secret, body + ' '));
  assert.notEqual(header, await signWebhookBody('other-secret', body));
});

test('session tokens verify, and reject tampering, wrong secrets and expiry', async () => {
  const now = Date.UTC(2026, 11, 11, 8, 0, 0);
  const { token, sessionId } = await createSessionToken('secret', 3600, now);

  assert.deepEqual(await verifySessionToken('secret', token, now + 1000), {
    sessionId,
    expiresAt: now / 1000 + 3600,
  });
  assert.equal(await verifySessionToken('wrong', token, now), null);
  assert.equal(await verifySessionToken('secret', token, now + 3600 * 1000), null);

  const [payload, signature] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ sid: 'attacker', exp: 9999999999 })).toString('base64url');
  assert.equal(await verifySessionToken('secret', `${forged}.${signature}`, now), null);
  assert.equal(await verifySessionToken('secret', `${payload}.${signature}x`, now), null);
  assert.equal(await verifySessionToken('secret', 'not-a-token', now), null);
  assert.equal(await verifySessionToken('secret', undefined, now), null);
});

function limiter(results) {
  const keys = [];
  return {
    keys,
    async limit(key) {
      keys.push(key);
      return { success: results.shift() ?? true };
    },
  };
}

test('new chats are limited per IP first, then by the global daily cap', async () => {
  const ipLimiter = limiter([true, false, true]);
  const dailyLimiter = limiter([true, false]);
  const limits = createLimits({ redis: {}, ipLimiter, dailyLimiter, log: silentLog });

  assert.deepEqual(await limits.checkNewChat('203.0.113.7'), { ok: true });
  assert.deepEqual(await limits.checkNewChat('203.0.113.7'), { ok: false, code: 'rate_limited' });
  assert.deepEqual(await limits.checkNewChat('198.51.100.2'), { ok: false, code: 'daily_cap' });
  assert.deepEqual(ipLimiter.keys, ['203.0.113.7', '203.0.113.7', '198.51.100.2']);
  assert.deepEqual(dailyLimiter.keys, ['all', 'all']);
});

test('turn counter sets an expiry on the first turn and briefs can only be claimed once', async () => {
  const store = new Map();
  const expiries = [];
  const redis = {
    async incr(key) {
      store.set(key, (store.get(key) || 0) + 1);
      return store.get(key);
    },
    async expire(key, seconds) {
      expiries.push([key, seconds]);
    },
    async set(key, value, { nx }) {
      if (nx && store.has(key)) return null;
      store.set(key, value);
      return 'OK';
    },
  };
  const limits = createLimits({ redis, ipLimiter: limiter([]), dailyLimiter: limiter([]), log: silentLog });

  assert.equal(await limits.countTurn('s1'), 1);
  assert.equal(await limits.countTurn('s1'), 2);
  assert.deepEqual(expiries, [['bbs:turns:s1', 7200]]);
  assert.equal(await limits.claimBrief('s1'), true);
  assert.equal(await limits.claimBrief('s1'), false);
});

test('limits are disabled without Redis and fail open on Redis errors', async () => {
  const disabled = createLimits({});
  assert.equal(disabled.enabled, false);
  assert.deepEqual(await disabled.checkNewChat('x'), { ok: true });
  assert.equal(await disabled.countTurn('s'), null);

  const broken = {
    async limit() {
      throw new Error('redis down');
    },
  };
  const failing = createLimits({ redis: {}, ipLimiter: broken, dailyLimiter: broken, log: silentLog });
  assert.deepEqual(await failing.checkNewChat('x'), { ok: true });
});

test('config reads limits from env, with defaults and Vercel KV variable names', () => {
  const defaults = getConfig({});
  assert.equal(defaults.model, 'grok-4.3');
  assert.equal(defaults.chatsPerIpPerHour, 3);
  assert.equal(defaults.dailyChatCap, 100);
  assert.equal(defaults.maxUserTurns, 15);
  assert.equal(defaults.maxMessageChars, 2000);

  const custom = getConfig({
    AI_MODEL: 'grok-x',
    CHAT_RATE_LIMIT_PER_HOUR: '5',
    CHAT_DAILY_CAP: 'nonsense',
    KV_REST_API_URL: 'https://kv.example.com',
    KV_REST_API_TOKEN: 'kv-token',
  });
  assert.equal(custom.model, 'grok-x');
  assert.equal(custom.briefModel, 'grok-x');
  assert.equal(custom.chatsPerIpPerHour, 5);
  assert.equal(custom.dailyChatCap, 100);
  assert.equal(custom.redisUrl, 'https://kv.example.com');
  assert.equal(custom.redisToken, 'kv-token');
});
