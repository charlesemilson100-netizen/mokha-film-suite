/* Runs inside the page of an AI site. Must stay self-contained: it is stringified and injected. */
async function fillPromptInPage(text, mode, submit, opts) {
  const strict = !opts || opts.strictVisibility !== false;
  const append = mode === 'append';

  const isVisible = (el) => {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (!strict) return true;
    const rect = el.getBoundingClientRect();
    return rect.width > 4 && rect.height > 4;
  };
  const isEditableHost = (el) => {
    if (!el || !el.tagName) return false;
    const attr = el.getAttribute('contenteditable');
    return el.isContentEditable === true || attr === '' || attr === 'true' || attr === 'plaintext-only';
  };
  const isTextField = (el) => {
    if (!el || !el.tagName) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName !== 'INPUT') return false;
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    return type === 'text';
  };
  const looksLikeSearch = (el) => {
    const label = `${el.getAttribute('aria-label') || ''} ${el.getAttribute('placeholder') || ''} ${el.getAttribute('role') || ''} ${el.getAttribute('name') || ''}`.toLowerCase();
    return /search|find|filter|url|address/.test(label);
  };
  const usable = (el) => {
    if (!el || el.disabled || el.readOnly || el.getAttribute('aria-disabled') === 'true') return false;
    if (!(isTextField(el) || isEditableHost(el))) return false;
    return isVisible(el);
  };
  const area = (el) => {
    const rect = el.getBoundingClientRect();
    return rect.width * rect.height;
  };

  const find = () => {
    const active = document.activeElement;
    if (active && active !== document.body && usable(active) && !looksLikeSearch(active)) return active;

    const selectors = [
      '#prompt-textarea',
      'textarea[data-testid*="prompt" i]',
      'textarea[placeholder*="prompt" i]',
      'textarea[placeholder*="describe" i]',
      'textarea[placeholder*="ask" i]',
      'textarea[placeholder*="message" i]',
      'textarea[aria-label*="prompt" i]',
      'rich-textarea .ql-editor',
      'div.ProseMirror[contenteditable]',
      'div[contenteditable][role="textbox"]',
      'div[contenteditable][data-lexical-editor]',
      'input[placeholder*="prompt" i]'
    ];
    for (const selector of selectors) {
      let matches = [];
      try {
        matches = Array.from(document.querySelectorAll(selector));
      } catch (_) {
        matches = [];
      }
      const hit = matches.filter((el) => usable(el) && !looksLikeSearch(el));
      if (hit.length) return hit.sort((a, b) => area(b) - area(a))[0];
    }
    const generic = Array.from(document.querySelectorAll('textarea, [contenteditable]'))
      .filter((el) => usable(el) && !looksLikeSearch(el));
    if (!generic.length) return null;
    return generic.sort((a, b) => area(b) - area(a))[0];
  };

  const target = find();
  if (!target) return { ok: false, reason: 'no-input' };

  target.focus();
  let method = 'field';
  let expected = String(text);
  if (isTextField(target)) {
    const proto = target.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    const current = String(target.value || '');
    const next = append && current.trim() ? `${current}\n${text}` : String(text);
    setter.call(target, next);
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
    try { target.setSelectionRange(next.length, next.length); } catch (_) { /* not selectable */ }
    expected = next;
  } else {
    method = 'editable';
    const selection = window.getSelection();
    const current = String(target.innerText || target.textContent || '');
    selection.removeAllRanges();
    const range = document.createRange();
    range.selectNodeContents(target);
    if (append && current.trim()) range.collapse(false);
    selection.addRange(range);
    const piece = append && current.trim() ? `\n${text}` : String(text);
    let inserted = false;
    try {
      inserted = typeof document.execCommand === 'function' && document.execCommand('insertText', false, piece);
    } catch (_) {
      inserted = false;
    }
    if (!inserted) {
      target.textContent = append && current.trim() ? `${current}\n${text}` : String(text);
      target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: String(text) }));
    }
  }

  const probe = String(text).trim().slice(0, 24);
  const after = isTextField(target) ? String(target.value || '') : String(target.innerText || target.textContent || '');
  if (probe && !after.includes(probe) && !after.replace(/\s+/g, ' ').includes(probe.replace(/\s+/g, ' '))) {
    return { ok: false, reason: 'not-applied', method };
  }

  let submitted = false;
  if (submit) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const buttonSelectors = [
      'button[data-testid="send-button"]',
      'button[data-testid*="send" i]',
      'button[aria-label*="send" i]',
      'button[aria-label*="submit" i]',
      'button[aria-label*="generate" i]',
      'button[type="submit"]'
    ];
    const scope = target.closest('form') || document;
    let button = null;
    for (const selector of buttonSelectors) {
      const found = Array.from(scope.querySelectorAll(selector)).find((el) => !el.disabled && el.getAttribute('aria-disabled') !== 'true' && isVisible(el));
      if (found) { button = found; break; }
    }
    if (button) {
      button.click();
      submitted = true;
    } else {
      const init = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
      target.dispatchEvent(new KeyboardEvent('keydown', init));
      target.dispatchEvent(new KeyboardEvent('keyup', init));
      submitted = true;
    }
  }
  return { ok: true, method, submitted };
}

function buildFillScript({ text, mode, submit }) {
  const safeMode = mode === 'append' ? 'append' : 'replace';
  return `(${fillPromptInPage.toString()})(${JSON.stringify(String(text || ''))}, ${JSON.stringify(safeMode)}, ${submit ? 'true' : 'false'}, { strictVisibility: true })`;
}

module.exports = { fillPromptInPage, buildFillScript };
