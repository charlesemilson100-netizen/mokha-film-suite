import {
    createElectronBackend,
    createIndexedDbBackend,
    createLocalStorageBackend,
    createMemoryBackend,
    mimeFromAssetId
} from './storeBackends';

// projectStore keeps every collection in an in-memory cache so the existing
// synchronous code paths (useState initialisers, LocalStorageManager) keep
// working, and writes changes through to disk (Electron) or IndexedDB (web).

export const COLLECTIONS = ['projects', 'storyProjects', 'documents'];
export const LEGACY_KEYS = { projects: 'mokha_projects', storyProjects: 'mokha_story_projects' };
export const MIGRATION_FLAG = 'mokha_store_migrated_v1';
const WRITE_DELAY_MS = 250;

const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

function dataUrlToBytes(dataUrl) {
    const match = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl || '');
    if (!match) throw new Error('Invalid data URL');
    const mime = match[1] || 'application/octet-stream';
    if (match[2]) {
        const binary = atob(match[3]);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return { bytes, mime };
    }
    return { bytes: new TextEncoder().encode(decodeURIComponent(match[3])), mime };
}

export function createProjectStore({ backend, storage = (typeof localStorage !== 'undefined' ? localStorage : null) } = {}) {
    let activeBackend = backend || null;
    const cache = {};
    const snapshots = {};
    const listeners = {};
    const pendingWrites = new Map();
    const pendingOrders = new Map();
    const assetUrlCache = new Map();
    let ready = false;
    let initPromise = null;

    const emit = (collection, detail) => {
        (listeners[collection] || []).slice().forEach(fn => {
            try { fn({ collection, ...detail }); } catch (e) { console.error('[store] listener failed', e); }
        });
        (listeners['*'] || []).slice().forEach(fn => {
            try { fn({ collection, ...detail }); } catch (e) { console.error('[store] listener failed', e); }
        });
    };

    const ensureCollection = (collection) => {
        if (!cache[collection]) cache[collection] = [];
        if (!snapshots[collection]) snapshots[collection] = new Map();
    };

    const scheduleWrite = (collection, id) => {
        const key = `${collection}\u0000${id}`;
        const existing = pendingWrites.get(key);
        if (existing) clearTimeout(existing.timer);
        const entry = { collection, id, timer: null, promise: null };
        entry.timer = setTimeout(() => runWrite(key), WRITE_DELAY_MS);
        pendingWrites.set(key, entry);
    };

    const runWrite = (key) => {
        const entry = pendingWrites.get(key);
        if (!entry) return Promise.resolve();
        pendingWrites.delete(key);
        clearTimeout(entry.timer);
        const item = cache[entry.collection].find(i => String(i.id) === String(entry.id));
        const op = item
            ? activeBackend.write(entry.collection, entry.id, item)
            : activeBackend.remove(entry.collection, entry.id);
        return Promise.resolve(op).catch(e => console.error(`[store] write ${entry.collection}/${entry.id} failed`, e));
    };

    const scheduleOrder = (collection) => {
        const existing = pendingOrders.get(collection);
        if (existing) clearTimeout(existing);
        pendingOrders.set(collection, setTimeout(() => runOrder(collection), WRITE_DELAY_MS));
    };

    const runOrder = (collection) => {
        const timer = pendingOrders.get(collection);
        if (timer === undefined) return Promise.resolve();
        clearTimeout(timer);
        pendingOrders.delete(collection);
        const ids = cache[collection].map(i => String(i.id));
        return Promise.resolve(activeBackend.setOrder(collection, ids)).catch(e => console.error('[store] order write failed', e));
    };

    const readLegacy = (key) => {
        if (!storage) return [];
        try {
            const parsed = JSON.parse(storage.getItem(key) || '[]');
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    };

    async function migrateLegacy() {
        if (!storage || activeBackend.name === 'localStorage') return { migrated: false };
        if (storage.getItem(MIGRATION_FLAG)) return { migrated: false };
        const counts = {};
        for (const [collection, key] of Object.entries(LEGACY_KEYS)) {
            if (cache[collection].length > 0) continue;
            const items = readLegacy(key).filter(item => item && item.id !== undefined && item.id !== null);
            for (const item of items) {
                await activeBackend.write(collection, item.id, item);
            }
            if (items.length) await activeBackend.setOrder(collection, items.map(i => String(i.id)));
            cache[collection] = clone(items);
            snapshots[collection] = new Map(items.map(i => [String(i.id), JSON.stringify(i)]));
            counts[collection] = items.length;
        }
        // Legacy keys are left in place as a backup copy.
        storage.setItem(MIGRATION_FLAG, new Date().toISOString());
        return { migrated: true, counts };
    }

    async function pickBackend() {
        if (activeBackend) return activeBackend;
        const api = typeof window !== 'undefined' ? window.electronAPI : null;
        if (api && api.store && api.store.isAvailable) return createElectronBackend(api);
        try {
            return await createIndexedDbBackend(COLLECTIONS);
        } catch (e) {
            console.warn('[store] IndexedDB unavailable, using localStorage', e);
            return createLocalStorageBackend(LEGACY_KEYS);
        }
    }

    const store = {
        async init() {
            if (initPromise) return initPromise;
            initPromise = (async () => {
                try {
                    activeBackend = await pickBackend();
                    for (const collection of COLLECTIONS) {
                        ensureCollection(collection);
                        const items = await activeBackend.list(collection);
                        cache[collection] = Array.isArray(items) ? items : [];
                        snapshots[collection] = new Map(cache[collection].map(i => [String(i.id), JSON.stringify(i)]));
                    }
                    const migration = await migrateLegacy();
                    ready = true;
                    return { backend: activeBackend.name, ...migration };
                } catch (e) {
                    console.error('[store] init failed, falling back to localStorage', e);
                    activeBackend = createLocalStorageBackend(LEGACY_KEYS);
                    for (const collection of COLLECTIONS) {
                        ensureCollection(collection);
                        cache[collection] = await activeBackend.list(collection);
                        snapshots[collection] = new Map(cache[collection].map(i => [String(i.id), JSON.stringify(i)]));
                    }
                    ready = true;
                    return { backend: activeBackend.name, migrated: false, error: e.message };
                }
            })();
            return initPromise;
        },

        isReady: () => ready,
        backendName: () => (activeBackend ? activeBackend.name : 'none'),
        info: async () => (activeBackend && activeBackend.info ? activeBackend.info() : { backend: store.backendName() }),

        getAll(collection) {
            ensureCollection(collection);
            return cache[collection];
        },

        get(collection, id) {
            ensureCollection(collection);
            return cache[collection].find(i => String(i.id) === String(id)) || null;
        },

        put(collection, item, { origin = 'unknown' } = {}) {
            if (!item || item.id === undefined || item.id === null) throw new Error('put() requires an item with an id');
            ensureCollection(collection);
            const id = String(item.id);
            const serialized = JSON.stringify(item);
            const index = cache[collection].findIndex(i => String(i.id) === id);
            const next = cache[collection].slice();
            if (index >= 0) next[index] = item;
            else next.push(item);
            cache[collection] = next;
            if (snapshots[collection].get(id) === serialized && index >= 0) return item;
            snapshots[collection].set(id, serialized);
            scheduleWrite(collection, id);
            if (index < 0) scheduleOrder(collection);
            emit(collection, { origin, ids: [id] });
            return item;
        },

        update(collection, id, updater, options) {
            const current = store.get(collection, id);
            if (!current) return null;
            return store.put(collection, updater(clone(current)), options);
        },

        replaceAll(collection, items, { origin = 'unknown' } = {}) {
            ensureCollection(collection);
            const list = Array.isArray(items) ? items.filter(i => i && i.id !== undefined && i.id !== null) : [];
            const nextIds = new Set(list.map(i => String(i.id)));
            const changed = [];
            list.forEach(item => {
                const id = String(item.id);
                const serialized = JSON.stringify(item);
                if (snapshots[collection].get(id) !== serialized) {
                    snapshots[collection].set(id, serialized);
                    changed.push(id);
                    scheduleWrite(collection, id);
                }
            });
            const removed = [];
            Array.from(snapshots[collection].keys()).forEach(id => {
                if (!nextIds.has(id)) {
                    snapshots[collection].delete(id);
                    removed.push(id);
                    scheduleWrite(collection, id);
                }
            });
            const orderChanged = cache[collection].map(i => String(i.id)).join('\u0000') !== list.map(i => String(i.id)).join('\u0000');
            cache[collection] = list.slice();
            if (orderChanged) scheduleOrder(collection);
            if (changed.length || removed.length || orderChanged) emit(collection, { origin, ids: changed, removed });
            return { changed, removed };
        },

        remove(collection, id, { origin = 'unknown' } = {}) {
            ensureCollection(collection);
            const key = String(id);
            const before = cache[collection].length;
            cache[collection] = cache[collection].filter(i => String(i.id) !== key);
            if (cache[collection].length === before) return false;
            snapshots[collection].delete(key);
            scheduleWrite(collection, key);
            scheduleOrder(collection);
            emit(collection, { origin, ids: [], removed: [key] });
            return true;
        },

        subscribe(collection, fn) {
            listeners[collection] = listeners[collection] || [];
            listeners[collection].push(fn);
            return () => { listeners[collection] = (listeners[collection] || []).filter(l => l !== fn); };
        },

        async flush() {
            const writes = Array.from(pendingWrites.keys()).map(runWrite);
            const orders = Array.from(pendingOrders.keys()).map(runOrder);
            await Promise.all([...writes, ...orders]);
        },

        // Synchronous best-effort flush for beforeunload.
        flushSync() {
            if (!activeBackend) return;
            const writes = [];
            Array.from(pendingWrites.entries()).forEach(([key, entry]) => {
                clearTimeout(entry.timer);
                pendingWrites.delete(key);
                const item = cache[entry.collection].find(i => String(i.id) === String(entry.id));
                writes.push(item
                    ? { op: 'write', collection: entry.collection, id: entry.id, data: item }
                    : { op: 'delete', collection: entry.collection, id: entry.id });
            });
            Array.from(pendingOrders.entries()).forEach(([collection, timer]) => {
                clearTimeout(timer);
                pendingOrders.delete(collection);
                writes.push({ op: 'order', collection, ids: cache[collection].map(i => String(i.id)) });
            });
            if (!writes.length) return;
            if (activeBackend.flushSync) activeBackend.flushSync(writes);
            else writes.forEach(w => {
                if (w.op === 'write') activeBackend.write(w.collection, w.id, w.data);
                else if (w.op === 'delete') activeBackend.remove(w.collection, w.id);
                else activeBackend.setOrder(w.collection, w.ids);
            });
        },

        pendingCount: () => pendingWrites.size + pendingOrders.size,

        // ── Assets ─────────────────────────────────────────────────────────
        async putAsset(input, mimeHint) {
            let bytes;
            let mime = mimeHint;
            if (typeof input === 'string') {
                ({ bytes, mime } = dataUrlToBytes(input));
            } else if (input instanceof Uint8Array) {
                bytes = input;
            } else if (input && typeof input.arrayBuffer === 'function') {
                bytes = new Uint8Array(await input.arrayBuffer());
                mime = mime || input.type;
            } else if (input instanceof ArrayBuffer) {
                bytes = new Uint8Array(input);
            } else {
                throw new Error('Unsupported asset input');
            }
            return activeBackend.putAsset(bytes, mime || 'image/png');
        },

        readAsset: (assetId) => activeBackend.readAsset(assetId),

        async readAssetAsDataUrl(assetId) {
            const bytes = await activeBackend.readAsset(assetId);
            let binary = '';
            const chunk = 0x8000;
            for (let i = 0; i < bytes.length; i += chunk) {
                binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
            }
            return `data:${mimeFromAssetId(assetId)};base64,${btoa(binary)}`;
        },

        assetUrlSync(assetId) {
            if (!assetId) return '';
            if (activeBackend && activeBackend.assetUrlSync) return activeBackend.assetUrlSync(assetId);
            return assetUrlCache.get(assetId) || '';
        },

        async assetUrl(assetId) {
            if (!assetId) return '';
            if (assetUrlCache.has(assetId)) return assetUrlCache.get(assetId);
            const url = await activeBackend.assetUrl(assetId);
            assetUrlCache.set(assetId, url);
            return url;
        }
    };
    return store;
}

export const projectStore = createProjectStore();

export { createMemoryBackend };
