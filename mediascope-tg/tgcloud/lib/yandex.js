import { fetch, kv } from 'sdk';

/**
 * Resolve a Yandex Disk public share URL to a temporary playable/downloadable href.
 * Official public API: /v1/disk/public/resources/download?public_key=
 */
export async function resolveYandexPlayback(publicUrl) {
  if (!publicUrl || typeof publicUrl !== 'string') {
    throw new Error('Missing Yandex public URL');
  }

  const cacheKey = `yd:${hash(publicUrl)}`;
  const cached = await kv.get(cacheKey);
  if (cached?.href && cached.expiresAt > Date.now()) {
    return cached;
  }

  const api =
    'https://cloud-api.yandex.net/v1/disk/public/resources/download?public_key=' +
    encodeURIComponent(publicUrl);
  const res = await fetch(api);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Yandex resolve failed: ${res.status} ${text}`);
  }
  const data = await res.json();
  const href = data.href;
  if (!href) throw new Error('Yandex returned no href');

  const payload = {
    href,
    // Disk links are short-lived; cache ~8 minutes
    expiresAt: Date.now() + 8 * 60 * 1000,
    kind: 'direct',
  };
  await kv.set(cacheKey, payload);
  return payload;
}

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return String(h >>> 0);
}
