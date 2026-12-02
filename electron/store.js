const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const fsp = fs.promises;

const COLLECTIONS = new Set(['projects', 'storyProjects', 'documents']);
const ORDER_FILE = '_order.json';
const ASSET_ID_RE = /^[a-f0-9]{40}\.(png|jpe?g|gif|webp|svg|bmp|avif|mp4|webm|mov|mp3|wav|m4a|ogg|aac)$/;
const MIME_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
  'image/avif': 'avif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/ogg': 'ogg',
  'audio/aac': 'aac'
};

// Reversible, collision-free mapping from arbitrary ids (strings or numbers) to file names.
function encodeId(id) {
  return String(id).replace(/[^a-zA-Z0-9_-]/g, (c) => `~${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

function decodeId(name) {
  return name.replace(/~([0-9a-f]{4})/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function assertCollection(collection) {
  if (!COLLECTIONS.has(collection)) {
    throw new Error(`Unknown collection: ${collection}`);
  }
}

function assertId(id) {
  if (id === undefined || id === null || String(id).length === 0) {
    throw new Error('Item id is required');
  }
}

function extFromMime(mime) {
  return MIME_EXT[String(mime || '').toLowerCase()] || 'png';
}

function isValidAssetId(assetId) {
  return typeof assetId === 'string' && ASSET_ID_RE.test(assetId);
}

function writeFileAtomicSync(file, contents) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, contents);
  fs.renameSync(tmp, file);
}

async function writeFileAtomic(file, contents) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fsp.writeFile(tmp, contents);
  await fsp.rename(tmp, file);
}

function createStore(rootDir) {
  const collectionDir = (collection) => path.join(rootDir, collection);
  const itemFile = (collection, id) => path.join(collectionDir(collection), `${encodeId(id)}.json`);
  const assetsDir = path.join(rootDir, 'assets');

  async function readOrder(collection) {
    try {
      const raw = await fsp.readFile(path.join(collectionDir(collection), ORDER_FILE), 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch (_) {
      return [];
    }
  }

  return {
    rootDir,

    async list(collection) {
      assertCollection(collection);
      let names = [];
      try {
        names = await fsp.readdir(collectionDir(collection));
      } catch (error) {
        if (error.code === 'ENOENT') return [];
        throw error;
      }
      const entries = [];
      for (const name of names) {
        if (!name.endsWith('.json') || name === ORDER_FILE) continue;
        const file = path.join(collectionDir(collection), name);
        try {
          const [raw, stat] = await Promise.all([fsp.readFile(file, 'utf8'), fsp.stat(file)]);
          entries.push({ key: decodeId(name.slice(0, -5)), data: JSON.parse(raw), mtime: stat.mtimeMs });
        } catch (error) {
          console.error(`[store] Skipping unreadable ${file}:`, error.message);
        }
      }
      const order = await readOrder(collection);
      const rank = new Map(order.map((id, index) => [id, index]));
      entries.sort((a, b) => {
        const ra = rank.has(a.key) ? rank.get(a.key) : Infinity;
        const rb = rank.has(b.key) ? rank.get(b.key) : Infinity;
        if (ra !== rb) return ra - rb;
        return a.mtime - b.mtime;
      });
      return entries.map((entry) => entry.data);
    },

    async read(collection, id) {
      assertCollection(collection);
      assertId(id);
      try {
        return JSON.parse(await fsp.readFile(itemFile(collection, id), 'utf8'));
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    },

    async write(collection, id, data) {
      assertCollection(collection);
      assertId(id);
      await writeFileAtomic(itemFile(collection, id), JSON.stringify(data));
      return { success: true };
    },

    writeSync(collection, id, data) {
      assertCollection(collection);
      assertId(id);
      writeFileAtomicSync(itemFile(collection, id), JSON.stringify(data));
      return { success: true };
    },

    async remove(collection, id) {
      assertCollection(collection);
      assertId(id);
      try {
        await fsp.unlink(itemFile(collection, id));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      return { success: true };
    },

    removeSync(collection, id) {
      assertCollection(collection);
      assertId(id);
      try {
        fs.unlinkSync(itemFile(collection, id));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      return { success: true };
    },

    async setOrder(collection, ids) {
      assertCollection(collection);
      const list = Array.isArray(ids) ? ids.map(String) : [];
      await writeFileAtomic(path.join(collectionDir(collection), ORDER_FILE), JSON.stringify(list));
      return { success: true };
    },

    setOrderSync(collection, ids) {
      assertCollection(collection);
      const list = Array.isArray(ids) ? ids.map(String) : [];
      writeFileAtomicSync(path.join(collectionDir(collection), ORDER_FILE), JSON.stringify(list));
      return { success: true };
    },

    async putAsset(bytes, mime) {
      const buffer = Buffer.from(bytes);
      if (buffer.length === 0) throw new Error('Empty asset');
      const hash = crypto.createHash('sha1').update(buffer).digest('hex');
      const assetId = `${hash}.${extFromMime(mime)}`;
      const file = path.join(assetsDir, assetId);
      if (!fs.existsSync(file)) {
        await writeFileAtomic(file, buffer);
      }
      return { assetId };
    },

    assetPath(assetId) {
      if (!isValidAssetId(assetId)) return null;
      return path.join(assetsDir, assetId);
    },

    async readAsset(assetId) {
      const file = this.assetPath(assetId);
      if (!file) throw new Error('Invalid asset id');
      return fsp.readFile(file);
    },

    async removeAsset(assetId) {
      const file = this.assetPath(assetId);
      if (!file) return { success: false };
      try {
        await fsp.unlink(file);
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      return { success: true };
    }
  };
}

function registerStoreIpc(ipcMain, store) {
  const wrap = (fn) => async (_event, ...args) => fn(...args);
  ipcMain.handle('store:list', wrap((collection) => store.list(collection)));
  ipcMain.handle('store:read', wrap((collection, id) => store.read(collection, id)));
  ipcMain.handle('store:write', wrap((collection, id, data) => store.write(collection, id, data)));
  ipcMain.handle('store:delete', wrap((collection, id) => store.remove(collection, id)));
  ipcMain.handle('store:set-order', wrap((collection, ids) => store.setOrder(collection, ids)));
  ipcMain.handle('store:info', wrap(() => ({ rootDir: store.rootDir })));
  ipcMain.handle('asset:put', wrap((bytes, mime) => store.putAsset(bytes, mime)));
  ipcMain.handle('asset:read', wrap(async (assetId) => new Uint8Array(await store.readAsset(assetId))));
  ipcMain.handle('asset:remove', wrap((assetId) => store.removeAsset(assetId)));

  // beforeunload cannot await an async round-trip, so the final flush is synchronous.
  ipcMain.on('store:flush-sync', (event, writes) => {
    try {
      for (const entry of Array.isArray(writes) ? writes : []) {
        if (entry.op === 'write') store.writeSync(entry.collection, entry.id, entry.data);
        else if (entry.op === 'delete') store.removeSync(entry.collection, entry.id);
        else if (entry.op === 'order') store.setOrderSync(entry.collection, entry.ids);
      }
      event.returnValue = { success: true };
    } catch (error) {
      event.returnValue = { success: false, error: error.message };
    }
  });
}

module.exports = {
  COLLECTIONS,
  createStore,
  registerStoreIpc,
  encodeId,
  decodeId,
  isValidAssetId,
  extFromMime
};
