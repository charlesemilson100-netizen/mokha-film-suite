import { loadAppConfig, ensureDefaultTourSeeded } from '../lib/config.js';
import { requireUser, publicUser } from '../lib/auth.js';

export default async function getAppConfig(_input, ctx) {
  const user = await requireUser(ctx);
  await ensureDefaultTourSeeded();
  const config = await loadAppConfig();
  // Never expose bot secrets / raw tokens
  const { bot, ...safe } = config;
  return {
    user: publicUser(user),
    ...safe,
    botPublic: {
      menuButtonLabel: bot.menuButtonLabel,
    },
  };
}
