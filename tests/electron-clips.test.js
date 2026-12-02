// Run with: node --test tests/electron-clips.test.js
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStore } = require('../electron/store');
const { downloadBytes, httpRequest, registerClipIpc } = require('../electron/clipDownload');

const MP4 = Buffer.from('0000001866747970697376', 'hex');

function serve(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` }));
  });
}

test('downloads the clip bytes and content type', async () => {
  const { server, base } = await serve((req, res) => {
    res.writeHead(200, { 'Content-Type': 'video/mp4' });
    res.end(MP4);
  });
  try {
    const { bytes, mime } = await downloadBytes(`${base}/clip.mp4`);
    assert.deepStrictEqual(bytes, MP4);
    assert.strictEqual(mime, 'video/mp4');
  } finally {
    server.close();
  }
});

test('follows a redirect to the real file', async () => {
  const { server, base } = await serve((req, res) => {
    if (req.url === '/start') { res.writeHead(302, { Location: '/final.mp4' }); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'video/mp4' });
    res.end(MP4);
  });
  try {
    const { bytes } = await downloadBytes(`${base}/start`);
    assert.deepStrictEqual(bytes, MP4);
  } finally {
    server.close();
  }
});

test('reports HTTP errors and rejects unsafe or invalid URLs', async () => {
  const { server, base } = await serve((req, res) => { res.writeHead(403); res.end(); });
  try {
    await assert.rejects(downloadBytes(`${base}/x`), /HTTP 403/);
  } finally {
    server.close();
  }
  await assert.rejects(downloadBytes('file:///etc/passwd'), /http or https/);
  await assert.rejects(downloadBytes('not a url'), /not valid/);
});

test('stops a download larger than the size limit', async () => {
  const { server, base } = await serve((req, res) => {
    res.writeHead(200, { 'Content-Type': 'video/mp4' });
    res.end(Buffer.alloc(4096, 1));
  });
  try {
    await assert.rejects(downloadBytes(`${base}/big.mp4`, { maxBytes: 1024 }), /larger than the download size limit/);
  } finally {
    server.close();
  }
});

test('the IPC handler saves the clip into the asset store as an mp4', async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'mokha-clip-'));
  const store = createStore(path.join(base, 'library'));
  const handlers = {};
  registerClipIpc({ handle: (name, fn) => { handlers[name] = fn; } }, store);
  const { server, base: url } = await serve((req, res) => {
    res.writeHead(200, { 'Content-Type': 'video/mp4' });
    res.end(MP4);
  });
  try {
    const { assetId } = await handlers['cinema:save-clip']({}, `${url}/clip.mp4`);
    assert.match(assetId, /\.mp4$/);
    const saved = await store.readAsset(assetId);
    assert.deepStrictEqual(Buffer.from(saved), MP4);
  } finally {
    server.close();
  }
});

test('forwards headers to the same host but not to another origin after a redirect', async () => {
  const seen = [];
  const other = await serve((req, res) => {
    seen.push({ host: 'other', auth: req.headers['x-goog-api-key'] });
    res.writeHead(200, { 'Content-Type': 'video/mp4' });
    res.end(MP4);
  });
  const first = await serve((req, res) => {
    seen.push({ host: 'first', auth: req.headers['x-goog-api-key'] });
    if (req.url === '/go') { res.writeHead(302, { Location: `${other.base}/file.mp4` }); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'video/mp4' });
    res.end(MP4);
  });
  try {
    await downloadBytes(`${first.base}/go`, { headers: { 'x-goog-api-key': 'secret' } });
    assert.deepStrictEqual(seen, [{ host: 'first', auth: 'secret' }, { host: 'other', auth: undefined }]);
  } finally {
    first.server.close();
    other.server.close();
  }
});

test('httpRequest sends a JSON body and headers and returns status and text', async () => {
  let received;
  const { server, base } = await serve((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      received = { method: req.method, auth: req.headers.authorization, type: req.headers['content-type'], body: Buffer.concat(chunks).toString() };
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end('{"id":"task-1"}');
    });
  });
  try {
    const out = await httpRequest({ url: `${base}/tasks`, method: 'post', headers: { Authorization: 'Bearer k' }, body: { prompt: 'hi' } });
    assert.strictEqual(out.status, 201);
    assert.strictEqual(out.ok, true);
    assert.strictEqual(out.text, '{"id":"task-1"}');
    assert.deepStrictEqual(received, { method: 'POST', auth: 'Bearer k', type: 'application/json', body: '{"prompt":"hi"}' });
  } finally {
    server.close();
  }
});

test('httpRequest reports error statuses without throwing and never follows redirects', async () => {
  const { server, base } = await serve((req, res) => {
    if (req.url === '/moved') { res.writeHead(302, { Location: '/elsewhere' }); res.end(); return; }
    res.writeHead(429, { 'Content-Type': 'application/json' });
    res.end('{"error":"slow down"}');
  });
  try {
    const limited = await httpRequest({ url: `${base}/x` });
    assert.strictEqual(limited.status, 429);
    assert.strictEqual(limited.ok, false);
    const moved = await httpRequest({ url: `${base}/moved` });
    assert.strictEqual(moved.status, 302);
  } finally {
    server.close();
  }
  await assert.rejects(httpRequest({ url: 'file:///etc/passwd' }), /http or https/);
});

test('httpRequest stops a response over the limit', async () => {
  const { server, base } = await serve((req, res) => { res.writeHead(200); res.end(Buffer.alloc(4096, 65)); });
  try {
    await assert.rejects(httpRequest({ url: `${base}/big`, maxResponseBytes: 512 }), /larger than the size limit/);
  } finally {
    server.close();
  }
});

test('save-clip accepts base64 bytes and keeps audio and image types', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mokha-clip-'));
  const store = createStore(path.join(dir, 'library'));
  const handlers = {};
  registerClipIpc({ handle: (name, fn) => { handlers[name] = fn; } }, store);
  const video = await handlers['cinema:save-clip']({}, { base64: MP4.toString('base64'), mime: 'video/mp4' });
  assert.match(video.assetId, /\.mp4$/);
  assert.deepStrictEqual(Buffer.from(await store.readAsset(video.assetId)), MP4);
  const audio = await handlers['cinema:save-clip']({}, { base64: Buffer.from('ID3audio').toString('base64'), mime: 'audio/mpeg' });
  assert.match(audio.assetId, /\.mp3$/);
  await assert.rejects(handlers['cinema:save-clip']({}, { base64: '', mime: 'video/mp4', url: 'not a url' }), /not valid/);
});

test('save-clip passes request headers to the download', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mokha-clip-'));
  const store = createStore(path.join(dir, 'library'));
  const handlers = {};
  registerClipIpc({ handle: (name, fn) => { handlers[name] = fn; } }, store);
  let key;
  const { server, base } = await serve((req, res) => {
    key = req.headers['x-goog-api-key'];
    res.writeHead(200, { 'Content-Type': 'video/mp4' });
    res.end(MP4);
  });
  try {
    await handlers['cinema:save-clip']({}, { url: `${base}/f.mp4`, headers: { 'x-goog-api-key': 'abc' } });
    assert.strictEqual(key, 'abc');
  } finally {
    server.close();
  }
});
