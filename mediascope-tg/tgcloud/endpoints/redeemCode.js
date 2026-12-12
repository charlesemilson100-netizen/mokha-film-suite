import { db, eq, and } from 'sdk/db';
import { EndpointError } from 'sdk';
import { requireUser, publicUser } from '../lib/auth.js';
import { studentCodes, users, groupMembers } from '../schema.js';

export default async function redeemCode(input, ctx) {
  const user = await requireUser(ctx);
  const code = String(input?.code || '')
    .trim()
    .toUpperCase();
  if (!code) throw new EndpointError('Введите код', { code: 'INVALID_CODE' });

  const row = await db
    .select()
    .from(studentCodes)
    .where(and(eq(studentCodes.code, code), eq(studentCodes.active, true)))
    .get();
  if (!row) throw new EndpointError('Код не найден', { code: 'INVALID_CODE' });
  if (row.expiresAt && new Date(row.expiresAt).getTime() < Date.now()) {
    throw new EndpointError('Срок кода истёк', { code: 'EXPIRED_CODE' });
  }
  if (row.maxUses > 0 && row.uses >= row.maxUses) {
    throw new EndpointError('Код уже использован', { code: 'CODE_EXHAUSTED' });
  }

  await db
    .update(studentCodes)
    .set({ uses: (row.uses || 0) + 1 })
    .where(eq(studentCodes.id, row.id));

  const nextRole = user.role === 'admin' ? 'admin' : 'student';
  const updated = await db
    .update(users)
    .set({ role: nextRole })
    .where(eq(users.id, user.id))
    .returning()
    .get();

  if (row.groupId) {
    const existing = await db
      .select()
      .from(groupMembers)
      .where(and(eq(groupMembers.userId, user.id), eq(groupMembers.groupId, row.groupId)))
      .get();
    if (!existing) {
      await db.insert(groupMembers).values({ userId: user.id, groupId: row.groupId });
    }
  }

  return { user: publicUser(updated), ok: true };
}
