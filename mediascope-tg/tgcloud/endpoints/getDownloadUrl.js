import { db, eq } from 'sdk/db';
import { EndpointError } from 'sdk';
import { requireUser } from '../lib/auth.js';
import { canDownloadVideo } from '../lib/access.js';
import { resolveYandexPlayback } from '../lib/yandex.js';
import { videos } from '../schema.js';
import { loadAppConfig } from '../lib/config.js';

export default async function getDownloadUrl(input, ctx) {
  const user = await requireUser(ctx);
  const config = await loadAppConfig();
  if (!config.features.downloads) {
    throw new EndpointError('Скачивание отключено', { code: 'FEATURE_OFF' });
  }

  const id = Number(input?.id);
  const video = await db.select().from(videos).where(eq(videos.id, id)).get();
  if (!video) throw new EndpointError('Не найдено', { code: 'NOT_FOUND' });

  if (!(await canDownloadVideo(user, video))) {
    throw new EndpointError('Скачивание только для студентов школы', { code: 'STUDENT_ONLY' });
  }

  try {
    const resolved = await resolveYandexPlayback(video.yandexPublicUrl);
    return { url: resolved.href, title: video.title };
  } catch (e) {
    throw new EndpointError(e.message || 'Ошибка Yandex Disk', { code: 'YANDEX_ERROR' });
  }
}
