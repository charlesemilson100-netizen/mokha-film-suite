// Provider connections (API keys, project ids, custom APIs) used by the Cinema Room.
// Kept in its own storage key so it never collides with Settings → Video Preview,
// whose keys are still honoured as a fallback.

import { VideoBridge } from '../../engine/llm';

export const CONNECTIONS_KEY = 'mokha_cinema_connections';

const empty = () => ({ config: {}, custom: [] });

const listeners = new Set();
let cache = null;

function read() {
    if (cache) return cache;
    try {
        const parsed = JSON.parse(localStorage.getItem(CONNECTIONS_KEY) || 'null');
        cache = parsed && typeof parsed === 'object'
            ? { config: parsed.config || {}, custom: Array.isArray(parsed.custom) ? parsed.custom : [] }
            : empty();
    } catch (_) {
        cache = empty();
    }
    return cache;
}

function write(next) {
    cache = next;
    try { localStorage.setItem(CONNECTIONS_KEY, JSON.stringify(next)); } catch (_) { /* storage full or blocked */ }
    listeners.forEach((fn) => fn());
}

export const resetConnectionsCache = () => { cache = null; };

export const loadConnections = () => read();

export const subscribeConnections = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
};
export const getConnectionsSnapshot = () => read();

export function saveProviderConfig(providerId, patch) {
    const current = read();
    const merged = { ...(current.config[providerId] || {}), ...patch };
    Object.keys(merged).forEach((key) => { if (merged[key] === '' || merged[key] === undefined) delete merged[key]; });
    write({ ...current, config: { ...current.config, [providerId]: merged } });
}

export function clearProviderConfig(providerId) {
    const current = read();
    const config = { ...current.config };
    delete config[providerId];
    write({ ...current, config });
}

export function saveCustomProviders(custom) {
    write({ ...read(), custom: Array.isArray(custom) ? custom : [] });
}

// What a provider should use at request time: own settings first, then the
// key from Settings → Video Preview.
export function connectionFor(providerId, legacy) {
    const own = read().config[providerId] || {};
    if (own.apiKey) return { ...own };
    const settings = legacy || VideoBridge.loadSettings();
    const legacyKey = (settings.keys && settings.keys[providerId])
        || (settings.provider === providerId ? settings.apiKey : '');
    return legacyKey ? { ...own, apiKey: String(legacyKey).trim() } : { ...own };
}
