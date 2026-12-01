// Storage backends for projectStore. Each backend speaks the same async API:
//   list(collection) -> items[]
//   write(collection, id, data), remove(collection, id), setOrder(collection, ids)
//   putAsset(bytes: Uint8Array, mime) -> assetId, readAsset(assetId) -> Uint8Array
//   assetUrl(assetId) -> Promise<string>
// Optional: flushSync(writes) for the beforeunload path.

const MIME_EXT = {
    'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/gif': 'gif',
    'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/bmp': 'bmp', 'image/avif': 'avif',
    'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
    'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav',
    'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/ogg': 'ogg', 'audio/aac': 'aac'
};
const EXT_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp', avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', aac: 'audio/aac' };

export const extFromMime = (mime) => MIME_EXT[String(mime || '').toLowerCase()] || 'png';
export const mimeFromAssetId = (assetId) => EXT_MIME[String(assetId || '').split('.').pop()] || 'application/octet-stream';

const toHex = (buffer) => Array.from(new Uint8Array(buffer)).map(b => b.toString(16).padStart(2, '0')).join('');

// Content hash used for asset ids. SHA-1 when WebCrypto is available, otherwise a
// 160-bit FNV-style fallback so ids stay the same shape everywhere.
export async function hashBytes(bytes) {
    const subtle = typeof crypto !== 'undefined' && crypto && crypto.subtle;
    if (subtle) {
        try { return toHex(await subtle.digest('SHA-1', bytes)); } catch (_) { /* fall through */ }
    }
    const words = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
    for (let i = 0; i < bytes.length; i++) {
        for (let w = 0; w < words.length; w++) {
            words[w] = Math.imul(words[w] ^ (bytes[i] + w), 0x01000193) >>> 0;
        }
    }
    return words.map(w => w.toString(16).padStart(8, '0')).join('');
}

export function createElectronBackend(api) {
    return {
        name: 'files',
        list: (collection) => api.store.list(collection),
        write: (collection, id, data) => api.store.write(collection, id, data),
        remove: (collection, id) => api.store.remove(collection, id),
        setOrder: (collection, ids) => api.store.setOrder(collection, ids),
        flushSync: (writes) => api.store.flushSync(writes),
        info: () => api.store.info(),
        putAsset: async (bytes, mime) => (await api.assets.put(bytes, mime)).assetId,
        readAsset: async (assetId) => new Uint8Array(await api.assets.read(assetId)),
        assetUrl: async (assetId) => api.assets.url(assetId),
        assetUrlSync: (assetId) => api.assets.url(assetId)
    };
}

export function createMemoryBackend(initial = {}) {
    const data = {};
    const orders = {};
    const assets = new Map();
    Object.entries(initial).forEach(([collection, items]) => {
        data[collection] = new Map(items.map(item => [String(item.id), JSON.parse(JSON.stringify(item))]));
        orders[collection] = items.map(item => String(item.id));
    });
    const coll = (c) => (data[c] = data[c] || new Map());
    return {
        name: 'memory',
        _data: data,
        _assets: assets,
        async list(collection) {
            const map = coll(collection);
            const order = orders[collection] || [];
            const rank = new Map(order.map((id, i) => [id, i]));
            return Array.from(map.entries())
                .sort((a, b) => (rank.has(a[0]) ? rank.get(a[0]) : Infinity) - (rank.has(b[0]) ? rank.get(b[0]) : Infinity))
                .map(([, value]) => JSON.parse(JSON.stringify(value)));
        },
        async write(collection, id, value) { coll(collection).set(String(id), JSON.parse(JSON.stringify(value))); },
        async remove(collection, id) { coll(collection).delete(String(id)); },
        async setOrder(collection, ids) { orders[collection] = ids.map(String); },
        flushSync(writes) {
            writes.forEach(w => {
                if (w.op === 'write') coll(w.collection).set(String(w.id), JSON.parse(JSON.stringify(w.data)));
                if (w.op === 'delete') coll(w.collection).delete(String(w.id));
                if (w.op === 'order') orders[w.collection] = w.ids.map(String);
            });
            return { success: true };
        },
        async putAsset(bytes, mime) {
            const assetId = `${await hashBytes(bytes)}.${extFromMime(mime)}`;
            assets.set(assetId, new Uint8Array(bytes));
            return assetId;
        },
        async readAsset(assetId) {
            if (!assets.has(assetId)) throw new Error(`Asset not found: ${assetId}`);
            return assets.get(assetId);
        },
        async assetUrl(assetId) {
            const bytes = await this.readAsset(assetId);
            let binary = '';
            bytes.forEach(b => { binary += String.fromCharCode(b); });
            return `data:${mimeFromAssetId(assetId)};base64,${btoa(binary)}`;
        }
    };
}

const IDB_NAME = 'mokha-film-suite';
const IDB_VERSION = 1;

const idbRequest = (req) => new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
});

export async function createIndexedDbBackend(collections, idb = (typeof indexedDB !== 'undefined' ? indexedDB : null)) {
    if (!idb) throw new Error('IndexedDB unavailable');
    const db = await new Promise((resolve, reject) => {
        const req = idb.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = () => {
            const upgradeDb = req.result;
            collections.forEach(c => { if (!upgradeDb.objectStoreNames.contains(c)) upgradeDb.createObjectStore(c); });
            if (!upgradeDb.objectStoreNames.contains('_meta')) upgradeDb.createObjectStore('_meta');
            if (!upgradeDb.objectStoreNames.contains('_assets')) upgradeDb.createObjectStore('_assets');
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
    const tx = (storeName, mode = 'readonly') => db.transaction(storeName, mode).objectStore(storeName);
    const objectUrls = new Map();

    return {
        name: 'indexeddb',
        async list(collection) {
            const store = tx(collection);
            const [keys, values] = await Promise.all([idbRequest(store.getAllKeys()), idbRequest(store.getAll())]);
            const order = (await idbRequest(tx('_meta').get(`order:${collection}`))) || [];
            const rank = new Map(order.map((id, i) => [String(id), i]));
            return keys
                .map((key, i) => ({ key: String(key), value: values[i] }))
                .sort((a, b) => (rank.has(a.key) ? rank.get(a.key) : Infinity) - (rank.has(b.key) ? rank.get(b.key) : Infinity))
                .map(entry => entry.value);
        },
        async write(collection, id, value) { await idbRequest(tx(collection, 'readwrite').put(value, String(id))); },
        async remove(collection, id) { await idbRequest(tx(collection, 'readwrite').delete(String(id))); },
        async setOrder(collection, ids) { await idbRequest(tx('_meta', 'readwrite').put(ids.map(String), `order:${collection}`)); },
        async putAsset(bytes, mime) {
            const assetId = `${await hashBytes(bytes)}.${extFromMime(mime)}`;
            await idbRequest(tx('_assets', 'readwrite').put(new Blob([bytes], { type: mime || 'image/png' }), assetId));
            return assetId;
        },
        async readAsset(assetId) {
            const blob = await idbRequest(tx('_assets').get(assetId));
            if (!blob) throw new Error(`Asset not found: ${assetId}`);
            return new Uint8Array(await blob.arrayBuffer());
        },
        async assetUrl(assetId) {
            if (objectUrls.has(assetId)) return objectUrls.get(assetId);
            const blob = await idbRequest(tx('_assets').get(assetId));
            if (!blob) return '';
            const url = URL.createObjectURL(blob);
            objectUrls.set(assetId, url);
            return url;
        }
    };
}

// Last-resort backend that keeps the pre-store behaviour: whole collections
// serialized into localStorage under their legacy keys.
export function createLocalStorageBackend(legacyKeys) {
    const memory = createMemoryBackend();
    const keyFor = (collection) => legacyKeys[collection] || `mokha_store_${collection}`;
    const persist = async (collection) => {
        try { localStorage.setItem(keyFor(collection), JSON.stringify(await memory.list(collection))); } catch (e) { console.warn('[store] localStorage write failed', e); }
    };
    return {
        ...memory,
        name: 'localStorage',
        async list(collection) {
            let items = [];
            try { items = JSON.parse(localStorage.getItem(keyFor(collection)) || '[]'); } catch (_) { items = []; }
            if (!Array.isArray(items)) items = [];
            await memory.setOrder(collection, items.map(i => String(i.id)));
            for (const item of items) await memory.write(collection, item.id, item);
            return memory.list(collection);
        },
        async write(collection, id, value) { await memory.write(collection, id, value); await persist(collection); },
        async remove(collection, id) { await memory.remove(collection, id); await persist(collection); },
        async setOrder(collection, ids) { await memory.setOrder(collection, ids); await persist(collection); },
        flushSync(writes) {
            memory.flushSync(writes);
            const touched = new Set(writes.map(w => w.collection));
            touched.forEach(collection => {
                const map = memory._data[collection];
                if (!map) return;
                try { localStorage.setItem(keyFor(collection), JSON.stringify(Array.from(map.values()))); } catch (_) { /* quota */ }
            });
            return { success: true };
        }
    };
}
