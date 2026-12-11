const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verifyTurnstile({ secret, token, ip, fetchImpl = fetch, log = console }) {
  if (!token || typeof token !== 'string') return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set('remoteip', ip);
    const response = await fetchImpl(SITEVERIFY_URL, { method: 'POST', body });
    const result = await response.json();
    if (!result.success) log.warn('Turnstile rejected token', result['error-codes']);
    return result.success === true;
  } catch (error) {
    log.error('Turnstile verification failed', error);
    return false;
  }
}
