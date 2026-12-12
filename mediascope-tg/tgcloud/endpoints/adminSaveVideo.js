import { db, eq } from 'sdk/db';
import { EndpointError } from 'sdk';
import { requireAdmin } from '../lib/auth.js';
import { videos, videoGroups, userVideos } from '../schema.js';

export default async function adminSaveVideo(input, ctx) {
  await requireAdmin(ctx);
  const data = input || {};
  if (!data.title || !data.yandexPublicUrl) {
    throw new EndpointError('title и yandexPublicUrl обязательны', { code: 'VALIDATION' });
  }

  const payload = {
    title: String(data.title).trim(),
    description: data.description || '',
    coverUrl: data.coverUrl || '',
    yandexPublicUrl: String(data.yandexPublicUrl).trim(),
    visibility: data.visibility === 'private' ? 'private' : 'public',
    durationSec: data.durationSec ? Number(data.durationSec) : null,
    sortOrder: Number(data.sortOrder) || 0,
    published: data.published !== false,
    allowDownload: data.allowDownload !== false,
    chapters: Array.isArray(data.chapters) ? data.chapters : [],
    updatedAt: new Date(),
  };

  let video;
  if (data.id) {
    video = await db
      .update(videos)
      .set(payload)
      .where(eq(videos.id, Number(data.id)))
      .returning()
      .get();
  } else {
    video = await db.insert(videos).values(payload).returning().get();
  }

  if (Array.isArray(data.groupIds)) {
    const existing = await db
      .select()
      .from(videoGroups)
      .where(eq(videoGroups.videoId, video.id))
      .all();
    for (const e of existing) {
      await db.delete(videoGroups).where(eq(videoGroups.id, e.id));
    }
    for (const gid of data.groupIds) {
      await db.insert(videoGroups).values({ videoId: video.id, groupId: Number(gid) });
    }
  }

  if (Array.isArray(data.userIds)) {
    const existing = await db
      .select()
      .from(userVideos)
      .where(eq(userVideos.videoId, video.id))
      .all();
    for (const e of existing) {
      await db.delete(userVideos).where(eq(userVideos.id, e.id));
    }
    for (const uid of data.userIds) {
      await db.insert(userVideos).values({ videoId: video.id, userId: Number(uid) });
    }
  }

  return { video };
}
