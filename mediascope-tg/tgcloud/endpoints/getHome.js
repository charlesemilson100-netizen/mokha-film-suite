import { db, eq } from 'sdk/db';
import { requireUser, publicUser } from '../lib/auth.js';
import { loadAppConfig } from '../lib/config.js';
import { canWatchVideo } from '../lib/access.js';
import {
  videos,
  banners,
  stories,
  promotions,
  courses,
  watchProgress,
  userVideos,
} from '../schema.js';

export default async function getHome(_input, ctx) {
  const user = await requireUser(ctx);
  const config = await loadAppConfig();

  const allVideos = await db.select().from(videos).where(eq(videos.published, true)).all();
  const visible = [];
  for (const v of allVideos) {
    if (await canWatchVideo(user, v)) visible.push(summarizeVideo(v));
  }
  visible.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const publicShelf = visible.filter((v) => v.visibility === 'public');
  const myIds = (
    await db.select().from(userVideos).where(eq(userVideos.userId, user.id)).all()
  ).map((r) => r.videoId);
  const myShelf = visible.filter((v) => myIds.includes(v.id) || v.visibility === 'private');

  const progress = await db
    .select()
    .from(watchProgress)
    .where(eq(watchProgress.userId, user.id))
    .all();
  const progressMap = Object.fromEntries(progress.map((p) => [p.videoId, p.positionSec]));
  const continueWatching = visible
    .filter((v) => progressMap[v.id] > 5)
    .map((v) => ({ ...v, positionSec: progressMap[v.id] }));

  const activeBanners = config.features.banners
    ? await db.select().from(banners).where(eq(banners.active, true)).all()
    : [];
  const activeStories = config.features.stories
    ? await db.select().from(stories).where(eq(stories.active, true)).all()
    : [];
  const activePromos = config.features.promotions
    ? await db.select().from(promotions).where(eq(promotions.active, true)).all()
    : [];
  const activeCourses = config.features.courses
    ? await db.select().from(courses).where(eq(courses.active, true)).all()
    : [];

  return {
    user: publicUser(user),
    banners: activeBanners.sort((a, b) => a.sortOrder - b.sortOrder),
    stories: activeStories.sort((a, b) => a.sortOrder - b.sortOrder),
    promotions: activePromos.sort((a, b) => a.sortOrder - b.sortOrder),
    courses: activeCourses.sort((a, b) => a.sortOrder - b.sortOrder),
    shelves: {
      continue: continueWatching,
      public: publicShelf,
      my_videos: myShelf,
    },
  };
}

function summarizeVideo(v) {
  return {
    id: v.id,
    title: v.title,
    description: v.description,
    coverUrl: v.coverUrl,
    visibility: v.visibility,
    durationSec: v.durationSec,
    sortOrder: v.sortOrder,
    allowDownload: v.allowDownload,
    likesCount: v.likesCount || 0,
  };
}
