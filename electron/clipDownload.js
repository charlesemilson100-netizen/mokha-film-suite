const http = require('http');
const https = require('https');

const MAX_BYTES = 1024 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 120 * 1000;

function downloadBytes(rawUrl, { maxBytes = MAX_BYTES, maxRedirects = MAX_REDIRECTS, timeoutMs = TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    let target;
    try {
      target = new URL(String(rawUrl || ''));
    } catch (_) {
      reject(new Error('Clip URL is not valid'));
      return;
    }
    if (target.protocol !== 'https:' && target.protocol !== 'http:') {
      reject(new Error('Clip URL must be http or https'));
      return;
    }
    const client = target.protocol === 'https:' ? https : http;
    const request = client.get(target, (response) => {
      const status = response.statusCode || 0;
      if (status >= 300 && status < 400 && response.headers.location) {
        response.resume();
        if (maxRedirects <= 0) {
          reject(new Error('Too many redirects while downloading the clip'));
          return;
        }
        const next = new URL(response.headers.location, target).toString();
        downloadBytes(next, { maxBytes, maxRedirects: maxRedirects - 1, timeoutMs }).then(resolve, reject);
        return;
      }
      if (status < 200 || status >= 300) {
        response.resume();
        reject(new Error(`Clip download failed: HTTP ${status}`));
        return;
      }
      const chunks = [];
      let total = 0;
      let tooLarge = false;
      response.on('data', (chunk) => {
        if (tooLarge) return;
        total += chunk.length;
        if (total > maxBytes) {
          tooLarge = true;
          reject(new Error('Clip is larger than the download size limit'));
          response.destroy();
          request.destroy();
          return;
        }
        chunks.push(chunk);
      });
      response.on('end', () => tooLarge || resolve({
        bytes: Buffer.concat(chunks),
        mime: String(response.headers['content-type'] || 'video/mp4').split(';')[0].trim()
      }));
      response.on('error', (error) => { if (!tooLarge) reject(error); });
    });
    request.setTimeout(timeoutMs, () => request.destroy(new Error('Clip download timed out')));
    request.on('error', reject);
  });
}

function registerClipIpc(ipcMain, store) {
  ipcMain.handle('cinema:save-clip', async (_event, rawUrl) => {
    const { bytes, mime } = await downloadBytes(rawUrl);
    if (!bytes.length) throw new Error('Clip download was empty');
    const type = mime.startsWith('video/') ? mime : 'video/mp4';
    const { assetId } = await store.putAsset(bytes, type);
    return { assetId };
  });
}

module.exports = { downloadBytes, registerClipIpc };
