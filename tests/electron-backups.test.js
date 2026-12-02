// Run with: node --test tests/electron-backups.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStore } = require('../electron/store');
const { createBackupManager } = require('../electron/backups');

function setup(options = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'mokha-backup-'));
  const store = createStore(path.join(base, 'library'));
  let clock = 1_700_000_000_000;
  const manager = createBackupManager({
    rootDir: store.rootDir,
    backupsDir: path.join(base, 'backups'),
    now: () => (clock += 1000),
    ...options
  });
  return { base, store, manager };
}

test('create snapshots projects, documents and assets', async () => {
  const { store, manager } = setup();
  await store.write('projects', 'p1', { id: 'p1', name: 'One' });
  await store.write('documents', 'd1', { id: 'd1', title: 'Doc' });
  const { assetId } = await store.putAsset(Buffer.from('pixels'), 'image/png');
  const meta = manager.create({ label: 'first', kind: 'manual' });
  assert.deepStrictEqual({ p: meta.counts.projects, d: meta.counts.documents, a: meta.counts.assets }, { p: 1, d: 1, a: 1 });
  assert.ok(fs.existsSync(path.join(manager.backupsDir, meta.id, 'assets', assetId)));
  assert.strictEqual(manager.list()[0].label, 'first');
});

test('restore brings back deleted work and keeps a safety copy', async () => {
  const { store, manager } = setup();
  await store.write('projects', 'p1', { id: 'p1', name: 'Original' });
  const meta = manager.create({ label: 'good state' });
  await store.write('projects', 'p1', { id: 'p1', name: 'Broken' });
  await store.write('projects', 'p2', { id: 'p2', name: 'Extra' });
  const result = manager.restore(meta.id);
  assert.deepStrictEqual((await store.list('projects')).map((p) => p.name), ['Original']);
  assert.strictEqual(result.safety.kind, 'pre-restore');
  const safetyFiles = fs.readdirSync(path.join(manager.backupsDir, result.safety.id, 'projects'));
  assert.strictEqual(safetyFiles.length, 2);
});

test('auto backups skip unchanged libraries and prune to the limit', async () => {
  const { store, manager } = setup({ keepAuto: 3 });
  assert.strictEqual(manager.createIfChanged(), null, 'empty library is not backed up');
  await store.write('projects', 'p1', { id: 'p1', n: 0 });
  assert.ok(manager.createIfChanged());
  assert.strictEqual(manager.createIfChanged(), null, 'unchanged library is skipped');
  for (let i = 1; i <= 5; i++) {
    await store.write('projects', 'p1', { id: 'p1', n: i, padding: 'x'.repeat(i) });
    assert.ok(manager.createIfChanged());
  }
  assert.strictEqual(manager.list().filter((m) => m.kind === 'auto').length, 3);
});

test('manual backups are never pruned automatically', async () => {
  const { store, manager } = setup({ keepAuto: 1 });
  await store.write('projects', 'p1', { id: 'p1' });
  manager.create({ label: 'keep me', kind: 'manual' });
  manager.create({ kind: 'auto' });
  manager.create({ kind: 'auto' });
  assert.strictEqual(manager.list().filter((m) => m.kind === 'manual').length, 1);
  assert.strictEqual(manager.list().filter((m) => m.kind === 'auto').length, 1);
});

test('rejects unsafe ids and unknown backups', async () => {
  const { manager } = setup();
  assert.throws(() => manager.restore('../../etc'), /not found/i);
  assert.deepStrictEqual(manager.remove('../x'), { success: false });
  assert.throws(() => manager.create({ kind: 'weird' }), /Unknown backup kind/);
});

test('remove deletes a backup and leaves no partial folders', async () => {
  const { store, manager } = setup();
  await store.write('projects', 'p1', { id: 'p1' });
  const meta = manager.create({});
  assert.deepStrictEqual(manager.remove(meta.id), { success: true });
  assert.deepStrictEqual(fs.readdirSync(manager.backupsDir), []);
});
