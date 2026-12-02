// Site adapters for the Browser Bridge: how to find the chat input, the send
// button and the last assistant reply on each AI chat site. Every selector is a
// list so one site redesign degrades to the next candidate instead of breaking.
//
// The page* functions run inside the Studio Browser page (via executeJavaScript)
// and take the document as a parameter so they can be tested against fixtures.

const AI_SITES = {
  chatgpt: {
    id: 'chatgpt',
    label: 'ChatGPT',
    url: 'https://chatgpt.com/',
    hosts: ['chatgpt.com', 'chat.openai.com'],
    input: [
      '#prompt-textarea[contenteditable="true"]',
      '#prompt-textarea',
      'div.ProseMirror[contenteditable="true"]',
      'form textarea:not([disabled])',
      '[contenteditable="true"][role="textbox"]'
    ],
    send: [
      '[data-testid="send-button"]',
      'button#composer-submit-button',
      'button[aria-label="Send prompt"]',
      'button[aria-label*="Send" i]',
      'form button[type="submit"]'
    ],
    reply: [
      '[data-message-author-role="assistant"] .markdown',
      '[data-message-author-role="assistant"]',
      'article [class*="markdown"]'
    ]
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini',
    url: 'https://gemini.google.com/app',
    hosts: ['gemini.google.com'],
    input: [
      'rich-textarea .ql-editor[contenteditable="true"]',
      'rich-textarea .ql-editor',
      'div.ql-editor[contenteditable="true"]',
      '[contenteditable="true"][role="textbox"]',
      'textarea:not([disabled])'
    ],
    send: [
      'button.send-button',
      'button[aria-label="Send message"]',
      'button[aria-label*="Send" i]',
      'button[type="submit"]'
    ],
    reply: [
      'model-response message-content .markdown',
      'model-response message-content',
      'message-content .markdown',
      'model-response'
    ]
  }
};

// Lets tests and demos point an adapter at a local page, e.g.
// MOKHA_AI_SITE_URL_CHATGPT=http://127.0.0.1:8123/chatgpt.html
function getSite(id, env = process.env) {
  const base = AI_SITES[String(id || '').toLowerCase()];
  if (!base) return null;
  const override = env && env[`MOKHA_AI_SITE_URL_${base.id.toUpperCase()}`];
  if (!override) return base;
  let host = '';
  try { host = new URL(override).host; } catch (_) { return base; }
  return { ...base, url: override, hosts: [...base.hosts, host] };
}

function siteForUrl(url, env = process.env) {
  let host = '';
  try { host = new URL(String(url || '')).host; } catch (_) { return null; }
  for (const id of Object.keys(AI_SITES)) {
    const site = getSite(id, env);
    if (site.hosts.some(h => host === h || host.endsWith(`.${h}`))) return site;
  }
  return null;
}

function isOnSite(url, site) {
  if (!site) return false;
  let parsed;
  try { parsed = new URL(String(url || '')); } catch (_) { return false; }
  if (!site.hosts.some(h => parsed.host === h || parsed.host.endsWith(`.${h}`))) return false;
  let target;
  try { target = new URL(site.url); } catch (_) { return true; }
  // A local override shares its host with other pages; require the same path.
  if (target.host === parsed.host && !AI_SITES[site.id].hosts.includes(parsed.host)) {
    return parsed.pathname === target.pathname;
  }
  return true;
}

// ── Page functions (serialized into the page; keep them self-contained) ──

function pageFindInput(doc, selectors) {
  const usable = (el) => {
    if (!el || el.disabled || el.hidden) return false;
    if (el.getAttribute('aria-hidden') === 'true' || el.getAttribute('aria-disabled') === 'true') return false;
    const ce = el.getAttribute('contenteditable');
    if (ce === 'false') return false;
    const style = doc.defaultView && doc.defaultView.getComputedStyle ? doc.defaultView.getComputedStyle(el) : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    return true;
  };
  const hasBox = (el) => {
    const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    return !!(r && (r.width > 0 || r.height > 0));
  };
  for (const selector of selectors) {
    let candidates = [];
    try { candidates = Array.from(doc.querySelectorAll(selector)).filter(usable); } catch (_) { continue; }
    if (!candidates.length) continue;
    const el = candidates.find(hasBox) || candidates[0];
    const kind = el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' ? 'field' : 'editable';
    el.focus();
    if (kind === 'field') {
      const end = String(el.value || '').length;
      try { el.setSelectionRange(end, end); } catch (_) { /* not a text field */ }
    } else if (doc.createRange && doc.getSelection) {
      const range = doc.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const sel = doc.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
    const text = kind === 'field' ? String(el.value || '') : String(el.innerText || el.textContent || '');
    return { found: true, selector, kind, length: text.length, text: text.slice(0, 4000) };
  }
  return { found: false };
}

function pageClickSend(doc, selectors) {
  for (const selector of selectors) {
    let buttons = [];
    try { buttons = Array.from(doc.querySelectorAll(selector)); } catch (_) { continue; }
    const button = buttons.find(b => !b.disabled && b.getAttribute('aria-disabled') !== 'true' && !b.hidden);
    if (button) {
      button.click();
      return { clicked: true, selector };
    }
    if (buttons.length) return { clicked: false, selector, disabled: true };
  }
  return { clicked: false };
}

function pageReadLastReply(doc, selectors) {
  for (const selector of selectors) {
    let nodes = [];
    try { nodes = Array.from(doc.querySelectorAll(selector)); } catch (_) { continue; }
    for (let i = nodes.length - 1; i >= 0; i -= 1) {
      const text = String(nodes[i].innerText || nodes[i].textContent || '').trim();
      if (text) return { found: true, selector, text };
    }
  }
  return { found: false, text: '' };
}

const pageScript = (fn, ...args) => `(${fn.toString()})(document, ${args.map(a => JSON.stringify(a)).join(', ')})`;

const findInputScript = (site) => pageScript(pageFindInput, site.input);
const clickSendScript = (site) => pageScript(pageClickSend, site.send);
const readLastReplyScript = (site) => pageScript(pageReadLastReply, site.reply);

// The site echoes the inserted text back with its own whitespace; compare loosely.
function insertionLanded(before, after, text) {
  const squash = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const probe = squash(text).slice(0, 40);
  if (!probe) return true;
  return squash(after).includes(probe) && squash(after).length > squash(before).length;
}

module.exports = {
  AI_SITES,
  getSite,
  siteForUrl,
  isOnSite,
  pageFindInput,
  pageClickSend,
  pageReadLastReply,
  findInputScript,
  clickSendScript,
  readLastReplyScript,
  insertionLanded
};
