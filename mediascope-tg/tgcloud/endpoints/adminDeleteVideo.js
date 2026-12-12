import { db, eq } from 'sdk/db';
import { requireAdmin } from '../lib/auth.js';
import { videos } from '../schema.js';

export default async function adminDeleteVideo(input, ctx) {
  await requireAdmin(ctx);
  const id = Number(input?.id);
  await db.update(videos).set({ published: false }).where(eq(videos.id, id));
  return { ok: true };
}
