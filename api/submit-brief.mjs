import { createXai } from '@ai-sdk/xai';
import nodemailer from 'nodemailer';
import { getConfig } from './_lib/config.mjs';
import { createRedisLimits } from './_lib/limits.mjs';
import { deliverEmail, deliverWebhook } from './_lib/brief.mjs';
import { createSubmitBriefHandler } from './_lib/handlers.mjs';

const settings = getConfig();
const xai = createXai({ apiKey: settings.xaiApiKey });
const { smtp } = settings;
const transport =
  smtp.host && smtp.user && smtp.password
    ? nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.port === 465,
        auth: { user: smtp.user, pass: smtp.password },
      })
    : null;

const handleSubmitBrief = createSubmitBriefHandler({
  config: settings,
  limits: createRedisLimits(settings),
  getModel: (modelId) => xai(modelId),
  deliverWebhook: (brief) =>
    deliverWebhook({ url: settings.webhookUrl, secret: settings.webhookSecret, brief }),
  deliverEmail: (brief) =>
    deliverEmail({ transport, from: smtp.user, to: settings.briefEmailTo, brief }),
});

const SKIPPED_HEADERS = new Set(['content-length', 'transfer-encoding', 'connection', 'host']);

export default async function handler(req, res) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || SKIPPED_HEADERS.has(name.toLowerCase())) continue;
    headers.set(name, Array.isArray(value) ? value.join(', ') : String(value));
  }
  const body =
    req.method === 'POST'
      ? typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body ?? null)
      : undefined;
  const response = await handleSubmitBrief(
    new Request(`https://${req.headers.host || 'localhost'}${req.url}`, { method: req.method, headers, body })
  );
  res.statusCode = response.status;
  response.headers.forEach((value, name) => res.setHeader(name, value));
  res.end(await response.text());
}
