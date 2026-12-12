import { db, eq, and } from 'sdk/db';
import { requireAdmin } from '../lib/auth.js';
import { groupMembers } from '../schema.js';

export default async function adminAddGroupMember(input, ctx) {
  await requireAdmin(ctx);
  const groupId = Number(input?.groupId);
  const userId = Number(input?.userId);
  const existing = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.userId, userId), eq(groupMembers.groupId, groupId)))
    .get();
  if (!existing) {
    await db.insert(groupMembers).values({ groupId, userId });
  }
  return { ok: true };
}
