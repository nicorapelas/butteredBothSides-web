import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streamText } from 'ai';
import {
  createChatHandler,
  createSessionHandler,
  createSubmitBriefHandler,
} from '../../api/_lib/handlers.mjs';
import { createSessionToken } from '../../api/_lib/crypto.mjs';
import {
  SAMPLE_TRANSCRIPT,
  fakeLimits,
  jsonModel,
  postJson,
  silentLog,
  streamingModel,
  testConfig,
} from './helpers.mjs';

const CHAT_URL = 'https://example.com/api/chat';
const BRIEF_URL = 'https://example.com/api/submit-brief';
const SESSION_URL = 'https://example.com/api/chat-session';
const firstMessage = [{ role: 'user', content: 'I want a booking site for my salon.' }];

function chatHandler({ config = testConfig(), limits = fakeLimits(), human = true, model } = {}) {
  const turnstileCalls = [];
  const handler = createChatHandler({
    config,
    limits,
    verifyTurnstile: async (args) => {
      turnstileCalls.push(args);
      return human;
    },
    getModel: () => model || streamingModel(['Lekker! ', 'Who is it for?']),
    streamText,
    log: silentLog,
  });
  return { handler, turnstileCalls, limits };
}

async function errorCode(response) {
  return (await response.json()).code;
}

test('a first message is verified, rate-limited and streamed with a session token', async () => {
  const { handler, turnstileCalls, limits } = chatHandler();
  const response = await handler(postJson(CHAT_URL, { messages: firstMessage, turnstileToken: 'ts-ok' }));

  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'Lekker! Who is it for?');
  assert.ok(response.headers.get('x-chat-session'));
  assert.equal(turnstileCalls[0].token, 'ts-ok');
  assert.equal(turnstileCalls[0].ip, '203.0.113.7');
  assert.deepEqual(limits.calls.checkNewChat, ['203.0.113.7']);
  assert.equal(limits.calls.countTurn.length, 1);
});

test('follow-up messages use the session and skip Turnstile and the new-chat limits', async () => {
  const config = testConfig();
  const { token } = await createSessionToken(config.sessionSecret, 3600);
  const { handler, turnstileCalls, limits } = chatHandler({ config });
  const response = await handler(postJson(CHAT_URL, { messages: SAMPLE_TRANSCRIPT, sessionToken: token }));

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-chat-session'), token);
  assert.equal(turnstileCalls.length, 0);
  assert.equal(limits.calls.checkNewChat.length, 0);
});

test('chat rejects bots, failed verification, missing sessions and forged tokens', async () => {
  let { handler } = chatHandler();
  let response = await handler(postJson(CHAT_URL, { messages: firstMessage, website: 'http://spam' }));
  assert.equal(await errorCode(response), 'rejected');

  ({ handler } = chatHandler({ human: false }));
  response = await handler(postJson(CHAT_URL, { messages: firstMessage }));
  assert.equal(response.status, 403);
  assert.equal(await errorCode(response), 'verification_failed');

  ({ handler } = chatHandler());
  response = await handler(postJson(CHAT_URL, { messages: SAMPLE_TRANSCRIPT, turnstileToken: 'ts' }));
  assert.equal(await errorCode(response), 'session_expired');

  response = await handler(postJson(CHAT_URL, { messages: SAMPLE_TRANSCRIPT, sessionToken: 'forged.token' }));
  assert.equal(response.status, 401);
});

test('chat enforces the rate limit, daily cap, turn cap and message length', async () => {
  for (const code of ['rate_limited', 'daily_cap']) {
    const { handler } = chatHandler({ limits: fakeLimits({ newChat: { ok: false, code } }) });
    const response = await handler(postJson(CHAT_URL, { messages: firstMessage, turnstileToken: 'ts' }));
    assert.equal(response.status, 429);
    assert.equal(await errorCode(response), code);
  }

  const config = testConfig({ maxUserTurns: 3 });
  const { token } = await createSessionToken(config.sessionSecret, 3600);
  let { handler } = chatHandler({ config, limits: fakeLimits({ turns: 4 }) });
  let response = await handler(postJson(CHAT_URL, { messages: SAMPLE_TRANSCRIPT, sessionToken: token }));
  assert.equal(await errorCode(response), 'turn_limit');

  const tooMany = [];
  for (let i = 0; i < 4; i += 1) tooMany.push({ role: 'user', content: `m${i}` }, { role: 'assistant', content: 'ok' });
  tooMany.pop();
  ({ handler } = chatHandler({ config }));
  response = await handler(postJson(CHAT_URL, { messages: tooMany, sessionToken: token }));
  assert.equal(await errorCode(response), 'turn_limit');

  response = await handler(
    postJson(CHAT_URL, { messages: [{ role: 'user', content: 'x'.repeat(2001) }], turnstileToken: 'ts' })
  );
  assert.equal(response.status, 413);
});

test('chat reports unavailable without an xAI key, and skips Turnstile when not configured', async () => {
  let { handler } = chatHandler({ config: testConfig({ xaiApiKey: '' }) });
  let response = await handler(postJson(CHAT_URL, { messages: firstMessage }));
  assert.equal(response.status, 503);
  assert.equal(await errorCode(response), 'unavailable');

  let turnstileCalls;
  ({ handler, turnstileCalls } = chatHandler({ config: testConfig({ turnstileSecret: '' }) }));
  response = await handler(postJson(CHAT_URL, { messages: firstMessage }));
  assert.equal(response.status, 200);
  assert.equal(turnstileCalls.length, 0);
});

function sessionHandler({ config = testConfig(), limits = fakeLimits(), human = true } = {}) {
  const turnstileCalls = [];
  const handler = createSessionHandler({
    config,
    limits,
    verifyTurnstile: async (args) => {
      turnstileCalls.push(args);
      return human;
    },
    log: silentLog,
  });
  return { handler, turnstileCalls, limits, config };
}

test('the human check at chat open issues a session that the chat accepts', async () => {
  const { handler, turnstileCalls, limits, config } = sessionHandler();
  const response = await handler(postJson(SESSION_URL, { turnstileToken: 'ts-ok' }));
  assert.equal(response.status, 200);
  const { sessionToken } = await response.json();
  assert.equal(turnstileCalls[0].token, 'ts-ok');
  assert.deepEqual(limits.calls.checkNewChat, ['203.0.113.7']);

  const chat = chatHandler({ config });
  const reply = await chat.handler(postJson(CHAT_URL, { messages: firstMessage, sessionToken }));
  assert.equal(reply.status, 200);
  assert.equal(chat.turnstileCalls.length, 0);
  assert.equal(chat.limits.calls.checkNewChat.length, 0);
});

test('the human check rejects failed or missing Turnstile, bots and limited visitors', async () => {
  let { handler } = sessionHandler({ human: false });
  let response = await handler(postJson(SESSION_URL, {}));
  assert.equal(response.status, 403);
  assert.equal(await errorCode(response), 'verification_failed');

  ({ handler } = sessionHandler());
  response = await handler(postJson(SESSION_URL, { turnstileToken: 'ts', website: 'spam' }));
  assert.equal(await errorCode(response), 'rejected');

  ({ handler } = sessionHandler({ limits: fakeLimits({ newChat: { ok: false, code: 'daily_cap' } }) }));
  response = await handler(postJson(SESSION_URL, { turnstileToken: 'ts' }));
  assert.equal(response.status, 429);
  assert.equal(await errorCode(response), 'daily_cap');

  ({ handler } = sessionHandler({ config: testConfig({ xaiApiKey: '' }) }));
  response = await handler(postJson(SESSION_URL, { turnstileToken: 'ts' }));
  assert.equal(await errorCode(response), 'unavailable');
});

const EXTRACTED = {
  contact: { name: 'Thandi Mokoena', email: 'thandi@example.co.za', phone: null, company: null },
  projectSummary: 'Stock system for a hardware store.',
  audience: null,
  currentState: null,
  goals: [],
  features: ['Stock counts'],
  timeline: null,
  budgetBand: null,
  openQuestions: [],
};

async function briefSetup({ webhook = { ok: true }, email = { ok: true }, limits = fakeLimits(), extracted = EXTRACTED } = {}) {
  const config = testConfig();
  const { token, sessionId } = await createSessionToken(config.sessionSecret, 3600);
  const delivered = { webhook: [], email: [] };
  const errors = [];
  const handler = createSubmitBriefHandler({
    config,
    limits,
    getModel: () => jsonModel(extracted),
    deliverWebhook: async (brief) => {
      delivered.webhook.push(brief);
      if (webhook instanceof Error) throw webhook;
      return webhook;
    },
    deliverEmail: async (brief) => {
      delivered.email.push(brief);
      return email;
    },
    log: { ...silentLog, error: (message) => errors.push(message) },
  });
  return { handler, token, sessionId, delivered, errors, limits };
}

test('a consented brief is generated on the server and sent to both channels', async () => {
  const { handler, token, sessionId, delivered } = await briefSetup();
  const response = await handler(postJson(BRIEF_URL, { sessionToken: token, transcript: SAMPLE_TRANSCRIPT, consent: true }));

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, id: sessionId, delivered: 2 });
  assert.equal(delivered.webhook[0], delivered.email[0]);
  assert.equal(delivered.webhook[0].contact.name, 'Thandi Mokoena');
  assert.equal(delivered.webhook[0].transcript.length, 5);
});

test('if one delivery fails it is logged and the visitor is still thanked', async () => {
  const { handler, token, errors } = await briefSetup({ webhook: new Error('connect ECONNREFUSED') });
  const response = await handler(postJson(BRIEF_URL, { sessionToken: token, transcript: SAMPLE_TRANSCRIPT, consent: true }));

  assert.equal(response.status, 200);
  assert.equal((await response.json()).delivered, 1);
  assert.match(errors[0], /webhook delivery failed: connect ECONNREFUSED/);
});

test('brief submission requires consent, a valid session and an email, and only sends once', async () => {
  let { handler, token, delivered } = await briefSetup();
  let response = await handler(postJson(BRIEF_URL, { sessionToken: token, transcript: SAMPLE_TRANSCRIPT, consent: false }));
  assert.equal(await errorCode(response), 'consent_required');

  response = await handler(postJson(BRIEF_URL, { sessionToken: 'bad', transcript: SAMPLE_TRANSCRIPT, consent: true }));
  assert.equal(await errorCode(response), 'session_expired');

  response = await handler(postJson(BRIEF_URL, { sessionToken: token, transcript: SAMPLE_TRANSCRIPT, consent: true, website: 'x' }));
  assert.equal(response.status, 200);
  assert.equal(delivered.webhook.length, 0);

  ({ handler, token } = await briefSetup({
    extracted: { ...EXTRACTED, contact: { name: 'No Email', email: null, phone: null, company: null } },
  }));
  response = await handler(
    postJson(BRIEF_URL, { sessionToken: token, transcript: [{ role: 'user', content: 'Build me an app' }], consent: true })
  );
  assert.equal(response.status, 422);
  assert.equal(await errorCode(response), 'missing_email');

  ({ handler, token } = await briefSetup({ limits: fakeLimits({ claim: false }) }));
  response = await handler(postJson(BRIEF_URL, { sessionToken: token, transcript: SAMPLE_TRANSCRIPT, consent: true }));
  assert.equal(await errorCode(response), 'already_submitted');
});
