import { mockCall } from './mockApi.js';

function hasLiveTelegramSession() {
  if (typeof window === 'undefined') return false;
  const wa = window.Telegram?.WebApp;
  // telegram-web-app.js always defines Serverless.call in browsers; only use it
  // when Mini App initData is present (real Telegram WebView / tgcloud host).
  return !!(wa?.Serverless?.call && wa?.initData);
}

export function isTelegram() {
  return typeof window !== 'undefined' && !!window.Telegram?.WebApp?.initData;
}

export async function apiCall(name, input = {}) {
  if (hasLiveTelegramSession()) {
    return new Promise((resolve, reject) => {
      window.Telegram.WebApp.Serverless.call(name, input, (err, result) => {
        if (err) {
          const error = new Error(err.description || err.type || 'API error');
          error.code = err.parameters?.code || err.type;
          error.raw = err;
          reject(error);
        } else {
          resolve(result);
        }
      });
    });
  }
  // Local / browser preview without Telegram Mini App session
  return mockCall(name, input);
}

export function expandTelegram() {
  try {
    window.Telegram?.WebApp?.ready?.();
    window.Telegram?.WebApp?.expand?.();
  } catch {
    /* ignore */
  }
}

export function addToHomeScreen() {
  try {
    window.Telegram?.WebApp?.addToHomeScreen?.();
  } catch {
    /* ignore */
  }
}

export function haptic(type = 'light') {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.(type);
  } catch {
    /* ignore */
  }
}
