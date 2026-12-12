import { db, eq, and } from 'sdk/db';
import { groupMembers, videoGroups, userVideos } from '../schema.js';
import { isVerifiedStudent } from './auth.js';

export async function canWatchVideo(user, video) {
  if (!video || !video.published) return false;
  if (user?.role === 'admin') return true;
  if (video.visibility === 'public') return true;
  if (!isVerifiedStudent(user)) return false;

  const direct = await db
    .select()
    .from(userVideos)
    .where(and(eq(userVideos.userId, user.id), eq(userVideos.videoId, video.id)))
    .get();
  if (direct) return true;

  const memberships = await db
    .select()
    .from(groupMembers)
    .where(eq(groupMembers.userId, user.id))
    .all();
  if (!memberships.length) return false;

  const links = await db
    .select()
    .from(videoGroups)
    .where(eq(videoGroups.videoId, video.id))
    .all();
  const allowed = new Set(links.map((l) => l.groupId));
  return memberships.some((m) => allowed.has(m.groupId));
}

export async function canDownloadVideo(user, video) {
  if (!video?.allowDownload) return false;
  if (!isVerifiedStudent(user)) return false;
  return canWatchVideo(user, video);
}
