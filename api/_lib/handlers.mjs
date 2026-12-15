import { createSessionToken, verifySessionToken } from './crypto.mjs';
import { SYSTEM_PROMPT, clientIp, sanitiseTranscript } from './interview.mjs';
import { applyConfirmedContact, buildBrief, readConfirmedContact } from './brief.mjs';

const MESSAGES = {
  invalid_request: "That request didn't look right.",
  invalid_messages: "That message didn't look right.",
  rejected: 'Sorry, that message could not be sent.',
  unavailable: "The project chat isn't available right now.",
  verification_failed: "We couldn't confirm you're human.",
  session_expired: 'This chat session has expired.',
  rate_limited: "You've started a few chats in the last hour.",
  daily_cap: 'The project chat has had a busy day and is resting until tomorrow.',
  turn_limit: "That's as long as one chat can go.",
  message_too_long: 'That message is too long.',
  consent_required: 'Please tick the consent box first.',
  missing_email: 'Nico needs an email address to reply to.',
  missing_name: 'Please add your name.',
  invalid_contact: 'Please check the contact details.',
  already_submitted: 'This brief has already been sent.',
};

const STATUS = {
  invalid_request: 400,
  invalid_messages: 400,
  rejected: 400,
  unavailable: 503,
  verification_failed: 403,
  session_expired: 401,
  rate_limited: 429,
  daily_cap: 429,
  turn_limit: 429,
  message_too_long: 413,
  consent_required: 400,
  missing_email: 422,
  missing_name: 422,
  invalid_contact: 422,
  already_submitted: 409,
};

const NO_STORE = { 'Cache-Control': 'no-store' };

function errorResponse(code) {
  return Response.json({ code, error: MESSAGES[code] }, { status: STATUS[code], headers: NO_STORE });
}

async function readJson(request) {
  if (request.method !== 'POST') return null;
  try {
    const body = await request.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

const honeypotFilled = (body) => typeof body.website === 'string' && body.website.trim() !== '';

async function startSession({ config, limits, ip }) {
  const allowed = await limits.checkNewChat(ip);
  if (!allowed.ok) return allowed;
  const { token, sessionId } = await createSessionToken(config.sessionSecret, config.sessionTtlSeconds);
  return { ok: true, token, sessionId };
}

// Called by the human check shown when the chat modal opens, so the visitor
// passes Turnstile and the new-chat limits before the chat appears.
export function createSessionHandler({ config, limits, verifyTurnstile, log = console }) {
  return async function handleSession(request) {
    const body = await readJson(request);
    if (!body) return errorResponse('invalid_request');
    if (honeypotFilled(body)) {
      log.warn('Chat session rejected: honeypot filled');
      return errorResponse('rejected');
    }
    if (!config.xaiApiKey || !config.sessionSecret) return errorResponse('unavailable');

    const started = await startSession({
      config,
      limits,
      ip: clientIp(request.headers),
    });
    if (!started.ok) return errorResponse(started.code);
    return Response.json({ sessionToken: started.token }, { headers: NO_STORE });
  };
}

export function createChatHandler({ config, limits, verifyTurnstile, getModel, streamText, log = console }) {
  return async function handleChat(request) {
    const body = await readJson(request);
    if (!body) return errorResponse('invalid_request');
    if (honeypotFilled(body)) {
      log.warn('Chat rejected: honeypot filled');
      return errorResponse('rejected');
    }
    if (!config.xaiApiKey || !config.sessionSecret) return errorResponse('unavailable');

    const transcript = sanitiseTranscript(body.messages, config);
    if (!transcript.ok) return errorResponse(transcript.code);
    if (transcript.messages[transcript.messages.length - 1].role !== 'user') {
      return errorResponse('invalid_messages');
    }

    const ip = clientIp(request.headers);
    let sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken : null;
    let sessionId;

    if (sessionToken) {
      const session = await verifySessionToken(config.sessionSecret, sessionToken);
      if (!session) return errorResponse('session_expired');
      sessionId = session.sessionId;
    } else {
      if (transcript.userTurns !== 1) return errorResponse('session_expired');
      const started = await startSession({ config, limits, ip });
      if (!started.ok) return errorResponse(started.code);
      ({ token: sessionToken, sessionId } = started);
    }

    const turns = await limits.countTurn(sessionId);
    if (turns !== null && turns > config.maxUserTurns) return errorResponse('turn_limit');

    const result = streamText({
      model: getModel(config.model),
      system: SYSTEM_PROMPT,
      messages: transcript.messages,
      maxOutputTokens: config.maxOutputTokens,
      temperature: 0.6,
      onError: ({ error }) => log.error(`Chat ${sessionId}: stream failed`, error),
    });

    return result.toTextStreamResponse({
      headers: { ...NO_STORE, 'X-Chat-Session': sessionToken },
    });
  };
}

function settle(result) {
  if (result.status === 'rejected') return { ok: false, error: String(result.reason?.message || result.reason) };
  return result.value;
}

export function createSubmitBriefHandler({
  config,
  limits,
  getModel,
  deliverWebhook,
  deliverEmail,
  log = console,
  now = () => new Date(),
}) {
  return async function handleSubmitBrief(request) {
    const body = await readJson(request);
    if (!body) return errorResponse('invalid_request');
    if (honeypotFilled(body)) {
      log.warn('Brief rejected: honeypot filled');
      return Response.json({ ok: true, delivered: 0 }, { headers: NO_STORE });
    }
    if (body.consent !== true) return errorResponse('consent_required');
    if (!config.sessionSecret) return errorResponse('unavailable');

    const session = await verifySessionToken(config.sessionSecret, body.sessionToken);
    if (!session) return errorResponse('session_expired');

    const transcript = sanitiseTranscript(body.transcript, config);
    if (!transcript.ok) return errorResponse(transcript.code);

    let confirmed = null;
    if (body.contact !== undefined) {
      const parsed = readConfirmedContact(body.contact);
      if (!parsed.ok) return errorResponse(parsed.code);
      confirmed = parsed.contact;
    }

    const brief = applyConfirmedContact(
      await buildBrief({
        model: config.xaiApiKey ? getModel(config.briefModel) : null,
        messages: transcript.messages,
        sessionId: session.sessionId,
        maxOutputTokens: config.briefMaxOutputTokens,
        now: now(),
        log,
      }),
      confirmed
    );
    if (!brief.contact.email) return errorResponse('missing_email');

    if (!(await limits.claimBrief(session.sessionId))) return errorResponse('already_submitted');

    const [webhook, email] = (
      await Promise.allSettled([deliverWebhook(brief), deliverEmail(brief)])
    ).map(settle);

    for (const [channel, outcome] of [['webhook', webhook], ['email', email]]) {
      if (!outcome.ok) log.error(`Brief ${brief.id}: ${channel} delivery failed: ${outcome.error}`);
    }
    const delivered = [webhook, email].filter((o) => o.ok).length;
    if (delivered === 0) {
      log.error(`Brief ${brief.id} was not delivered by any channel (contact: ${brief.contact.email})`);
    }

    return Response.json({ ok: true, id: brief.id, delivered }, { headers: NO_STORE });
  };
}
