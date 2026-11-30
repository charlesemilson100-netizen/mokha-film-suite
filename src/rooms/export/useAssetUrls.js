import { useCallback, useEffect, useRef, useState } from 'react';

/** Resolves asset ids to displayable URLs, loading the ones the backend can't resolve synchronously. */
export function useAssetUrls(store, assetIds) {
    const [, setVersion] = useState(0);
    const cache = useRef(new Map());
    const pending = useRef(new Set());

    const key = assetIds.join('|');
    useEffect(() => {
        let alive = true;
        assetIds.forEach(id => {
            if (!id || cache.current.has(id) || pending.current.has(id)) return;
            const sync = store.assetUrlSync(id);
            if (sync) { cache.current.set(id, sync); return; }
            pending.current.add(id);
            store.assetUrl(id)
                .then(url => { cache.current.set(id, url || ''); })
                .catch(() => { cache.current.set(id, ''); })
                .finally(() => {
                    pending.current.delete(id);
                    if (alive) setVersion(v => v + 1);
                });
        });
        return () => { alive = false; };
    }, [key, store]);

    return useCallback((id) => {
        if (!id) return '';
        if (cache.current.has(id)) return cache.current.get(id);
        const sync = store.assetUrlSync(id);
        if (sync) cache.current.set(id, sync);
        return sync || '';
    }, [store]);
}

/** Reads natural pixel size of an image source. */
export function imageSize(src) {
    return new Promise(resolve => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () => resolve(null);
        img.src = src;
    });
}
