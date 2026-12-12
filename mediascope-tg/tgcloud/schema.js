import { table, integer, text, boolean, json, index, uniqueIndex, sql } from 'sdk/db';

export const users = table('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  telegramId: integer('telegram_id').notNull().unique(),
  firstName: text('first_name'),
  lastName: text('last_name'),
  username: text('username'),
  photoUrl: text('photo_url'),
  role: text('role').notNull().default('guest'), // guest | student | admin
  onboardingCompleted: boolean('onboarding_completed').default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
}, (t) => ({
  roleIdx: index('idx_users_role').on(t.role),
}));

export const groups = table('groups', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const groupMembers = table('group_members', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  groupId: integer('group_id').notNull(),
  userId: integer('user_id').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
}, (t) => ({
  uq: uniqueIndex('uidx_group_member').on(t.groupId, t.userId),
  userIdx: index('idx_gm_user').on(t.userId),
}));

export const studentCodes = table('student_codes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  maxUses: integer('max_uses').default(0), // 0 = unlimited
  uses: integer('uses').default(0),
  groupId: integer('group_id'),
  active: boolean('active').default(true),
  expiresAt: integer('expires_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const videos = table('videos', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  description: text('description'),
  coverUrl: text('cover_url'),
  yandexPublicUrl: text('yandex_public_url').notNull(),
  visibility: text('visibility').notNull().default('public'), // public | private
  durationSec: integer('duration_sec'),
  sortOrder: integer('sort_order').default(0),
  published: boolean('published').default(true),
  allowDownload: boolean('allow_download').default(true),
  likesCount: integer('likes_count').default(0),
  chapters: json('chapters'), // [{title, startSec}]
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
}, (t) => ({
  visIdx: index('idx_videos_vis').on(t.visibility, t.published),
}));

export const videoGroups = table('video_groups', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  videoId: integer('video_id').notNull(),
  groupId: integer('group_id').notNull(),
}, (t) => ({
  uq: uniqueIndex('uidx_video_group').on(t.videoId, t.groupId),
}));

export const userVideos = table('user_videos', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull(),
  videoId: integer('video_id').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
}, (t) => ({
  uq: uniqueIndex('uidx_user_video').on(t.userId, t.videoId),
}));

export const watchProgress = table('watch_progress', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull(),
  videoId: integer('video_id').notNull(),
  positionSec: integer('position_sec').default(0),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
}, (t) => ({
  uq: uniqueIndex('uidx_watch').on(t.userId, t.videoId),
}));

export const videoLikes = table('video_likes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').notNull(),
  videoId: integer('video_id').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
}, (t) => ({
  uq: uniqueIndex('uidx_like').on(t.userId, t.videoId),
}));

export const videoComments = table('video_comments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  videoId: integer('video_id').notNull(),
  userId: integer('user_id').notNull(),
  body: text('body').notNull(),
  deleted: boolean('deleted').default(false),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
}, (t) => ({
  videoIdx: index('idx_comments_video').on(t.videoId),
}));

export const banners = table('banners', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  subtitle: text('subtitle'),
  imageUrl: text('image_url'),
  ctaLabel: text('cta_label'),
  ctaUrl: text('cta_url'),
  sortOrder: integer('sort_order').default(0),
  active: boolean('active').default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const stories = table('stories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  mediaUrl: text('media_url').notNull(),
  mediaType: text('media_type').default('image'), // image | video
  ctaUrl: text('cta_url'),
  sortOrder: integer('sort_order').default(0),
  active: boolean('active').default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const promotions = table('promotions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  body: text('body'),
  imageUrl: text('image_url'),
  ctaLabel: text('cta_label'),
  ctaUrl: text('cta_url'),
  sortOrder: integer('sort_order').default(0),
  active: boolean('active').default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const courses = table('courses', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  description: text('description'),
  coverUrl: text('cover_url'),
  ctaLabel: text('cta_label'),
  ctaUrl: text('cta_url'),
  sortOrder: integer('sort_order').default(0),
  active: boolean('active').default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const notifications = table('notifications', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  body: text('body'),
  audience: text('audience').default('all'), // all | students | group | user
  audienceId: integer('audience_id'),
  payload: json('payload'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const notificationReads = table('notification_reads', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  notificationId: integer('notification_id').notNull(),
  userId: integer('user_id').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
}, (t) => ({
  uq: uniqueIndex('uidx_notif_read').on(t.notificationId, t.userId),
}));

export const appSettings = table('app_settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(),
  value: json('value'),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

export const tourSteps = table('tour_steps', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  body: text('body'),
  mediaUrl: text('media_url'),
  ctaLabel: text('cta_label'),
  sortOrder: integer('sort_order').default(0),
  active: boolean('active').default(true),
});
