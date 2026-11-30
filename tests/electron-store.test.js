// Run with: node --test tests/electron-store.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStore, encodeId, decodeId, isValidAssetId } = require('../electron/store');

const tmpRoot = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mokha-store-'));

test('encodeId is reversible and file-system safe', () => {
  for (const id of ['proj_1', 'project-1700000000-ab12', 1700000000123, '../../etc/passwd', 'a b/c:d']) {
    const encoded = encodeId(id);
    assert.match(encoded, /^[A-Za-z0-9_~-]+$/);
    assert.strictEqual(decodeId(encoded), String(id));
  }
});

test('write/list/read/remove round-trip with explicit order', async () => {
  const store = createStore(tmpRoot());
  await store.write('projects', 'b', { id: 'b', name: 'B' });
  await store.write('projects', 'a', { id: 'a', name: 'A' });
  await store.write('projects', '../evil', { id: '../evil', name: 'E' });
  await store.setOrder('projects', ['a', '../evil', 'b']);
  assert.deepStrictEqual((await store.list('projects')).map((p) => p.id), ['a', '../evil', 'b']);
  assert.deepStrictEqual(await store.read('projects', 'a'), { id: 'a', name: 'A' });
  assert.ok(fs.readdirSync(path.join(store.rootDir, 'projects')).every((f) => !f.includes('..')));
  await store.remove('projects', 'a');
  assert.strictEqual(await store.read('projects', 'a'), null);
  assert.deepStrictEqual((await store.list('projects')).map((p) => p.id), ['../evil', 'b']);
});

test('writes are atomic and leave no temp files behind', async () => {
  const store = createStore(tmpRoot());
  await Promise.all(Array.from({ length: 20 }, (_, i) => store.write('documents', 'doc', { id: 'doc', rev: i })));
  const files = fs.readdirSync(path.join(store.rootDir, 'documents'));
  assert.deepStrictEqual(files, ['doc.json']);
  const parsed = JSON.parse(fs.readFileSync(path.join(store.rootDir, 'documents', 'doc.json'), 'utf8'));
  assert.ok(parsed.rev >= 0 && parsed.rev < 20);
});

test('sync writes and deletes used by beforeunload flush', () => {
  const store = createStore(tmpRoot());
  store.writeSync('storyProjects', 'p', { id: 'p' });
  store.setOrderSync('storyProjects', ['p']);
  assert.ok(fs.existsSync(path.join(store.rootDir, 'storyProjects', 'p.json')));
  store.removeSync('storyProjects', 'p');
  assert.ok(!fs.existsSync(path.join(store.rootDir, 'storyProjects', 'p.json')));
});

test('corrupt files are skipped instead of breaking the whole list', async () => {
  const store = createStore(tmpRoot());
  await store.write('projects', 'ok', { id: 'ok' });
  fs.writeFileSync(path.join(store.rootDir, 'projects', 'broken.json'), '{not json');
  const originalError = console.error;
  console.error = () => {};
  try {
    assert.deepStrictEqual((await store.list('projects')).map((p) => p.id), ['ok']);
  } finally {
    console.error = originalError;
  }
});

test('assets are content addressed and validated', async () => {
  const store = createStore(tmpRoot());
  const bytes = Buffer.from('89504e470d0a1a0a', 'hex');
  const { assetId } = await store.putAsset(bytes, 'image/png');
  const again = await store.putAsset(bytes, 'image/png');
  assert.strictEqual(again.assetId, assetId);
  assert.ok(isValidAssetId(assetId));
  assert.deepStrictEqual(await store.readAsset(assetId), bytes);
  assert.strictEqual(store.assetPath('../../secret.png'), null);
  await assert.rejects(() => store.readAsset('../x.png'));
});

test('unknown collections are rejected', async () => {
  const store = createStore(tmpRoot());
  await assert.rejects(() => store.write('../../outside', 'x', {}));
});
