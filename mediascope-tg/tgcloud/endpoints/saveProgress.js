import { db, eq, and } from 'sdk/db';
import { EndpointError } from 'sdk';
import { requireUser } from '../lib/auth.js';
import { canWatchVideo } from '../lib/access.js';
import { videos, watchProgress } from '../schema.js';

export default async function saveProgress(input, ctx) {
  const user = await requireUser(ctx);
  const videoId = Number(input?.videoId);
  const positionSec = Math.max(0, Math.floor(Number(input?.positionSec) || 0));
  const video = await db.select().from(videos).where(eq(videos.id, videoId)).get();
  if (!video || !(await canWatchVideo(user, video))) {
    throw new EndpointError('Видео недоступно', { code: 'NOT_FOUND' });
  }

  const existing = await db
    .select()
    .from(watchProgress)
    .where(and(eq(watchProgress.userId, user.id), eq(watchProgress.videoId, videoId)))
    .get();

  if (existing) {
    await db
      .update(watchProgress)
      .set({ positionSec, updatedAt: new Date() })
      .where(eq(watchProgress.id, existing.id));
  } else {
    await db.insert(watchProgress).values({ userId: user.id, videoId, positionSec });
  }
  return { ok: true, positionSec };
}
