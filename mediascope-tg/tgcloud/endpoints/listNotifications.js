import { db, eq } from 'sdk/db';
import { requireUser } from '../lib/auth.js';
import { notifications, notificationReads } from '../schema.js';

export default async function listNotifications(_input, ctx) {
  const user = await requireUser(ctx);
  const all = await db.select().from(notifications).all();
  const reads = await db
    .select()
    .from(notificationReads)
    .where(eq(notificationReads.userId, user.id))
    .all();
  const readSet = new Set(reads.map((r) => r.notificationId));

  const items = all
    .filter((n) => {
      if (n.audience === 'all') return true;
      if (n.audience === 'students') return user.role === 'student' || user.role === 'admin';
      if (n.audience === 'user') return n.audienceId === user.id;
      return true;
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      payload: n.payload,
      createdAt: n.createdAt,
      read: readSet.has(n.id),
    }));

  return { notifications: items };
}
