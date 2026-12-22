import { createMiddleware } from 'hono/factory';
import { jsonError } from '../lib/http';
import type { AppEnv } from '../types';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Reject cross-site mutations: Origin must match the request origin.
 * Local dev hosts (localhost/127.0.0.1) are allowed against each other.
 */
export const validateOrigin = createMiddleware<AppEnv>(async (c, next) => {
  if (!MUTATING.has(c.req.method)) return next();

  const origin = c.req.header('Origin');
  const requestUrl = new URL(c.req.url);
  const requestOrigin = requestUrl.origin;

  if (!origin) {
    return jsonError(c, 'FORBIDDEN', 'Origin header wajib untuk mutasi');
  }

  let allowed = origin === requestOrigin;
  if (!allowed) {
    try {
      const o = new URL(origin);
      const r = new URL(requestOrigin);
      const localHosts = new Set(['localhost', '127.0.0.1']);
      allowed =
        o.protocol === r.protocol &&
        o.port === r.port &&
        localHosts.has(o.hostname) &&
        localHosts.has(r.hostname);
    } catch {
      allowed = false;
    }
  }

  if (!allowed) {
    return jsonError(c, 'FORBIDDEN', 'Origin tidak diizinkan');
  }
  return next();
});
