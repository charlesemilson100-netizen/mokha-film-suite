import { db, eq } from 'sdk/db';
import { EndpointError } from 'sdk';
import { requireAdmin } from '../lib/auth.js';
import { users } from '../schema.js';

export default async function adminSetUserRole(input, ctx) {
  await requireAdmin(ctx);
  const userId = Number(input?.userId);
  const role = input?.role;
  if (!['guest', 'student', 'admin'].includes(role)) {
    throw new EndpointError('Bad role', { code: 'VALIDATION' });
  }
  const row = await db.update(users).set({ role }).where(eq(users.id, userId)).returning().get();
  return {
    user: {
      id: row.id,
      telegramId: row.telegramId,
      firstName: row.firstName,
      username: row.username,
      role: row.role,
    },
  };
}
