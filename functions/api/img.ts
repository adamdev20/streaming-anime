// Image proxy untuk poster yang diproteksi hotlink (mis. anichin.*).
// Pemakaian: /api/img?url=<encoded image url>
const ALLOWED_HOST = /(^|\.)(anichin\.[a-z]+|donghive\.vip|wp\.com|sanka[a-z]*\.web\.id)$/i;

export const onRequestGet: PagesFunction = async ({ request }) => {
  const target = new URL(request.url).searchParams.get('url') || '';

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return new Response('Bad url', { status: 400 });
  }

  if (!/^https?:$/.test(parsed.protocol) || !ALLOWED_HOST.test(parsed.hostname)) {
    return new Response('Host not allowed', { status: 403 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        Referer: `${parsed.protocol}//${parsed.hostname}/`,
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/*,*/*;q=0.8',
      },
      cf: { cacheEverything: true, cacheTtl: 86400 },
    } as RequestInit);

    const type = upstream.headers.get('content-type') || '';
    if (!upstream.ok || !type.startsWith('image/')) {
      return new Response('Upstream error', { status: 502 });
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': type,
        'Cache-Control': 'public, max-age=86400, s-maxage=604800',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch {
    return new Response('Fetch failed', { status: 502 });
  }
};
