const { ipcRenderer, webFrame } = require('electron');

const MAX_COPY_LENGTH = 20000;
const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);

function isPasswordField(el) {
  return !!el && el.tagName === 'INPUT' && String(el.type || '').toLowerCase() === 'password';
}

function readSelectionText() {
  const active = document.activeElement;
  if (isPasswordField(active)) return '';
  if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) {
    try {
      const start = active.selectionStart;
      const end = active.selectionEnd;
      if (typeof start === 'number' && typeof end === 'number' && end > start) {
        return String(active.value).slice(start, end);
      }
    } catch (_) {
      /* input types without selection support */
    }
  }
  const selection = window.getSelection && window.getSelection();
  return selection ? String(selection.toString()) : '';
}

function reportCopy(text) {
  const value = String(text || '');
  if (!value.trim()) return;
  ipcRenderer.send('browser:copied', {
    text: value.slice(0, MAX_COPY_LENGTH),
    url: location.href,
    title: document.title || ''
  });
}

function onClipboardEvent() {
  reportCopy(readSelectionText());
}

document.addEventListener('copy', onClipboardEvent, true);
document.addEventListener('cut', onClipboardEvent, true);

// Sites with their own "Copy" buttons call navigator.clipboard.writeText, which fires no copy event.
window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  const data = event.data;
  if (!data || data.__mokhaCopy !== nonce || typeof data.text !== 'string') return;
  reportCopy(data.text);
});

const patch = `(() => {
  try {
    const clip = navigator.clipboard;
    if (!clip || typeof clip.writeText !== 'function' || clip.__mokhaPatched) return;
    const original = clip.writeText.bind(clip);
    const wrapped = function writeText(text) {
      try { window.postMessage({ __mokhaCopy: ${JSON.stringify(nonce)}, text: String(text) }, '*'); } catch (_) {}
      return original(text);
    };
    wrapped.toString = () => 'function writeText() { [native code] }';
    Object.defineProperty(clip, 'writeText', { value: wrapped, configurable: true, writable: true });
    Object.defineProperty(clip, '__mokhaPatched', { value: true });
  } catch (_) {}
})();`;

function installPatch() {
  try {
    webFrame.executeJavaScript(patch);
  } catch (_) {
    /* page may block script evaluation */
  }
}

installPatch();
document.addEventListener('DOMContentLoaded', installPatch);
