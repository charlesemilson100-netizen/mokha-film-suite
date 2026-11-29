import { useCallback, useEffect, useRef, useState } from 'react';
import {
    getFieldLabel,
    insertIntoField,
    isEditableTarget,
    isTargetUsable,
    loadSmartPasteAuto,
    saveSmartPasteAuto,
    undoInsertion,
} from '../../engine/smartPaste';

const DEDUPE_MS = 700;
export const EDITOR_FALLBACK_LABEL = 'Editor prompt';

const getBrowserApi = () => (window.electronAPI && window.electronAPI.browser ? window.electronAPI.browser : null);

// Tracks the last text field the user touched and sends text copied in Studio Browser into it.
// `fallbackInsert(text)` handles the case where no field is tracked; it returns an undo function.
export function useSmartPaste({ addToast, fallbackInsert, shortcutEnabled = true }) {
    const [auto, setAutoState] = useState(() => loadSmartPasteAuto());
    const [targetLabel, setTargetLabel] = useState('');
    const targetRef = useRef(null);
    const autoRef = useRef(auto);
    const lastCopyRef = useRef({ text: '', at: 0 });
    const lastDeliveredRef = useRef({ text: '', at: 0 });
    const toastRef = useRef(addToast);
    const fallbackRef = useRef(fallbackInsert);
    toastRef.current = addToast;
    fallbackRef.current = fallbackInsert;
    autoRef.current = auto;
    const shortcutRef = useRef(shortcutEnabled);
    shortcutRef.current = shortcutEnabled;

    const setAuto = useCallback((next) => {
        const value = typeof next === 'function' ? next(autoRef.current) : !!next;
        autoRef.current = value;
        saveSmartPasteAuto(value);
        setAutoState(value);
    }, []);

    useEffect(() => {
        const onFocusIn = (event) => {
            const el = event.target;
            if (!isEditableTarget(el)) return;
            targetRef.current = el;
            setTargetLabel(getFieldLabel(el));
        };
        document.addEventListener('focusin', onFocusIn, true);
        const sweep = setInterval(() => {
            if (targetRef.current && !isTargetUsable(targetRef.current)) {
                targetRef.current = null;
                setTargetLabel('');
            }
        }, 1500);
        return () => {
            document.removeEventListener('focusin', onFocusIn, true);
            clearInterval(sweep);
        };
    }, []);

    const notify = (message, type, action) => {
        if (typeof toastRef.current === 'function') toastRef.current(message, type, undefined, action ? { action } : undefined);
    };

    const deliver = useCallback((text) => {
        const incoming = String(text || '');
        if (!incoming.trim()) return false;
        lastDeliveredRef.current = { text: incoming, at: Date.now() };
        const el = targetRef.current;
        if (isTargetUsable(el)) {
            const label = getFieldLabel(el);
            const record = insertIntoField(el, incoming);
            if (record) {
                notify(`Pasted into "${label}"`, 'success', {
                    label: 'Undo',
                    onClick: () => { undoInsertion(record); },
                });
                return true;
            }
        }
        const undo = typeof fallbackRef.current === 'function' ? fallbackRef.current(incoming) : null;
        if (undo === null || undo === undefined) {
            notify('No field to paste into - click a text field first', 'warning');
            return false;
        }
        notify(`Added to ${EDITOR_FALLBACK_LABEL.toLowerCase()}`, 'success', typeof undo === 'function' ? { label: 'Undo', onClick: undo } : undefined);
        return true;
    }, []);

    const resolveText = useCallback(async () => {
        const api = getBrowserApi();
        if (api && typeof api.getSelection === 'function') {
            try {
                const result = await api.getSelection();
                const selected = String((result && result.text) || '').trim();
                if (selected) return selected;
            } catch (_) {
                /* fall through */
            }
        }
        if (lastCopyRef.current.text) return lastCopyRef.current.text;
        try {
            return String(await navigator.clipboard.readText() || '');
        } catch (_) {
            return '';
        }
    }, []);

    const sendToField = useCallback(async (explicitText) => {
        const text = typeof explicitText === 'string' && explicitText ? explicitText : await resolveText();
        if (!String(text || '').trim()) {
            notify('Select or copy text in the browser first', 'warning');
            return false;
        }
        return deliver(text);
    }, [deliver, resolveText]);

    useEffect(() => {
        const api = getBrowserApi();
        const unsubs = [];
        if (api && typeof api.onCopy === 'function') {
            unsubs.push(api.onCopy((payload) => {
                const text = payload && typeof payload.text === 'string' ? payload.text : '';
                if (!text.trim()) return;
                lastCopyRef.current = { text, at: Date.now() };
                if (!autoRef.current) return;
                const last = lastDeliveredRef.current;
                if (last.text === text && Date.now() - last.at < DEDUPE_MS) return;
                deliver(text);
            }));
        }
        if (api && typeof api.onSendShortcut === 'function') {
            unsubs.push(api.onSendShortcut(() => { sendToField(); }));
        }
        const onKeyDown = (event) => {
            const key = typeof event.key === 'string' ? event.key.toLowerCase() : '';
            if (shortcutRef.current && (event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && key === 'v') {
                event.preventDefault();
                sendToField();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            unsubs.forEach((fn) => { if (typeof fn === 'function') fn(); });
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [deliver, sendToField]);

    return {
        auto,
        setAuto,
        sendToField,
        hasTarget: !!targetLabel,
        targetLabel: targetLabel || EDITOR_FALLBACK_LABEL,
    };
}
