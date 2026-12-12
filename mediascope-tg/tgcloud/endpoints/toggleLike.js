import { db, eq, and } from 'sdk/db';
import { EndpointError } from 'sdk';
import { requireUser } from '../lib/auth.js';
import { canWatchVideo } from '../lib/access.js';
import { videos, videoLikes } from '../schema.js';
import { loadAppConfig } from '../lib/config.js';

export default async function toggleLike(input, ctx) {
  const user = await requireUser(ctx);
  const config = await loadAppConfig();
  if (!config.features.likes) throw new EndpointError('Лайки отключены', { code: 'FEATURE_OFF' });

  const videoId = Number(input?.videoId);
  const video = await db.select().from(videos).where(eq(videos.id, videoId)).get();
  if (!video || !(await canWatchVideo(user, video))) {
    throw new EndpointError('Видео недоступно', { code: 'NOT_FOUND' });
  }

  const existing = await db
    .select()
    .from(videoLikes)
    .where(and(eq(videoLikes.userId, user.id), eq(videoLikes.videoId, videoId)))
    .get();

  let liked;
  let likesCount = video.likesCount || 0;
  if (existing) {
    await db.delete(videoLikes).where(eq(videoLikes.id, existing.id));
    likesCount = Math.max(0, likesCount - 1);
    liked = false;
  } else {
    await db.insert(videoLikes).values({ userId: user.id, videoId });
    likesCount += 1;
    liked = true;
  }
  await db.update(videos).set({ likesCount }).where(eq(videos.id, videoId));
  return { liked, likesCount };
}
