import { db, eq, and } from 'sdk/db';
import { requireUser } from '../lib/auth.js';
import { notificationReads } from '../schema.js';

export default async function markNotificationRead(input, ctx) {
  const user = await requireUser(ctx);
  const notificationId = Number(input?.id);
  const existing = await db
    .select()
    .from(notificationReads)
    .where(
      and(
        eq(notificationReads.userId, user.id),
        eq(notificationReads.notificationId, notificationId),
      ),
    )
    .get();
  if (!existing) {
    await db.insert(notificationReads).values({ userId: user.id, notificationId });
  }
  return { ok: true };
}
