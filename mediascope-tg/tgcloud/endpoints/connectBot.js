import { fetch, kv, EndpointError } from 'sdk';
import { requireAdmin } from '../lib/auth.js';

export default async function connectBot(input, ctx) {
  await requireAdmin(ctx);
  const token = String(input?.token || '').trim();
  if (!token || !/^\d+:[A-Za-z0-9_-]+$/.test(token)) {
    throw new EndpointError('Некорректный Bot API token', { code: 'INVALID_TOKEN' });
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
  const data = await res.json().catch(() => ({}));
  if (!data.ok || !data.result) {
    throw new EndpointError('Telegram отклонил токен', { code: 'INVALID_TOKEN' });
  }

  // Write-only secret store — never return the raw token to clients
  await kv.set('secret:bot_api_token', { token });
  await kv.set('bot:connection', {
    id: data.result.id,
    username: data.result.username,
    firstName: data.result.first_name,
    connectedAt: Date.now(),
  });

  return {
    connected: true,
    bot: {
      id: data.result.id,
      username: data.result.username,
      firstName: data.result.first_name,
    },
  };
}
