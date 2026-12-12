import { db, eq } from 'sdk/db';
import { EndpointError } from 'sdk';
import { requireUser, publicUser } from '../lib/auth.js';
import { canWatchVideo } from '../lib/access.js';
import { videos, videoComments } from '../schema.js';
import { loadAppConfig } from '../lib/config.js';

export default async function addComment(input, ctx) {
  const user = await requireUser(ctx);
  const config = await loadAppConfig();
  if (!config.features.comments) {
    throw new EndpointError('Комментарии отключены', { code: 'FEATURE_OFF' });
  }

  const videoId = Number(input?.videoId);
  const body = String(input?.body || '').trim().slice(0, 2000);
  if (!body) throw new EndpointError('Пустой комментарий', { code: 'EMPTY' });

  const video = await db.select().from(videos).where(eq(videos.id, videoId)).get();
  if (!video || !(await canWatchVideo(user, video))) {
    throw new EndpointError('Видео недоступно', { code: 'NOT_FOUND' });
  }

  const row = await db
    .insert(videoComments)
    .values({ videoId, userId: user.id, body, deleted: false })
    .returning()
    .get();

  return {
    comment: {
      id: row.id,
      body: row.body,
      createdAt: row.createdAt,
      userId: user.id,
      author: publicUser(user),
      mine: true,
    },
  };
}
