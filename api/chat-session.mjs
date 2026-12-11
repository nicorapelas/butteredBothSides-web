import { getConfig } from './_lib/config.mjs';
import { createRedisLimits } from './_lib/limits.mjs';
import { verifyTurnstile } from './_lib/turnstile.mjs';
import { createSessionHandler } from './_lib/handlers.mjs';

export const config = { runtime: 'edge' };

const settings = getConfig();

export default createSessionHandler({
  config: settings,
  limits: createRedisLimits(settings),
  verifyTurnstile,
});
