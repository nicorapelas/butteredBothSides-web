import { MockLanguageModelV3, simulateReadableStream } from 'ai/test';
import { getConfig } from '../../api/_lib/config.mjs';

export const silentLog = { error() {}, warn() {}, info() {} };

export function testConfig(overrides = {}) {
  return {
    ...getConfig({
      XAI_API_KEY: 'test-xai-key',
      CHAT_SESSION_SECRET: 'test-session-secret',
      TURNSTILE_SECRET_KEY: 'test-turnstile-secret',
      BRIEF_WEBHOOK_URL: 'https://hooks.example.com/briefs',
      BRIEF_WEBHOOK_SECRET: 'test-webhook-secret',
    }),
    ...overrides,
  };
}

const usage = { inputTokens: { total: 10 }, outputTokens: { total: 20 } };
const finishReason = { unified: 'stop', raw: 'stop' };

export function streamingModel(chunks) {
  return new MockLanguageModelV3({
    doStream: async () => ({
      stream: simulateReadableStream({
        chunks: [
          { type: 'text-start', id: 't' },
          ...chunks.map((delta) => ({ type: 'text-delta', id: 't', delta })),
          { type: 'text-end', id: 't' },
          { type: 'finish', finishReason, usage },
        ],
      }),
    }),
  });
}

export function jsonModel(object) {
  return new MockLanguageModelV3({
    doGenerate: async () => ({
      content: [{ type: 'text', text: JSON.stringify(object) }],
      finishReason,
      usage,
      warnings: [],
    }),
  });
}

export function failingModel(message = 'provider down') {
  return new MockLanguageModelV3({
    doGenerate: async () => {
      throw new Error(message);
    },
  });
}

export function fakeLimits({ newChat = { ok: true }, turns = null, claim = true } = {}) {
  const calls = { checkNewChat: [], countTurn: [], claimBrief: [] };
  return {
    calls,
    enabled: true,
    async checkNewChat(ip) {
      calls.checkNewChat.push(ip);
      return newChat;
    },
    async countTurn(sessionId) {
      calls.countTurn.push(sessionId);
      return turns;
    },
    async claimBrief(sessionId) {
      calls.claimBrief.push(sessionId);
      return claim;
    },
  };
}

export function postJson(url, body, headers = {}) {
  return new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-real-ip': '203.0.113.7', ...headers },
    body: JSON.stringify(body),
  });
}

export const SAMPLE_TRANSCRIPT = [
  { role: 'user', content: 'I need a stock system for my hardware store in Randburg.' },
  { role: 'assistant', content: 'Lekker! Who will use it day to day?' },
  { role: 'user', content: 'Me and three staff. My name is Thandi Mokoena, thandi@example.co.za.' },
  { role: 'assistant', content: 'Thanks Thandi. Happy for us to keep these details to contact you? <<READY>>' },
  { role: 'user', content: 'Yes, that is fine.' },
];
