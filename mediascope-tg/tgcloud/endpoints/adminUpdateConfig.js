import { requireAdmin } from '../lib/auth.js';
import { setSetting, loadAppConfig, ensureDefaultTourSeeded } from '../lib/config.js';
import { db, eq } from 'sdk/db';
import { tourSteps } from '../schema.js';
import { EndpointError } from 'sdk';

const ALLOWED = new Set(['theme', 'features', 'layout', 'copy', 'player', 'bot']);

export default async function adminUpdateConfig(input, ctx) {
  await requireAdmin(ctx);
  const section = String(input?.section || '');
  if (!ALLOWED.has(section) && section !== 'tour') {
    throw new EndpointError('Unknown section', { code: 'VALIDATION' });
  }

  if (section === 'tour') {
    await ensureDefaultTourSeeded();
    const steps = Array.isArray(input?.value) ? input.value : [];
    const existing = await db.select().from(tourSteps).all();
    for (const e of existing) {
      await db.delete(tourSteps).where(eq(tourSteps.id, e.id));
    }
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      await db.insert(tourSteps).values({
        title: s.title || `Шаг ${i + 1}`,
        body: s.body || '',
        mediaUrl: s.mediaUrl || null,
        ctaLabel: s.ctaLabel || 'Далее',
        sortOrder: i,
        active: s.active !== false,
      });
    }
  } else {
    await setSetting(section, input?.value ?? {});
  }

  return { config: await loadAppConfig() };
}
