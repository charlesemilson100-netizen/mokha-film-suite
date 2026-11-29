/* Runs inside the page of an AI site. Must stay self-contained: it is stringified and injected. */
function readResultInPage(opts) {
  const strict = !opts || opts.strictVisibility !== false;

  const isVisible = (el) => {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    if (!strict) return true;
    const rect = el.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2;
  };
  const textOf = (el) => String((el && (el.innerText || el.textContent)) || '').replace(/\r\n/g, '\n').trim();

  const generatingSelectors = [
    'button[data-testid="stop-button"]',
    'button[aria-label*="stop" i]',
    'button[title*="stop" i]',
    '[data-testid*="stop-generating" i]',
    'button.stop-generating'
  ];
  const generating = generatingSelectors.some((selector) => {
    try {
      return Array.from(document.querySelectorAll(selector)).some((el) => !el.disabled && isVisible(el));
    } catch (_) {
      return false;
    }
  });

  let selected = '';
  try {
    selected = String(window.getSelection ? window.getSelection().toString() : '').trim();
  } catch (_) {
    selected = '';
  }
  if (selected) return { ok: true, text: selected, source: 'selection', generating };

  const assistantSelectors = [
    '[data-message-author-role="assistant"]',
    'model-response .markdown',
    'message-content .markdown',
    '.model-response-text',
    '.font-claude-message',
    '[data-testid="assistant-message"]',
    '[data-testid*="assistant" i]',
    '[class*="assistant" i][class*="message" i]',
    '[data-role="assistant"]'
  ];
  for (const selector of assistantSelectors) {
    let matches = [];
    try {
      matches = Array.from(document.querySelectorAll(selector));
    } catch (_) {
      matches = [];
    }
    const filled = matches.filter((el) => isVisible(el) && textOf(el));
    if (filled.length) {
      return { ok: true, text: textOf(filled[filled.length - 1]), source: 'assistant', generating };
    }
  }

  const blocks = Array.from(document.querySelectorAll('article, .markdown, [role="article"], .prose'))
    .filter((el) => isVisible(el) && textOf(el).length >= 40);
  if (blocks.length) {
    return { ok: true, text: textOf(blocks[blocks.length - 1]), source: 'block', generating };
  }
  return { ok: false, text: '', source: 'none', generating };
}

function buildReadScript() {
  return `(${readResultInPage.toString()})({ strictVisibility: true })`;
}

module.exports = { readResultInPage, buildReadScript };
