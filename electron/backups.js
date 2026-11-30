const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const JSON_COLLECTIONS = ['projects', 'storyProjects', 'documents'];
const ASSETS = 'assets';
const META_FILE = 'meta.json';
const ID_RE = /^bk-[a-z0-9-]+$/;
const KINDS = new Set(['auto', 'manual', 'pre-restore']);

function listFiles(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isFile() && !entry.name.endsWith('.tmp'));
  } catch (_) {
    return [];
  }
}

function describeDir(dir) {
  let count = 0;
  let bytes = 0;
  let newest = 0;
  for (const entry of listFiles(dir)) {
    try {
      const stat = fs.statSync(path.join(dir, entry.name));
      count += 1;
      bytes += stat.size;
      newest = Math.max(newest, Math.floor(stat.mtimeMs));
    } catch (_) { /* file vanished mid-scan */ }
  }
  return { count, bytes, newest };
}

function copyFlat(from, to, { link = false } = {}) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of listFiles(from)) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (fs.existsSync(target)) continue;
    if (link) {
      try {
        fs.linkSync(source, target);
        continue;
      } catch (_) { /* different volume or unsupported, fall through to a copy */ }
    }
    fs.copyFileSync(source, target);
  }
}

function removeDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

/**
 * Snapshots the library (projects, story projects, export documents and images).
 * Image files are content-addressed and immutable, so they are hard-linked rather
 * than duplicated; ten backups cost little more than one.
 */
function createBackupManager({ rootDir, backupsDir, keepAuto = 10, keepPreRestore = 3, now = () => Date.now() }) {
  const backupDir = (id) => path.join(backupsDir, id);

  function fingerprint() {
    const parts = [...JSON_COLLECTIONS, ASSETS].map((name) => {
      const { count, bytes, newest } = describeDir(path.join(rootDir, name));
      return `${name}:${count}:${bytes}:${newest}`;
    });
    return crypto.createHash('sha1').update(parts.join('|')).digest('hex');
  }

  function readMeta(id) {
    if (!ID_RE.test(id)) return null;
    try {
      const meta = JSON.parse(fs.readFileSync(path.join(backupDir(id), META_FILE), 'utf8'));
      return meta && meta.id === id ? meta : null;
    } catch (_) {
      return null;
    }
  }

  function list() {
    let names = [];
    try {
      names = fs.readdirSync(backupsDir);
    } catch (_) {
      return [];
    }
    return names
      .map(readMeta)
      .filter(Boolean)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  function prune() {
    const metas = list();
    const limits = { auto: keepAuto, 'pre-restore': keepPreRestore };
    for (const kind of Object.keys(limits)) {
      metas.filter((m) => m.kind === kind).slice(limits[kind]).forEach((m) => removeDir(backupDir(m.id)));
    }
  }

  function create({ label = '', kind = 'manual' } = {}) {
    if (!KINDS.has(kind)) throw new Error(`Unknown backup kind: ${kind}`);
    const createdAt = now();
    const id = `bk-${createdAt}-${crypto.randomBytes(3).toString('hex')}`;
    const partial = path.join(backupsDir, `${id}.partial`);
    fs.mkdirSync(partial, { recursive: true });
    try {
      const counts = {};
      let bytes = 0;
      for (const name of JSON_COLLECTIONS) {
        copyFlat(path.join(rootDir, name), path.join(partial, name));
        const { count, bytes: size } = describeDir(path.join(partial, name));
        counts[name] = count;
        bytes += size;
      }
      copyFlat(path.join(rootDir, ASSETS), path.join(partial, ASSETS), { link: true });
      const assets = describeDir(path.join(partial, ASSETS));
      counts.assets = assets.count;
      bytes += assets.bytes;
      const meta = { id, createdAt, kind, label: String(label).slice(0, 80), counts, bytes, fingerprint: fingerprint() };
      fs.writeFileSync(path.join(partial, META_FILE), JSON.stringify(meta));
      fs.renameSync(partial, backupDir(id));
      prune();
      return meta;
    } catch (error) {
      removeDir(partial);
      throw error;
    }
  }

  /** Auto backups are skipped when nothing changed since the newest backup of any kind. */
  function createIfChanged({ label = 'Automatic backup' } = {}) {
    const latest = list()[0];
    const current = fingerprint();
    if (latest && latest.fingerprint === current) return null;
    const empty = [...JSON_COLLECTIONS].every((name) => describeDir(path.join(rootDir, name)).count === 0);
    if (empty) return null;
    return create({ label, kind: 'auto' });
  }

  function restore(id) {
    const meta = readMeta(id);
    if (!meta) throw new Error('Backup not found');
    const safety = create({ label: `Before restoring ${new Date(meta.createdAt).toISOString().slice(0, 16).replace('T', ' ')}`, kind: 'pre-restore' });
    for (const name of JSON_COLLECTIONS) {
      const target = path.join(rootDir, name);
      const staging = `${target}.restoring`;
      removeDir(staging);
      copyFlat(path.join(backupDir(id), name), staging);
      removeDir(target);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.renameSync(staging, target);
    }
    copyFlat(path.join(backupDir(id), ASSETS), path.join(rootDir, ASSETS), { link: true });
    return { restored: meta, safety };
  }

  function remove(id) {
    if (!readMeta(id)) return { success: false };
    removeDir(backupDir(id));
    return { success: true };
  }

  return { list, create, createIfChanged, restore, remove, prune, backupsDir };
}

function registerBackupIpc({ ipcMain, manager, shell, getMainWindow }) {
  const wrap = (fn) => async (_event, ...args) => fn(...args);
  ipcMain.handle('backup:list', wrap(() => manager.list()));
  ipcMain.handle('backup:create', wrap((label) => manager.create({ label: label || 'Manual backup', kind: 'manual' })));
  ipcMain.handle('backup:remove', wrap((id) => manager.remove(id)));
  ipcMain.handle('backup:reveal', wrap(() => shell.openPath(manager.backupsDir)));
  ipcMain.handle('backup:restore', wrap((id) => {
    const result = manager.restore(id);
    const win = getMainWindow();
    if (win) setTimeout(() => win.webContents.reloadIgnoringCache(), 150);
    return { success: true, restored: result.restored };
  }));
}

module.exports = { createBackupManager, registerBackupIpc, JSON_COLLECTIONS };
