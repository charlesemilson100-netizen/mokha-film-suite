import { db, eq } from 'sdk/db';
import { requireUser } from '../lib/auth.js';
import { canWatchVideo } from '../lib/access.js';
import { videos } from '../schema.js';

export default async function listVideos(input, ctx) {
  const user = await requireUser(ctx);
  const q = String(input?.q || '')
    .trim()
    .toLowerCase();
  const all = await db.select().from(videos).where(eq(videos.published, true)).all();
  const out = [];
  for (const v of all) {
    if (!(await canWatchVideo(user, v))) continue;
    if (q && !`${v.title} ${v.description || ''}`.toLowerCase().includes(q)) continue;
    out.push({
      id: v.id,
      title: v.title,
      description: v.description,
      coverUrl: v.coverUrl,
      visibility: v.visibility,
      durationSec: v.durationSec,
      likesCount: v.likesCount || 0,
      allowDownload: v.allowDownload,
    });
  }
  out.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  return { videos: out };
}
