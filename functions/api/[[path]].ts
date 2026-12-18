interface Env {
  STREAM_API_BASE_URL?: string;
  ANIME_API_BASE_URL?: string;
}

const DEFAULT_STREAM_API_BASE_URL = 'https://apiv2.adamsnyder.my.id';

function resolveBaseUrl(env: Env): string {
  const base = (
    env.STREAM_API_BASE_URL ||
    env.ANIME_API_BASE_URL ||
    DEFAULT_STREAM_API_BASE_URL
  ).trim();
  return base.replace(/\/api\/?$/i, '').replace(/\/+$/, '');
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;

  const corsHeaders: Record<string, string> = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Accept, Authorization, Range, If-Range',
    'Access-Control-Expose-Headers':
      'Content-Range, Accept-Ranges, Content-Length, Content-Type',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        ...corsHeaders,
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  const baseUrl = resolveBaseUrl(env);
  const pathSegments = Array.isArray(params.path)
    ? params.path.join('/')
    : params.path || '';
  const incomingUrl = new URL(request.url);
  const targetUrl = `${baseUrl}/api/${pathSegments}${incomingUrl.search}`;

  const method = request.method.toUpperCase();
  const forwardMethod = method === 'POST' ? 'POST' : 'GET';
  const headers = new Headers();
  headers.set('Accept', request.headers.get('accept') || 'application/json');
  headers.set(
    'User-Agent',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  );
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);

  try {
    const init: RequestInit = { method: forwardMethod, headers };
    if (forwardMethod === 'POST') {
      init.body = await request.arrayBuffer();
    }

    const response = await fetch(targetUrl, init);
    const contentTypeOut =
      response.headers.get('content-type') || 'application/json; charset=utf-8';

    // Jangan cache agresif hasil resolve server / endpoint error.
    const isServerAction = /(?:^|\/)server(?:\/|$)/i.test(pathSegments);
    const cacheControl =
      !response.ok || isServerAction
        ? 'no-store'
        : response.headers.get('cache-control') || 'no-store';

    return new Response(response.body, {
      status: response.status,
      headers: {
        ...corsHeaders,
        'Content-Type': contentTypeOut,
        'Cache-Control': cacheControl,
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        status: false,
        source: null,
        data: null,
        error: {
          code: 'UPSTREAM_ERROR',
          message: `Gagal terhubung ke ${targetUrl}`,
          details: {
            reason: err instanceof Error ? err.message : 'unknown error',
          },
        },
        meta: {
          timestamp: new Date().toISOString(),
        },
      }),
      {
        status: 502,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      }
    );
  }
};
