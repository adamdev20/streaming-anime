import { Hono } from 'hono';
import { failure, success } from './lib/response';
import { validateOrigin } from './middleware/origin';
import { authRoutes } from './routes/auth';
import { commentRoutes } from './routes/comments';
import { historyRoutes } from './routes/history';
import { leaderboardRoutes } from './routes/leaderboard';
import { listRoutes } from './routes/lists';
import { profileRoutes } from './routes/profile';
import { streamRoutes } from './routes/stream';
import { watchlistRoutes } from './routes/watchlist';
import { xpRoutes } from './routes/xp';
import type { AppEnv } from './types';

const api = new Hono<AppEnv>();

api.use('*', validateOrigin);

api.get('/health', (c) =>
  c.json(
    success({
      status: 'ok',
      service: 'snyderstream-api',
      time: new Date().toISOString(),
    })
  )
);

api.route('/stream', streamRoutes);
api.route('/auth', authRoutes);
api.route('/profile', profileRoutes);
api.route('/watchlist', watchlistRoutes);
api.route('/history', historyRoutes);
api.route('/lists', listRoutes);
api.route('/xp', xpRoutes);
api.route('/leaderboard', leaderboardRoutes);
api.route('/', commentRoutes);

const app = new Hono<AppEnv>();
app.route('/api', api);

app.notFound((c) => {
  if (c.req.path.startsWith('/api/') || c.req.path === '/api') {
    return c.json(
      failure('NOT_FOUND', `Endpoint ${c.req.method} ${c.req.path} tidak ditemukan`),
      404
    );
  }
  return c.json(failure('NOT_FOUND', 'Tidak ditemukan'), 404);
});

app.onError((err, c) => {
  console.error('[api] unhandled error', err);
  return c.json(failure('INTERNAL_ERROR', 'Terjadi kesalahan server'), 500);
});

export default {
  fetch(
    request: Request,
    env: AppEnv['Bindings'],
    ctx: ExecutionContext
  ): Response | Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return app.fetch(request, env, ctx);
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<AppEnv['Bindings']>;
