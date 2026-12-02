import { useCallback, useRef, useState } from 'react';

const LIMIT = 150;
const COALESCE_MS = 1200;

/**
 * Document state with undo/redo. Consecutive commits sharing a `coalesce` key
 * within a short window (typing, dragging) collapse into one undo step.
 * `replace` updates the present without touching history (e.g. syncing
 * source text), so undo never fights the editor that owns the source.
 */
export function useDocHistory(initial) {
    const [state, setState] = useState({ past: [], present: initial, future: [] });
    const lastCommit = useRef({ key: null, at: 0 });

    const commit = useCallback((updater, { coalesce = null } = {}) => {
        setState(prev => {
            if (!prev.present) return prev;
            const next = typeof updater === 'function' ? updater(prev.present) : updater;
            if (!next || next === prev.present) return prev;
            const now = Date.now();
            const merge = coalesce && lastCommit.current.key === coalesce && now - lastCommit.current.at < COALESCE_MS;
            lastCommit.current = { key: coalesce, at: now };
            if (merge) return { past: prev.past, present: next, future: [] };
            return { past: [...prev.past, prev.present].slice(-LIMIT), present: next, future: [] };
        });
    }, []);

    const replace = useCallback((updater) => {
        setState(prev => {
            const next = typeof updater === 'function' ? updater(prev.present) : updater;
            if (!next || next === prev.present) return prev;
            return { ...prev, present: next };
        });
    }, []);

    const reset = useCallback((doc) => {
        lastCommit.current = { key: null, at: 0 };
        setState({ past: [], present: doc, future: [] });
    }, []);

    const undo = useCallback(() => {
        lastCommit.current = { key: null, at: 0 };
        setState(prev => {
            if (!prev.past.length) return prev;
            const previous = prev.past[prev.past.length - 1];
            return { past: prev.past.slice(0, -1), present: previous, future: [prev.present, ...prev.future] };
        });
    }, []);

    const redo = useCallback(() => {
        lastCommit.current = { key: null, at: 0 };
        setState(prev => {
            if (!prev.future.length) return prev;
            const [next, ...rest] = prev.future;
            return { past: [...prev.past, prev.present], present: next, future: rest };
        });
    }, []);

    return {
        doc: state.present,
        commit,
        replace,
        reset,
        undo,
        redo,
        canUndo: state.past.length > 0,
        canRedo: state.future.length > 0,
    };
}
