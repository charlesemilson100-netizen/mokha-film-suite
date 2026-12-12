import { db, eq } from 'sdk/db';
import { requireUser, publicUser } from '../lib/auth.js';
import { groupMembers, groups } from '../schema.js';

export default async function getProfile(_input, ctx) {
  const user = await requireUser(ctx);
  const memberships = await db
    .select()
    .from(groupMembers)
    .where(eq(groupMembers.userId, user.id))
    .all();
  const groupIds = memberships.map((m) => m.groupId);
  let userGroups = [];
  if (groupIds.length) {
    const all = await db.select().from(groups).all();
    userGroups = all.filter((g) => groupIds.includes(g.id));
  }
  return { user: publicUser(user), groups: userGroups };
}
