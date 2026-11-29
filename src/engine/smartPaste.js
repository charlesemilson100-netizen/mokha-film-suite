export const SMART_PASTE_AUTO_KEY = 'mokha_smartpaste_auto';
export const SMART_PASTE_IGNORE_ATTR = 'data-smartpaste-ignore';
export const SMART_PASTE_LABEL_ATTR = 'data-smartpaste-label';
export const MAX_INSERT_LENGTH = 20000;

const TEXT_INPUT_TYPES = new Set(['', 'text', 'search', 'url', 'email', 'tel']);

export const loadSmartPasteAuto = () => {
    try {
        return localStorage.getItem(SMART_PASTE_AUTO_KEY) !== 'off';
    } catch (_) {
        return true;
    }
};

export const saveSmartPasteAuto = (enabled) => {
    try {
        localStorage.setItem(SMART_PASTE_AUTO_KEY, enabled ? 'on' : 'off');
    } catch (_) {
        /* storage unavailable */
    }
};

export const isEditableTarget = (el) => {
    if (!el || el.nodeType !== 1) return false;
    if (typeof el.closest === 'function' && el.closest(`[${SMART_PASTE_IGNORE_ATTR}]`)) return false;
    const tag = el.tagName;
    if (tag === 'TEXTAREA') return !el.disabled && !el.readOnly;
    if (tag === 'INPUT') {
        const type = String(el.type || '').toLowerCase();
        return TEXT_INPUT_TYPES.has(type) && !el.disabled && !el.readOnly;
    }
    return !!el.isContentEditable;
};

const humanize = (raw) => String(raw || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_.[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const tidy = (raw) => {
    const text = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!text) return '';
    return text.length > 42 ? `${text.slice(0, 41)}…` : text;
};

export const getFieldLabel = (el) => {
    if (!el) return 'Text field';
    const explicit = tidy(el.getAttribute && el.getAttribute(SMART_PASTE_LABEL_ATTR));
    if (explicit) return explicit;
    const aria = tidy(el.getAttribute && el.getAttribute('aria-label'));
    if (aria) return aria;
    if (el.labels && el.labels.length) {
        const fromLabel = tidy(el.labels[0].textContent);
        if (fromLabel) return fromLabel;
    }
    const labelledBy = el.getAttribute && el.getAttribute('aria-labelledby');
    if (labelledBy && el.ownerDocument) {
        const ref = el.ownerDocument.getElementById(labelledBy.split(/\s+/)[0]);
        const fromRef = tidy(ref && ref.textContent);
        if (fromRef) return fromRef;
    }
    const placeholder = tidy(el.getAttribute && el.getAttribute('placeholder'));
    if (placeholder) return placeholder;
    const title = tidy(el.getAttribute && el.getAttribute('title'));
    if (title) return title;
    const named = tidy(humanize((el.getAttribute && (el.getAttribute('name') || el.id)) || ''));
    if (named) return named.charAt(0).toUpperCase() + named.slice(1);
    return el.tagName === 'TEXTAREA' || el.isContentEditable ? 'Text area' : 'Text field';
};

// Inserts at the caret (after any selected text, never replacing it) or appends on a new line.
export const computeInsertion = (value, selStart, selEnd, text) => {
    const current = String(value || '');
    const incoming = String(text || '').slice(0, MAX_INSERT_LENGTH);
    const hasCaret = Number.isInteger(selStart) && Number.isInteger(selEnd) && selStart >= 0 && selEnd <= current.length;
    const caretUnknownOrAtStartOfEmpty = !hasCaret || (!current && selStart === 0);
    if (!incoming) return { value: current, caret: hasCaret ? selEnd : current.length, inserted: '' };
    if (caretUnknownOrAtStartOfEmpty || selEnd >= current.length) {
        const needsBreak = current.length > 0 && !/\s$/.test(current);
        const inserted = `${needsBreak ? '\n' : ''}${incoming}`;
        const next = current + inserted;
        return { value: next, caret: next.length, inserted };
    }
    const next = current.slice(0, selEnd) + incoming + current.slice(selEnd);
    return { value: next, caret: selEnd + incoming.length, inserted: incoming };
};

const setNativeValue = (el, value) => {
    const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor && descriptor.set) descriptor.set.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
};

const flash = (el) => {
    if (typeof el.animate !== 'function') return;
    try {
        el.animate(
            [{ boxShadow: '0 0 0 3px rgba(34,211,238,0.95)' }, { boxShadow: '0 0 0 0 rgba(34,211,238,0)' }],
            { duration: 1100, easing: 'ease-out' }
        );
    } catch (_) {
        /* animation is cosmetic */
    }
};

// Returns an undo record, or null when nothing was inserted.
export const insertIntoField = (el, text, options = {}) => {
    if (!isEditableTarget(el) || !String(text || '').trim()) return null;
    if (el.isContentEditable && el.tagName !== 'TEXTAREA' && el.tagName !== 'INPUT') {
        const before = el.innerHTML;
        const incoming = String(text).slice(0, MAX_INSERT_LENGTH);
        const separator = el.textContent && !/\s$/.test(el.textContent) ? '\n' : '';
        const range = el.ownerDocument.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        const done = el.ownerDocument.execCommand('insertText', false, separator + incoming);
        if (!done) {
            el.textContent = (el.textContent || '') + separator + incoming;
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }
        flash(el);
        return { el, kind: 'editable', before };
    }
    const before = { value: el.value, selStart: el.selectionStart, selEnd: el.selectionEnd };
    const result = computeInsertion(el.value, el.selectionStart, el.selectionEnd, text);
    if (!result.inserted) return null;
    setNativeValue(el, result.value);
    try {
        el.setSelectionRange(result.caret, result.caret);
    } catch (_) {
        /* input types without selection support */
    }
    if (options.focus) el.focus();
    flash(el);
    return { el, kind: 'value', before, inserted: result.inserted, after: result.value };
};

// Only undoes when the field still holds exactly what we wrote, so later typing is never lost.
export const undoInsertion = (record) => {
    if (!record || !record.el || !record.el.isConnected) return false;
    const { el } = record;
    if (record.kind === 'editable') {
        el.innerHTML = record.before;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
    }
    if (el.value !== record.after) return false;
    setNativeValue(el, record.before.value);
    try {
        el.setSelectionRange(record.before.selStart, record.before.selEnd);
    } catch (_) {
        /* ignore */
    }
    return true;
};

export const isTargetUsable = (el) => !!el && el.isConnected && !el.hidden && isEditableTarget(el);
