import { kv } from 'sdk';
import { requireAdmin } from '../lib/auth.js';

export default async function disconnectBot(_input, ctx) {
  await requireAdmin(ctx);
  await kv.delete('secret:bot_api_token');
  await kv.delete('bot:connection');
  return { connected: false };
}
