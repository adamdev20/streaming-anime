import type { Context } from 'hono';
import type { z } from 'zod';
import { failure, STATUS_BY_CODE } from './response';

export type AppContext = Context<any>;

export function jsonError(
  c: AppContext,
  code: keyof typeof STATUS_BY_CODE,
  message: string,
  details?: unknown
) {
  return c.json(failure(code, message, details), STATUS_BY_CODE[code] as 400);
}

export function parseBody<T extends z.ZodType>(
  schema: T,
  value: unknown
):
  | { ok: true; data: z.infer<T> }
  | { ok: false; errors: Array<{ path: string; message: string }> } {
  const result = schema.safeParse(value);
  if (result.success) return { ok: true, data: result.data };
  return {
    ok: false,
    errors: result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  };
}

export function clientIp(c: AppContext): string {
  return c.req.header('CF-Connecting-IP') || '127.0.0.1';
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function readJson(c: AppContext): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}
