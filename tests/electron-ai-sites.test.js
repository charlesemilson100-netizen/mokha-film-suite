// Run with: node --test tests/electron-ai-sites.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const {
  AI_SITES,
  getSite,
  siteForUrl,
  isOnSite,
  pageFindInput,
  pageClickSend,
  pageReadLastReply,
  findInputScript,
  readLastReplyScript,
  insertionLanded
} = require('../electron/aiSites');
const { createBrowserBridge } = require('../electron/browserBridge');

const fixture = (name) => new JSDOM(
  fs.readFileSync(path.join(__dirname, 'fixtures', 'ai-sites', `${name}.html`), 'utf8'),
  { runScripts: 'outside-only' }
);

test('every site lists fallbacks for input, send and reply', () => {
  for (const site of Object.values(AI_SITES)) {
    assert.ok(site.input.length >= 3, `${site.id} input fallbacks`);
    assert.ok(site.send.length >= 3, `${site.id} send fallbacks`);
    assert.ok(site.reply.length >= 2, `${site.id} reply fallbacks`);
  }
});

test('ChatGPT: finds the ProseMirror composer and focuses it', () => {
  const { window } = fixture('chatgpt');
  const doc = window.document;
  const r = pageFindInput(doc, AI_SITES.chatgpt.input);
  assert.strictEqual(r.found, true);
  assert.strictEqual(r.kind, 'editable');
  assert.strictEqual(doc.activeElement.id, 'prompt-textarea');
});

test('ChatGPT: send button is reported disabled until text exists, then clicked', () => {
  const { window } = fixture('chatgpt');
  const doc = window.document;
  let r = pageClickSend(doc, AI_SITES.chatgpt.send);
  assert.deepStrictEqual(r, { clicked: false, selector: '[data-testid="send-button"]', disabled: true });
  const button = doc.querySelector('[data-testid="send-button"]');
  let clicks = 0;
  button.addEventListener('click', () => { clicks += 1; });
  button.disabled = false;
  r = pageClickSend(doc, AI_SITES.chatgpt.send);
  assert.strictEqual(r.clicked, true);
  assert.strictEqual(clicks, 1);
});

test('ChatGPT: falls back when the primary selector disappears', () => {
  const { window } = fixture('chatgpt');
  const doc = window.document;
  const input = doc.getElementById('prompt-textarea');
  input.removeAttribute('id');
  const button = doc.querySelector('[data-testid="send-button"]');
  button.removeAttribute('data-testid');
  button.removeAttribute('id');
  button.disabled = false;
  assert.strictEqual(pageFindInput(doc, AI_SITES.chatgpt.input).selector, 'div.ProseMirror[contenteditable="true"]');
  assert.strictEqual(pageClickSend(doc, AI_SITES.chatgpt.send).selector, 'button[aria-label="Send prompt"]');
});

test('ChatGPT: reads the last assistant reply', () => {
  const { window } = fixture('chatgpt');
  const doc = window.document;
  const extra = doc.createElement('article');
  extra.innerHTML = '<div data-message-author-role="assistant"><div class="markdown">Newest reply</div></div>';
  doc.getElementById('thread').appendChild(extra);
  assert.deepStrictEqual(pageReadLastReply(doc, AI_SITES.chatgpt.reply), {
    found: true,
    selector: '[data-message-author-role="assistant"] .markdown',
    text: 'Newest reply'
  });
});

test('Gemini: finds the Quill editor, send button and last model response', () => {
  const { window } = fixture('gemini');
  const doc = window.document;
  const input = pageFindInput(doc, AI_SITES.gemini.input);
  assert.strictEqual(input.found, true);
  assert.strictEqual(input.selector, 'rich-textarea .ql-editor[contenteditable="true"]');
  assert.strictEqual(pageClickSend(doc, AI_SITES.gemini.send).clicked, true);
  assert.strictEqual(pageReadLastReply(doc, AI_SITES.gemini.reply).text, 'Second answer, the latest one.');
});

test('a plain textarea is found and the caret goes to the end', () => {
  const { window } = new JSDOM('<form><textarea>draft</textarea></form>');
  const r = pageFindInput(window.document, AI_SITES.chatgpt.input);
  assert.strictEqual(r.kind, 'field');
  assert.strictEqual(r.text, 'draft');
  assert.strictEqual(window.document.activeElement.selectionStart, 5);
});

test('serialized page scripts run inside the page', () => {
  const { window } = fixture('gemini');
  assert.strictEqual(window.eval(findInputScript(AI_SITES.gemini)).found, true);
  assert.strictEqual(window.eval(readLastReplyScript(AI_SITES.gemini)).text, 'Second answer, the latest one.');
});

test('missing input reports not found instead of throwing', () => {
  const { window } = new JSDOM('<p>Log in to continue</p>');
  assert.deepStrictEqual(pageFindInput(window.document, AI_SITES.chatgpt.input), { found: false });
  assert.deepStrictEqual(pageReadLastReply(window.document, AI_SITES.chatgpt.reply), { found: false, text: '' });
});

test('URL matching and local overrides', () => {
  assert.strictEqual(siteForUrl('https://chatgpt.com/c/123').id, 'chatgpt');
  assert.strictEqual(siteForUrl('https://chat.openai.com/').id, 'chatgpt');
  assert.strictEqual(siteForUrl('https://gemini.google.com/app/abc').id, 'gemini');
  assert.strictEqual(siteForUrl('https://example.com/'), null);
  assert.strictEqual(getSite('nope'), null);

  const env = { MOKHA_AI_SITE_URL_CHATGPT: 'http://127.0.0.1:8123/chatgpt.html' };
  const site = getSite('chatgpt', env);
  assert.strictEqual(site.url, 'http://127.0.0.1:8123/chatgpt.html');
  assert.ok(isOnSite('http://127.0.0.1:8123/chatgpt.html', site));
  assert.ok(!isOnSite('http://127.0.0.1:8123/gemini.html', site));
  assert.ok(isOnSite('https://chatgpt.com/c/1', site));
  assert.strictEqual(siteForUrl('http://127.0.0.1:8123/chatgpt.html', env).id, 'chatgpt');
});

test('insertionLanded compares loosely and requires growth', () => {
  assert.ok(insertionLanded('', 'Hello   world\nagain', 'Hello world again'));
  assert.ok(!insertionLanded('Hello world', 'Hello world', 'Hello world'));
  assert.ok(!insertionLanded('', '', 'text'));
});

// A fake webContents backed by a jsdom page, so the full send flow runs without Electron.
function fakeView(name, url) {
  const dom = fixture(name);
  const { window } = dom;
  let currentUrl = url;
  const wc = {
    isDestroyed: () => false,
    getURL: () => currentUrl,
    loadURL: async (next) => { currentUrl = next; },
    executeJavaScript: async (script) => window.eval(script),
    focus: () => {},
    insertText: async (text) => {
      const el = window.document.activeElement;
      if (el && el.isContentEditable !== false && el.getAttribute('contenteditable') === 'true') {
        el.textContent += text;
        el.dispatchEvent(new window.Event('input', { bubbles: true }));
      }
    },
    paste: () => {},
    sendInputEvent: () => {},
    canGoBack: () => true,
    canGoForward: () => false
  };
  return { window, view: { webContents: wc } };
}

const makeBridge = (view, clipboardState = { text: '' }) => createBrowserBridge({
  clipboard: { writeText: (t) => { clipboardState.text = t; }, readText: () => clipboardState.text },
  Menu: { buildFromTemplate: (items) => ({ items, popup: () => {} }) },
  ensureView: () => view,
  isVisible: () => true,
  showBrowser: () => {},
  getMainWindow: () => ({ webContents: { send: () => {} } }),
  emitState: () => {},
  timing: { waitForInput: 300, waitForSend: 300 }
});

test('sendToAI inserts the text and clicks send', async () => {
  const { window, view } = fakeView('chatgpt', 'https://chatgpt.com/');
  const button = window.document.querySelector('[data-testid="send-button"]');
  let sentText = null;
  button.addEventListener('click', () => { sentText = window.document.getElementById('prompt-textarea').textContent; });
  window.document.getElementById('prompt-textarea').addEventListener('input', () => { button.disabled = false; });
  const result = await makeBridge(view).sendToAI({ site: 'chatgpt', text: 'Write a teaser line', autoSend: true });
  assert.deepStrictEqual(result, { success: true, sent: true, method: 'insertText', via: 'button', site: 'chatgpt' });
  assert.strictEqual(sentText, 'Write a teaser line');
});

test('sendToAI with autoSend off only pastes', async () => {
  const { window, view } = fakeView('gemini', 'https://gemini.google.com/app');
  const result = await makeBridge(view).sendToAI({ site: 'gemini', text: 'Only paste', autoSend: false });
  assert.strictEqual(result.sent, false);
  assert.match(window.document.querySelector('.ql-editor').textContent, /Only paste/);
});

test('sendToAI falls back to the clipboard when the chat box is missing', async () => {
  const dom = new JSDOM('<p>Sign in</p>', { runScripts: 'outside-only' });
  const view = { webContents: { isDestroyed: () => false, getURL: () => 'https://chatgpt.com/', loadURL: async () => {}, executeJavaScript: async (s) => dom.window.eval(s) } };
  const clip = { text: '' };
  const result = await makeBridge(view, clip).sendToAI({ site: 'chatgpt', text: 'Keep me' });
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.fallback, 'clipboard');
  assert.strictEqual(clip.text, 'Keep me');
});

test('context menu offers send-back actions for selections and AI pages', () => {
  const { view } = fakeView('chatgpt', 'https://chatgpt.com/');
  const bridge = makeBridge(view);
  const labels = bridge.buildContextMenu(view.webContents, { selectionText: 'A line', editFlags: {}, x: 1, y: 1 })
    .map(i => i.label || i.role || i.type);
  for (const label of ['copy', 'Send selection to Editor', 'Send selection to Export Studio (note)', 'Send selection to AI', 'Insert last ChatGPT reply into Editor', 'Back', 'Reload', 'Inspect']) {
    assert.ok(labels.includes(label), `missing ${label}`);
  }
  const editable = bridge.buildContextMenu(view.webContents, { selectionText: '', isEditable: true, editFlags: { canPaste: true } });
  assert.deepStrictEqual(editable.slice(0, 4).map(i => i.role), ['cut', 'copy', 'paste', 'selectAll']);
});
