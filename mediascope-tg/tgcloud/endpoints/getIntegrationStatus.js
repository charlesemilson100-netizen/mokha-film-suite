import { kv } from 'sdk';
import { requireAdmin } from '../lib/auth.js';
import { loadAppConfig } from '../lib/config.js';

export default async function getIntegrationStatus(_input, ctx) {
  await requireAdmin(ctx);
  const connection = await kv.get('bot:connection');
  const hasToken = !!(await kv.get('secret:bot_api_token'));
  const config = await loadAppConfig();
  return {
    bot: {
      connected: !!(connection && hasToken),
      username: connection?.username || null,
      id: connection?.id || null,
      firstName: connection?.firstName || null,
      connectedAt: connection?.connectedAt || null,
    },
    botConfig: config.bot,
  };
}
