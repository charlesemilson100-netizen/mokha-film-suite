import { useSyncExternalStore } from 'react';

const safeStorage = () => {
    try { return typeof window !== 'undefined' ? window.localStorage : null; } catch (_e) { return null; }
};

// A tiny localStorage-backed store that React components can subscribe to.
export function createPersistedStore(key, { fallback, normalize = (v) => v, storage } = {}) {
    let value;
    let loaded = false;
    const listeners = new Set();
    const backend = () => storage || safeStorage();

    const load = () => {
        if (loaded) return value;
        loaded = true;
        try {
            const raw = backend()?.getItem(key);
            value = normalize(raw ? JSON.parse(raw) : undefined);
        } catch (_e) {
            value = normalize(undefined);
        }
        if (value === undefined) value = typeof fallback === 'function' ? fallback() : fallback;
        return value;
    };

    const get = () => load();
    const set = (next) => {
        const resolved = typeof next === 'function' ? next(load()) : next;
        value = normalize(resolved);
        try { backend()?.setItem(key, JSON.stringify(value)); } catch (_e) { /* storage full or unavailable */ }
        listeners.forEach((l) => l());
        return value;
    };
    const subscribe = (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    };
    const reset = () => { loaded = false; value = undefined; listeners.forEach((l) => l()); };
    const useValue = () => useSyncExternalStore(subscribe, get, get);

    return { get, set, subscribe, reset, useValue };
}
