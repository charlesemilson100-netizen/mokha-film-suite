const http = require('http');
const https = require('https');

const MAX_BYTES = 1024 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 120 * 1000;

const REQUEST_MAX_RESPONSE = 400 * 1024 * 1024;
const REQUEST_MAX_BODY = 300 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 180 * 1000;

const cleanHeaders = (headers) => {
  const out = {};
  Object.entries(headers || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    out[String(key)] = String(value);
  });
  return out;
};

function parseHttpUrl(rawUrl, label) {
  let target;
  try {
    target = new URL(String(rawUrl || ''));
  } catch (_) {
    throw new Error(`${label} URL is not valid`);
  }
  if (target.protocol !== 'https:' && target.protocol !== 'http:') {
    throw new Error(`${label} URL must be http or https`);
  }
  return target;
}

function downloadBytes(rawUrl, { maxBytes = MAX_BYTES, maxRedirects = MAX_REDIRECTS, timeoutMs = TIMEOUT_MS, headers } = {}) {
  return new Promise((resolve, reject) => {
    let target;
    try {
      target = parseHttpUrl(rawUrl, 'Clip');
    } catch (error) {
      reject(error);
      return;
    }
    const client = target.protocol === 'https:' ? https : http;
    const request = client.get(target, { headers: cleanHeaders(headers) }, (response) => {
      const status = response.statusCode || 0;
      if (status >= 300 && status < 400 && response.headers.location) {
        response.resume();
        if (maxRedirects <= 0) {
          reject(new Error('Too many redirects while downloading the clip'));
          return;
        }
        const next = new URL(response.headers.location, target);
        const sameOrigin = next.origin === target.origin;
        downloadBytes(next.toString(), {
          maxBytes,
          maxRedirects: maxRedirects - 1,
          timeoutMs,
          headers: sameOrigin ? headers : undefined
        }).then(resolve, reject);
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

// One JSON/text HTTP call on behalf of the renderer. AI video APIs do not allow
// browser (CORS) requests. Redirects are not followed so an Authorization
// header can never be forwarded to another host.
function httpRequest({ url, method = 'GET', headers, body, timeoutMs = REQUEST_TIMEOUT_MS, maxResponseBytes = REQUEST_MAX_RESPONSE } = {}) {
  return new Promise((resolve, reject) => {
    let target;
    try {
      target = parseHttpUrl(url, 'Request');
    } catch (error) {
      reject(error);
      return;
    }
    const payload = body === undefined || body === null ? null : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
    if (payload && payload.length > REQUEST_MAX_BODY) {
      reject(new Error('Request body is too large'));
      return;
    }
    const finalHeaders = cleanHeaders(headers);
    if (payload) {
      finalHeaders['Content-Length'] = String(payload.length);
      if (!Object.keys(finalHeaders).some((key) => key.toLowerCase() === 'content-type')) {
        finalHeaders['Content-Type'] = 'application/json';
      }
    }
    const client = target.protocol === 'https:' ? https : http;
    const request = client.request(target, { method: String(method).toUpperCase(), headers: finalHeaders }, (response) => {
      const chunks = [];
      let total = 0;
      let tooLarge = false;
      response.on('data', (chunk) => {
        if (tooLarge) return;
        total += chunk.length;
        if (total > maxResponseBytes) {
          tooLarge = true;
          reject(new Error('The response is larger than the size limit'));
          response.destroy();
          request.destroy();
          return;
        }
        chunks.push(chunk);
      });
      response.on('end', () => {
        if (tooLarge) return;
        const status = response.statusCode || 0;
        resolve({
          status,
          ok: status >= 200 && status < 300,
          contentType: String(response.headers['content-type'] || ''),
          text: Buffer.concat(chunks).toString('utf8')
        });
      });
      response.on('error', (error) => { if (!tooLarge) reject(error); });
    });
    request.setTimeout(timeoutMs, () => request.destroy(new Error('The request timed out')));
    request.on('error', reject);
    if (payload) request.write(payload);
    request.end();
  });
}

const CLIP_MIME_PREFIXES = ['video/', 'audio/', 'image/'];

function registerClipIpc(ipcMain, store) {
  ipcMain.handle('cinema:save-clip', async (_event, input) => {
    const spec = typeof input === 'string' ? { url: input } : (input || {});
    let bytes;
    let mime;
    if (spec.base64) {
      bytes = Buffer.from(String(spec.base64), 'base64');
      mime = String(spec.mime || 'video/mp4');
    } else {
      ({ bytes, mime } = await downloadBytes(spec.url, { headers: spec.headers }));
    }
    if (!bytes.length) throw new Error('Clip download was empty');
    const type = CLIP_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix)) ? mime : 'video/mp4';
    const { assetId } = await store.putAsset(bytes, type);
    return { assetId };
  });

  ipcMain.handle('cinema:request', (_event, spec) => httpRequest(spec || {}));
}

module.exports = { downloadBytes, httpRequest, registerClipIpc };
