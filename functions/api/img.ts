// Alias lama proxy gambar: /api/img?url=<encoded image url>
// Diteruskan ke stream-scraper-api /proxy agar allowlist & penanganan hotlink
// hanya dikelola di satu tempat (ALLOWLIST_HOSTS di Worker).
interface Env {
  STREAM_API_BASE_URL?: string;
  ANIME_API_BASE_URL?: string;
}

const DEFAULT_STREAM_API_BASE_URL = 'https://apiv2.adamsnyder.my.id';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const incoming = new URL(request.url);
  const target = incoming.searchParams.get('url') || '';

  if (!target) {
    return new Response('Bad url', { status: 400 });
  }

  const base = (
    env.STREAM_API_BASE_URL ||
    env.ANIME_API_BASE_URL ||
    DEFAULT_STREAM_API_BASE_URL
  )
    .trim()
    .replace(/\/+$/, '');

  let proxyUrl: URL;
  try {
    proxyUrl = new URL(`${base}/proxy`);
    proxyUrl.searchParams.set('url', target);
    const referer = incoming.searchParams.get('referer');
    if (referer) proxyUrl.searchParams.set('referer', referer);
  } catch {
    return new Response('Bad url', { status: 400 });
  }

  try {
    const upstream = await fetch(proxyUrl.toString(), {
      headers: {
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
    });

    const type = upstream.headers.get('content-type') || 'application/octet-stream';
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Content-Type': type,
        'Cache-Control':
          upstream.headers.get('cache-control') || 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch {
    return new Response('Fetch failed', { status: 502 });
  }
};
