// Helpers for the generic right-click menu on any text field: capture what was
// right-clicked (and its selection) so menu actions can edit it afterwards,
// even though focus moves into the menu.

const TEXT_INPUT_TYPES = new Set(['', 'text', 'search', 'url', 'email', 'tel']);
const EDITABLE_SELECTOR = 'textarea, input, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';

export function captureTextTarget(node) {
    const el = node && typeof node.closest === 'function' ? node.closest(EDITABLE_SELECTOR) : null;
    if (!el) return null;
    if (el.tagName === 'INPUT' && !TEXT_INPUT_TYPES.has(String(el.type || '').toLowerCase())) return null;
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
        const start = typeof el.selectionStart === 'number' ? el.selectionStart : 0;
        const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : 0;
        return {
            kind: 'field',
            el,
            start,
            end,
            selectedText: el.value.slice(start, end),
            fullText: el.value,
            readOnly: !!(el.readOnly || el.disabled)
        };
    }
    const selection = window.getSelection ? window.getSelection() : null;
    let range = null;
    let selectedText = '';
    if (selection && selection.rangeCount > 0 && el.contains(selection.anchorNode)) {
        range = selection.getRangeAt(0).cloneRange();
        selectedText = selection.toString();
    }
    return { kind: 'editable', el, range, selectedText, fullText: el.innerText || el.textContent || '', readOnly: false };
}

export function restoreSelection(target) {
    if (!target || !target.el || !target.el.isConnected) return false;
    target.el.focus();
    if (target.kind === 'field') {
        try { target.el.setSelectionRange(target.start, target.end); } catch (_) { /* some input types disallow selection */ }
    } else if (target.range && window.getSelection) {
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(target.range);
    }
    return true;
}

// Inserting through execCommand keeps React's controlled inputs in sync because
// the browser fires a real input event.
export function insertText(target, text) {
    if (!restoreSelection(target) || target.readOnly) return false;
    if (document.execCommand && document.execCommand('insertText', false, text)) return true;
    if (target.kind === 'field') {
        const el = target.el;
        const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
        setter.call(el, el.value.slice(0, target.start) + text + el.value.slice(target.end));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
    }
    return false;
}

export function deleteSelection(target) {
    if (!target.selectedText) return false;
    return insertText(target, '');
}

export function selectAll(target) {
    if (!target || !target.el) return;
    target.el.focus();
    if (target.kind === 'field') target.el.select();
    else if (window.getSelection) {
        const range = document.createRange();
        range.selectNodeContents(target.el);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
    }
}

export const textForAI = (target) => String((target && (target.selectedText || target.fullText)) || '').trim();
