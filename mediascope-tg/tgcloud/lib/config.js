import { db, eq } from 'sdk/db';
import { appSettings, tourSteps } from '../schema.js';
import {
  DEFAULT_THEME,
  DEFAULT_FEATURES,
  DEFAULT_LAYOUT,
  DEFAULT_COPY,
  DEFAULT_PLAYER,
  DEFAULT_BOT,
  DEFAULT_TOUR,
} from './defaults.js';

async function getSetting(key, fallback) {
  const row = await db.select().from(appSettings).where(eq(appSettings.key, key)).get();
  if (!row || row.value == null) return fallback;
  return row.value;
}

export async function setSetting(key, value) {
  const existing = await db.select().from(appSettings).where(eq(appSettings.key, key)).get();
  if (existing) {
    return db
      .update(appSettings)
      .set({ value, updatedAt: new Date() })
      .where(eq(appSettings.id, existing.id))
      .returning()
      .get();
  }
  return db.insert(appSettings).values({ key, value }).returning().get();
}

export async function loadAppConfig() {
  const [theme, features, layout, copy, player, bot] = await Promise.all([
    getSetting('theme', DEFAULT_THEME),
    getSetting('features', DEFAULT_FEATURES),
    getSetting('layout', DEFAULT_LAYOUT),
    getSetting('copy', DEFAULT_COPY),
    getSetting('player', DEFAULT_PLAYER),
    getSetting('bot', DEFAULT_BOT),
  ]);

  let steps = await db
    .select()
    .from(tourSteps)
    .all();
  if (!steps.length) {
    steps = DEFAULT_TOUR.map((s, i) => ({
      id: i + 1,
      title: s.title,
      body: s.body,
      mediaUrl: null,
      ctaLabel: s.ctaLabel,
      sortOrder: s.sortOrder,
      active: true,
    }));
  } else {
    steps = steps.filter((s) => s.active).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  return {
    theme: { ...DEFAULT_THEME, ...theme },
    features: { ...DEFAULT_FEATURES, ...features },
    layout: {
      ...DEFAULT_LAYOUT,
      ...layout,
      homeRows: layout?.homeRows || DEFAULT_LAYOUT.homeRows,
      navTabs: layout?.navTabs || DEFAULT_LAYOUT.navTabs,
    },
    copy: { ...DEFAULT_COPY, ...copy },
    player: { ...DEFAULT_PLAYER, ...player },
    bot: { ...DEFAULT_BOT, ...bot },
    tourSteps: steps,
  };
}

export async function ensureDefaultTourSeeded() {
  const existing = await db.select().from(tourSteps).all();
  if (existing.length) return;
  for (const step of DEFAULT_TOUR) {
    await db.insert(tourSteps).values({
      title: step.title,
      body: step.body,
      ctaLabel: step.ctaLabel,
      sortOrder: step.sortOrder,
      active: true,
    });
  }
}
