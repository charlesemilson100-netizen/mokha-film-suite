import { api } from 'sdk';
import { loadAppConfig } from '../lib/config.js';

export default async function onMessage(update) {
  const msg = update.message;
  if (!msg?.text) return;

  const text = msg.text.trim();
  const chatId = msg.chat.id;
  const config = await loadAppConfig();

  if (text.startsWith('/start')) {
    await api.sendMessage({
      chat_id: chatId,
      text:
        config.bot.welcomeText +
        '\n\nОткройте мини-приложение кнопкой меню бота «' +
        (config.bot.menuButtonLabel || 'Открыть МЕДИАСКОП') +
        '».',
    });
    return;
  }

  if (text.startsWith('/help')) {
    await api.sendMessage({ chat_id: chatId, text: config.bot.helpText });
  }
}
