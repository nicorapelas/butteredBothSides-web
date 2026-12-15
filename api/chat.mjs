import { createXai } from '@ai-sdk/xai';
import { streamText } from 'ai';
import { getConfig } from './_lib/config.mjs';
import { createRedisLimits } from './_lib/limits.mjs';
import { verifyTurnstile } from './_lib/turnstile.mjs';
import { createChatHandler } from './_lib/handlers.mjs';

export const config = { runtime: 'edge' };

const settings = getConfig();
const xai = createXai({ apiKey: settings.xaiApiKey });

export default createChatHandler({
  config: settings,
  limits: createRedisLimits(settings),
  verifyTurnstile,
  getModel: (modelId) => xai(modelId),
  streamText,
});
