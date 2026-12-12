interface Env {
  ANIME_API_BASE_URL?: string;
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  }

  const baseUrl = (
    env.ANIME_API_BASE_URL || 'https://wajik-anime-api.vercel.app'
  ).replace(/\/$/, '');

  const pathSegments = Array.isArray(params.path)
    ? params.path.join('/')
    : params.path || '';
  const incomingUrl = new URL(request.url);
  const targetUrl = `${baseUrl}/${pathSegments}${incomingUrl.search}`;

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    const body = await response.text();
    const isPlayerEndpoint =
      pathSegments.includes('episode') || pathSegments.includes('server');

    return new Response(body, {
      status: response.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': response.ok
          ? `public, s-maxage=${isPlayerEndpoint ? 120 : 600}, stale-while-revalidate=60`
          : 'no-store',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        statusCode: 502,
        statusMessage: 'Bad Gateway',
        message: `Gagal terhubung ke ${targetUrl}`,
        data: null,
      }),
      {
        status: 502,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
      }
    );
  }
};
