import { db, eq } from 'sdk/db';
import { api } from 'sdk';
import { notifications, users } from '../schema.js';
import { loadAppConfig } from '../lib/config.js';

export default async function broadcastNotification(input) {
  const id = Number(input?.notificationId);
  const n = await db.select().from(notifications).where(eq(notifications.id, id)).get();
  if (!n) return;

  const config = await loadAppConfig();
  const template = config.bot?.notifyTemplate || '{title}\n\n{body}';
  const text = template.replace('{title}', n.title).replace('{body}', n.body || '');

  let recipients = await db.select().from(users).all();
  if (n.audience === 'students') {
    recipients = recipients.filter((u) => u.role === 'student' || u.role === 'admin');
  } else if (n.audience === 'user' && n.audienceId) {
    recipients = recipients.filter((u) => u.id === n.audienceId);
  }

  for (const u of recipients) {
    try {
      await api.sendMessage({
        chat_id: u.telegramId,
        text,
      });
    } catch {
      // ignore users who never started the bot
    }
  }
}
