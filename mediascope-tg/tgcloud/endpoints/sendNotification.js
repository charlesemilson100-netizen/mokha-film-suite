import { db } from 'sdk/db';
import { tasks, EndpointError } from 'sdk';
import { requireAdmin } from '../lib/auth.js';
import { notifications } from '../schema.js';

export default async function sendNotification(input, ctx) {
  await requireAdmin(ctx);
  const title = String(input?.title || '').trim();
  const body = String(input?.body || '').trim();
  if (!title) throw new EndpointError('title required', { code: 'VALIDATION' });

  const row = await db
    .insert(notifications)
    .values({
      title,
      body,
      audience: input?.audience || 'all',
      audienceId: input?.audienceId ? Number(input.audienceId) : null,
      payload: input?.payload || null,
    })
    .returning()
    .get();

  await tasks.enqueue('broadcastNotification', { notificationId: row.id });
  return { notification: row };
}
