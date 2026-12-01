// Run with: node --test tests/electron-clips.test.js
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStore } = require('../electron/store');
const { downloadBytes, registerClipIpc } = require('../electron/clipDownload');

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
