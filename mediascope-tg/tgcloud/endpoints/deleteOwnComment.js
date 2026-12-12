import { db, eq } from 'sdk/db';
import { EndpointError } from 'sdk';
import { requireUser } from '../lib/auth.js';
import { videoComments } from '../schema.js';

export default async function deleteOwnComment(input, ctx) {
  const user = await requireUser(ctx);
  const id = Number(input?.id);
  const row = await db.select().from(videoComments).where(eq(videoComments.id, id)).get();
  if (!row) throw new EndpointError('Не найдено', { code: 'NOT_FOUND' });
  if (row.userId !== user.id && user.role !== 'admin') {
    throw new EndpointError('Нельзя удалить', { code: 'FORBIDDEN' });
  }
  await db
    .update(videoComments)
    .set({ deleted: true, updatedAt: new Date() })
    .where(eq(videoComments.id, id));
  return { ok: true };
}
