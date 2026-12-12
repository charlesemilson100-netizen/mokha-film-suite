import { db, eq } from 'sdk/db';
import { EndpointError } from 'sdk';
import { requireUser } from '../lib/auth.js';
import { canWatchVideo } from '../lib/access.js';
import { resolveYandexPlayback } from '../lib/yandex.js';
import { videos } from '../schema.js';

export default async function resolvePlayback(input, ctx) {
  const user = await requireUser(ctx);
  const id = Number(input?.id);
  const video = await db.select().from(videos).where(eq(videos.id, id)).get();
  if (!video || !(await canWatchVideo(user, video))) {
    throw new EndpointError('Видео недоступно', { code: 'NOT_FOUND' });
  }
  try {
    const resolved = await resolveYandexPlayback(video.yandexPublicUrl);
    return { url: resolved.href, kind: resolved.kind || 'direct' };
  } catch (e) {
    throw new EndpointError(e.message || 'Не удалось получить поток', { code: 'YANDEX_ERROR' });
  }
}
