import { db, eq, and } from 'sdk/db';
import { EndpointError } from 'sdk';
import { requireUser, publicUser } from '../lib/auth.js';
import { canWatchVideo, canDownloadVideo } from '../lib/access.js';
import { videos, videoLikes, videoComments, users, watchProgress } from '../schema.js';

export default async function getVideo(input, ctx) {
  const user = await requireUser(ctx);
  const id = Number(input?.id);
  const video = await db.select().from(videos).where(eq(videos.id, id)).get();
  if (!video || !(await canWatchVideo(user, video))) {
    throw new EndpointError('Видео недоступно', { code: 'NOT_FOUND' });
  }

  const liked = !!(await db
    .select()
    .from(videoLikes)
    .where(and(eq(videoLikes.userId, user.id), eq(videoLikes.videoId, id)))
    .get());

  const progress = await db
    .select()
    .from(watchProgress)
    .where(and(eq(watchProgress.userId, user.id), eq(watchProgress.videoId, id)))
    .get();

  const comments = await db
    .select()
    .from(videoComments)
    .where(and(eq(videoComments.videoId, id), eq(videoComments.deleted, false)))
    .all();

  const enriched = [];
  for (const c of comments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))) {
    const author = await db.select().from(users).where(eq(users.id, c.userId)).get();
    enriched.push({
      id: c.id,
      body: c.body,
      createdAt: c.createdAt,
      userId: c.userId,
      author: author
        ? { id: author.id, firstName: author.firstName, username: author.username }
        : null,
      mine: c.userId === user.id,
    });
  }

  return {
    user: publicUser(user),
    video: {
      id: video.id,
      title: video.title,
      description: video.description,
      coverUrl: video.coverUrl,
      visibility: video.visibility,
      durationSec: video.durationSec,
      allowDownload: video.allowDownload,
      likesCount: video.likesCount || 0,
      chapters: video.chapters || [],
      liked,
      canDownload: await canDownloadVideo(user, video),
      positionSec: progress?.positionSec || 0,
    },
    comments: enriched,
  };
}
