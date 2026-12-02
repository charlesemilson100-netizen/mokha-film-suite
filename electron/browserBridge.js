// Browser Bridge: drive AI chat sites inside the Studio Browser (insert text,
// press send, read the last reply) and route right-clicks on the page back to
// the app via `browser:to-app`.

const {
  getSite,
  siteForUrl,
  isOnSite,
  findInputScript,
  clickSendScript,
  readLastReplyScript,
  insertionLanded
} = require('./aiSites');

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function poll(fn, { timeout, interval }) {
  const deadline = Date.now() + timeout;
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() >= deadline) return null;
    await sleep(interval);
  }
}

// executeJavaScript rejects while a navigation swaps the document; treat that as "not yet".
async function run(wc, script) {
  if (!wc || wc.isDestroyed()) return null;
  try {
    return await wc.executeJavaScript(script, true);
  } catch (_) {
    return null;
  }
}

async function load(wc, url) {
  try {
    await wc.loadURL(url);
  } catch (error) {
    const msg = String((error && error.message) || error || '');
    if (!msg.includes('ERR_ABORTED') && !msg.includes('(-3)')) throw error;
  }
}

function createBrowserBridge({ clipboard, Menu, ensureView, isVisible, showBrowser, getMainWindow, emitState, timing = {} }) {
  const waitForInput = timing.waitForInput || 20000;
  const waitForSend = timing.waitForSend || 6000;

  const toApp = (action, text) => {
    const win = getMainWindow();
    if (win) win.webContents.send('browser:to-app', { action, text });
  };

  async function sendToAI({ site: siteId, text, autoSend = true } = {}) {
    const site = getSite(siteId);
    if (!site) return { success: false, error: `Unknown AI site "${siteId}"` };
    const value = String(text || '');
    if (!value.trim()) return { success: false, error: 'Nothing to send' };
    if (!getMainWindow()) return { success: false, error: 'Main window unavailable' };

    if (!isVisible()) showBrowser();
    const wc = ensureView().webContents;
    try {
      if (!isOnSite(wc.getURL(), site)) await load(wc, site.url);
    } catch (error) {
      clipboard.writeText(value);
      return { success: false, fallback: 'clipboard', error: (error && error.message) || String(error) };
    }
    emitState();

    const probe = await poll(async () => {
      const r = await run(wc, findInputScript(site));
      return r && r.found ? r : null;
    }, { timeout: waitForInput, interval: 400 });
    if (!probe) {
      clipboard.writeText(value);
      return { success: false, fallback: 'clipboard', error: `${site.label} chat box not found (sign in first?)` };
    }

    wc.focus();
    await run(wc, findInputScript(site));
    let method = 'insertText';
    await wc.insertText(value);
    await sleep(200);
    let after = await run(wc, findInputScript(site));
    if (!after || !insertionLanded(probe.text, after.text, value)) {
      // Some editors ignore synthetic text input; a real paste goes through their clipboard handlers.
      method = 'paste';
      const previous = clipboard.readText();
      clipboard.writeText(value);
      await run(wc, findInputScript(site));
      wc.paste();
      await sleep(350);
      after = await run(wc, findInputScript(site));
      if (!after || !insertionLanded(probe.text, after.text, value)) {
        return { success: false, fallback: 'clipboard', error: `Could not type into ${site.label}` };
      }
      setTimeout(() => clipboard.writeText(previous), 500);
    }

    if (!autoSend) return { success: true, sent: false, method, site: site.id };

    const clicked = await poll(async () => {
      const r = await run(wc, clickSendScript(site));
      return r && r.clicked ? r : null;
    }, { timeout: waitForSend, interval: 300 });
    if (clicked) return { success: true, sent: true, method, via: 'button', site: site.id };

    wc.focus();
    wc.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    wc.sendInputEvent({ type: 'char', keyCode: '\r' });
    wc.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
    await sleep(600);
    const check = await run(wc, findInputScript(site));
    const sent = !!check && !insertionLanded('', check.text, value);
    return { success: true, sent, method, via: 'enter', site: site.id };
  }

  async function readLastReply({ site: siteId } = {}) {
    const wc = ensureView().webContents;
    const site = siteId ? getSite(siteId) : siteForUrl(wc.getURL());
    if (!site) return { success: false, text: '', error: 'Open ChatGPT or Gemini in the Studio Browser first' };
    if (!isOnSite(wc.getURL(), site)) return { success: false, text: '', error: `${site.label} is not open in the Studio Browser` };
    const r = await run(wc, readLastReplyScript(site));
    if (!r || !r.found) return { success: false, text: '', error: `No ${site.label} reply on the page yet` };
    return { success: true, text: r.text, site: site.id };
  }

  function buildContextMenu(wc, params) {
    const items = [];
    const sep = () => { if (items.length && items[items.length - 1].type !== 'separator') items.push({ type: 'separator' }); };
    const selection = String(params.selectionText || '').trim();
    const flags = params.editFlags || {};

    if (params.isEditable) {
      items.push(
        { role: 'cut', enabled: !!flags.canCut },
        { role: 'copy', enabled: !!flags.canCopy },
        { role: 'paste', enabled: !!flags.canPaste },
        { role: 'selectAll' }
      );
    } else if (selection) {
      items.push({ role: 'copy' });
    }

    if (selection) {
      sep();
      items.push(
        { label: 'Send selection to Editor', click: () => toApp('insert-editor', selection) },
        { label: 'Send selection to Export Studio (note)', click: () => toApp('export-note', selection) },
        {
          label: 'Send selection to AI',
          submenu: ['chatgpt', 'gemini'].map(id => ({
            label: getSite(id).label,
            click: async () => {
              const result = await sendToAI({ site: id, text: selection, autoSend: true });
              if (!result.success) toApp('toast', result.error || 'Could not send');
            }
          }))
        }
      );
    }

    const site = siteForUrl(wc.getURL());
    if (site) {
      sep();
      const withReply = (action) => async () => {
        const r = await readLastReply({ site: site.id });
        if (r.success) toApp(action, r.text);
        else toApp('toast', r.error);
      };
      items.push(
        { label: `Insert last ${site.label} reply into Editor`, click: withReply('insert-editor') },
        { label: `Add last ${site.label} reply to Export Studio`, click: withReply('export-note') }
      );
    }

    if (params.linkURL) {
      sep();
      items.push(
        { label: 'Open link', click: () => load(wc, params.linkURL).then(emitState).catch(() => {}) },
        { label: 'Copy link address', click: () => clipboard.writeText(params.linkURL) }
      );
    }
    if (params.mediaType === 'image' && params.srcURL) {
      sep();
      items.push(
        { label: 'Copy image', click: () => wc.copyImageAt(params.x, params.y) },
        { label: 'Copy image address', click: () => clipboard.writeText(params.srcURL) }
      );
    }

    sep();
    items.push(
      { label: 'Back', enabled: wc.canGoBack(), click: () => wc.goBack() },
      { label: 'Forward', enabled: wc.canGoForward(), click: () => wc.goForward() },
      { label: 'Reload', click: () => wc.reload() },
      { type: 'separator' },
      { label: 'Inspect', click: () => wc.inspectElement(params.x, params.y) }
    );
    return items;
  }

  function attachContextMenu(view) {
    const wc = view.webContents;
    wc.on('context-menu', (_event, params) => {
      const win = getMainWindow();
      if (!win) return;
      Menu.buildFromTemplate(buildContextMenu(wc, params)).popup({ window: win });
    });
  }

  return { sendToAI, readLastReply, buildContextMenu, attachContextMenu };
}

function registerBrowserBridgeIpc(ipcMain, bridge) {
  ipcMain.handle('browser:send-to-ai', async (_event, payload) => {
    try {
      return await bridge.sendToAI(payload || {});
    } catch (error) {
      return { success: false, error: (error && error.message) || String(error) };
    }
  });
  ipcMain.handle('browser:read-last-reply', async (_event, payload) => {
    try {
      return await bridge.readLastReply(payload || {});
    } catch (error) {
      return { success: false, text: '', error: (error && error.message) || String(error) };
    }
  });
}

module.exports = { createBrowserBridge, registerBrowserBridgeIpc };
