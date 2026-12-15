import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyConfirmedContact,
  buildBrief,
  readConfirmedContact,
  deliverEmail,
  deliverWebhook,
  formatBriefHtml,
  formatBriefText,
} from '../../api/_lib/brief.mjs';
import { signWebhookBody } from '../../api/_lib/crypto.mjs';
import { sanitiseTranscript } from '../../api/_lib/interview.mjs';
import { SAMPLE_TRANSCRIPT, failingModel, jsonModel, silentLog } from './helpers.mjs';

const NOW = new Date('2026-12-11T10:00:00.000Z');
const MESSAGES = sanitiseTranscript(SAMPLE_TRANSCRIPT, { maxUserTurns: 15, maxMessageChars: 2000 }).messages;

const EXTRACTED = {
  contact: { name: 'Thandi Mokoena', email: 'thandi@example.co.za', phone: null, company: null },
  projectSummary: 'A stock management system for a hardware store in Randburg.',
  audience: 'The owner and three staff',
  currentState: null,
  goals: ['Know what is in stock'],
  features: ['Stock counts', 'Low-stock alerts'],
  timeline: null,
  budgetBand: 'R50k – R150k',
  openQuestions: ['What do they use today?'],
};

test('builds a structured brief from the AI output and keeps the transcript verbatim', async () => {
  const brief = await buildBrief({
    model: jsonModel(EXTRACTED),
    messages: MESSAGES,
    sessionId: 'sess-1',
    maxOutputTokens: 1000,
    now: NOW,
  });

  assert.equal(brief.generation, 'ai');
  assert.equal(brief.id, 'sess-1');
  assert.equal(brief.submittedAt, NOW.toISOString());
  assert.deepEqual(brief.contact, EXTRACTED.contact);
  assert.equal(brief.projectSummary, EXTRACTED.projectSummary);
  assert.deepEqual(brief.features, EXTRACTED.features);
  assert.equal(brief.budgetBand, 'R50k – R150k');
  assert.deepEqual(brief.consent, { popia: true, method: 'checkbox', consentedAt: NOW.toISOString() });
  assert.equal(brief.transcript.length, 5);
  assert.equal(brief.transcript[0].content, SAMPLE_TRANSCRIPT[0].content);
  assert.ok(!brief.transcript[3].content.includes('<<READY>>'));
});

test('ignores an invented email from the model and uses one the visitor actually typed', async () => {
  const brief = await buildBrief({
    model: jsonModel({ ...EXTRACTED, contact: { ...EXTRACTED.contact, email: 'not an email' }, budgetBand: 'R2m' }),
    messages: MESSAGES,
    sessionId: 's',
    maxOutputTokens: 1000,
    now: NOW,
    log: silentLog,
  });
  assert.equal(brief.contact.email, 'thandi@example.co.za');
  assert.equal(brief.budgetBand, 'Other: R2m');
});

test('falls back to a transcript-only brief when the model fails or is not configured', async () => {
  for (const model of [failingModel(), null]) {
    const brief = await buildBrief({
      model,
      messages: MESSAGES,
      sessionId: 's',
      maxOutputTokens: 1000,
      now: NOW,
      log: silentLog,
    });
    assert.equal(brief.generation, 'fallback');
    assert.equal(brief.contact.email, 'thandi@example.co.za');
    assert.equal(brief.projectSummary, SAMPLE_TRANSCRIPT[0].content);
    assert.match(brief.openQuestions[0], /automatic summary failed/i);
    assert.equal(brief.transcript.length, 5);
  }
});

test('confirmed contact details from the form replace the extracted ones', async () => {
  const brief = await buildBrief({
    model: jsonModel(EXTRACTED),
    messages: MESSAGES,
    sessionId: 's',
    maxOutputTokens: 1000,
    now: NOW,
  });
  const parsed = readConfirmedContact({
    name: 'Thandi M.',
    email: 'hello@example.co.za',
    phone: '082 555 0142',
    company: '',
  });
  assert.equal(parsed.ok, true);
  const confirmed = applyConfirmedContact(brief, parsed.contact);
  assert.deepEqual(confirmed.contact, {
    name: 'Thandi M.',
    email: 'hello@example.co.za',
    phone: '082 555 0142',
    company: null,
  });
  assert.equal(readConfirmedContact({ name: '', email: 'a@b.co', phone: '' }).code, 'missing_name');
  assert.equal(readConfirmedContact({ name: 'Thandi', email: 'nope', phone: '' }).code, 'missing_email');
});

test('email formats escape visitor-supplied HTML', async () => {
  const messages = [{ role: 'user', content: '<script>alert(1)</script> build me <b>stuff</b> x@y.co' }];
  const brief = await buildBrief({ model: null, messages, sessionId: 's', maxOutputTokens: 1, now: NOW, log: silentLog });
  const html = formatBriefHtml(brief);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(formatBriefText(brief).includes('<script>alert(1)</script>'));
});

test('webhook delivery signs the exact body it sends', async () => {
  const brief = await buildBrief({ model: jsonModel(EXTRACTED), messages: MESSAGES, sessionId: 's', maxOutputTokens: 1, now: NOW });
  let request;
  const fetchImpl = async (url, init) => {
    request = { url, ...init };
    return new Response('ok', { status: 200 });
  };

  const result = await deliverWebhook({ url: 'https://hooks.example.com', secret: 'whsec', brief, fetchImpl });
  assert.deepEqual(result, { ok: true });
  assert.equal(request.headers['Content-Type'], 'application/json');
  assert.equal(request.headers['X-Brief-Signature'], await signWebhookBody('whsec', request.body));
  assert.deepEqual(JSON.parse(request.body), brief);

  const failed = await deliverWebhook({
    url: 'https://hooks.example.com',
    secret: 'whsec',
    brief,
    fetchImpl: async () => new Response('nope', { status: 500 }),
  });
  assert.deepEqual(failed, { ok: false, error: 'HTTP 500' });
  assert.equal((await deliverWebhook({ url: '', secret: '', brief })).skipped, true);
});

test('email delivery sends a readable copy with the visitor as reply-to', async () => {
  const brief = await buildBrief({ model: jsonModel(EXTRACTED), messages: MESSAGES, sessionId: 's', maxOutputTokens: 1, now: NOW });
  const sent = [];
  const transport = { sendMail: async (mail) => sent.push(mail) };

  assert.deepEqual(
    await deliverEmail({ transport, from: 'hello@butteredbothsides.com', to: 'hello@butteredbothsides.com', brief }),
    { ok: true }
  );
  assert.equal(sent[0].to, 'hello@butteredbothsides.com');
  assert.equal(sent[0].replyTo, 'thandi@example.co.za');
  assert.equal(sent[0].subject, 'New project brief: Thandi Mokoena');
  assert.match(sent[0].text, /MUST-HAVE FEATURES\n• Stock counts/);
  assert.match(sent[0].text, /FULL TRANSCRIPT/);
  assert.equal((await deliverEmail({ transport: null, brief })).skipped, true);
});
