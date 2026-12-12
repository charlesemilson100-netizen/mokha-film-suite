import { db } from 'sdk/db';
import { requireAdmin } from '../lib/auth.js';
import {
  videos,
  users,
  groups,
  studentCodes,
  banners,
  stories,
  promotions,
  courses,
  videoComments,
  notifications,
} from '../schema.js';

export default async function adminListAll(_input, ctx) {
  await requireAdmin(ctx);
  const [
    allVideos,
    allUsers,
    allGroups,
    allCodes,
    allBanners,
    allStories,
    allPromos,
    allCourses,
    allComments,
    allNotifs,
  ] = await Promise.all([
    db.select().from(videos).all(),
    db.select().from(users).all(),
    db.select().from(groups).all(),
    db.select().from(studentCodes).all(),
    db.select().from(banners).all(),
    db.select().from(stories).all(),
    db.select().from(promotions).all(),
    db.select().from(courses).all(),
    db.select().from(videoComments).all(),
    db.select().from(notifications).all(),
  ]);

  return {
    videos: allVideos,
    users: allUsers.map((u) => ({
      id: u.id,
      telegramId: u.telegramId,
      firstName: u.firstName,
      username: u.username,
      role: u.role,
      onboardingCompleted: u.onboardingCompleted,
    })),
    groups: allGroups,
    codes: allCodes,
    banners: allBanners,
    stories: allStories,
    promotions: allPromos,
    courses: allCourses,
    comments: allComments.filter((c) => !c.deleted),
    notifications: allNotifs,
  };
}
