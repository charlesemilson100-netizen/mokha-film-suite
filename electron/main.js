const { app, BrowserWindow, BrowserView, Menu, ipcMain, clipboard, session } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const isDev = require('electron-is-dev');
const { buildFillScript } = require('./fill-prompt');
const { buildReadScript } = require('./read-result');

let mainWindow;
let splashWindow;
const studioTabs = new Map();
let activeTabId = null;
let studioTabCounter = 0;
let suppressStateEmit = false;
const STUDIO_MAX_TABS = 8;
let studioBrowserVisible = false;
let studioBrowserBounds = { x: 0, y: 0, width: 0, height: 0 };
const STUDIO_HOME = 'https://higgsfield.ai/';
const STUDIO_PARTITION = 'persist:mokha-studio-browser';

// Configure auto-updater
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

autoUpdater.on('update-available', (info) => {
  console.log('Update available:', info.version);
  if (mainWindow) {
    mainWindow.webContents.send('update-available', {
      version: info.version,
      releaseNotes: info.releaseNotes,
      releaseDate: info.releaseDate
    });
  }
});

autoUpdater.on('update-not-available', () => {
  console.log('App is up to date');
});

autoUpdater.on('update-downloaded', (info) => {
  console.log('Update downloaded:', info.version);
  if (mainWindow) {
    mainWindow.webContents.send('update-downloaded', {
      version: info.version
    });
  }
});

autoUpdater.on('download-progress', (progressObj) => {
  if (mainWindow) {
    mainWindow.webContents.send('download-progress', {
      percent: Math.round(progressObj.percent),
      transferred: progressObj.transferred,
      total: progressObj.total
    });
  }
});

autoUpdater.on('error', (err) => {
  console.error('Update error:', err);
  if (mainWindow) {
    mainWindow.webContents.send('update-error', err.message);
  }
});

function resolveAppIcon() {
  const ico = path.join(__dirname, '../assets/icon.ico');
  const png = path.join(__dirname, '../assets/icon.png');
  // Linux often cannot decode .ico for window icons; prefer PNG there.
  if (process.platform !== 'win32' && fs.existsSync(png)) return png;
  if (process.platform === 'win32' && fs.existsSync(ico)) return ico;
  if (fs.existsSync(png)) return png;
  if (fs.existsSync(ico)) return ico;
  return undefined;
}

function normalizeUrl(raw) {
  const input = String(raw || '').trim();
  if (!input) return STUDIO_HOME;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(input)) return input;
  return `https://${input}`;
}

function isTabAlive(tab) {
  return !!(tab && tab.view && !tab.view.webContents.isDestroyed());
}

function getActiveTab() {
  const tab = studioTabs.get(activeTabId);
  return isTabAlive(tab) ? tab : null;
}

function describeTab(tab) {
  const wc = tab.view.webContents;
  if (tab.pendingUrl) {
    return { id: tab.id, url: tab.pendingUrl, title: tab.pendingTitle || tab.pendingUrl, isLoading: false };
  }
  return {
    id: tab.id,
    url: wc.getURL() || STUDIO_HOME,
    title: wc.getTitle() || wc.getURL() || 'New tab',
    isLoading: wc.isLoading()
  };
}

function listStudioTabs() {
  return [...studioTabs.values()].filter(isTabAlive).map(describeTab);
}

function getStudioBrowserState() {
  const tabs = listStudioTabs();
  const tab = getActiveTab();
  if (!tab) {
    return {
      url: STUDIO_HOME,
      title: 'Studio Browser',
      canGoBack: false,
      canGoForward: false,
      isLoading: false,
      visible: false,
      tabs,
      activeId: null
    };
  }
  const wc = tab.view.webContents;
  const info = describeTab(tab);
  return {
    url: info.url,
    title: info.title,
    canGoBack: tab.pendingUrl ? false : wc.canGoBack(),
    canGoForward: tab.pendingUrl ? false : wc.canGoForward(),
    isLoading: info.isLoading,
    visible: studioBrowserVisible,
    tabs,
    activeId: tab.id
  };
}

function emitStudioBrowserState() {
  if (suppressStateEmit) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('browser:state', getStudioBrowserState());
  }
}

function findTabBySender(sender) {
  for (const tab of studioTabs.values()) {
    if (isTabAlive(tab) && tab.view.webContents === sender) return tab;
  }
  return null;
}

function isStudioBrowserSender(sender) {
  return !!findTabBySender(sender);
}

function wireStudioTabEvents(tab) {
  const wc = tab.view.webContents;
  const bump = () => emitStudioBrowserState();
  wc.on('did-start-loading', bump);
  wc.on('did-stop-loading', bump);
  wc.on('did-navigate', bump);
  wc.on('did-navigate-in-page', bump);
  wc.on('page-title-updated', bump);
  wc.on('did-fail-load', bump);
  wc.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:/i.test(url)) {
      if (!createStudioTab(url)) wc.loadURL(url);
    }
    return { action: 'deny' };
  });
  wc.on('context-menu', (_event, params) => showStudioContextMenu(tab, params));
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !(input.control || input.meta) || !input.shift || input.alt) return;
    const channel = {
      v: 'browser:send-shortcut',
      l: 'browser:pull-shortcut',
      p: 'browser:paste-shortcut'
    }[String(input.key || '').toLowerCase()];
    if (!channel) return;
    event.preventDefault();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send(channel);
    }
  });
}

function sendCaptureRequest(wc, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('browser:capture-request', {
      pageUrl: wc.getURL(),
      pageTitle: wc.getTitle(),
      ...payload
    });
  }
}

function showStudioContextMenu(tab, params) {
  if (!mainWindow || mainWindow.isDestroyed() || !isTabAlive(tab)) return;
  const wc = tab.view.webContents;
  const selection = String(params.selectionText || '').trim();
  const template = [];

  if (params.mediaType === 'image' && params.srcURL && /^https?:/i.test(params.srcURL)) {
    template.push({
      label: 'Save image as reference',
      click: () => sendCaptureRequest(wc, { kind: 'image', imageUrl: params.srcURL, text: String(params.titleText || '') })
    });
  }
  if (selection) {
    template.push({ label: 'Capture selection…', click: () => sendCaptureRequest(wc, { kind: 'selection', text: selection }) });
  }
  if (params.linkURL && /^https?:/i.test(params.linkURL)) {
    template.push({ label: 'Open link in new tab', click: () => { createStudioTab(params.linkURL); } });
    template.push({ label: 'Copy link address', click: () => clipboard.writeText(params.linkURL) });
  }
  if (params.isEditable) {
    if (template.length) template.push({ type: 'separator' });
    template.push({ label: 'Cut', enabled: !!selection, click: () => wc.cut() });
    template.push({ label: 'Copy', enabled: !!selection, click: () => wc.copy() });
    template.push({ label: 'Paste', click: () => wc.paste() });
    template.push({ label: 'Select all', click: () => wc.selectAll() });
  } else if (selection) {
    template.push({ label: 'Copy', click: () => wc.copy() });
  }
  if (template.length) template.push({ type: 'separator' });
  template.push({ label: 'Back', enabled: wc.canGoBack(), click: () => wc.goBack() });
  template.push({ label: 'Forward', enabled: wc.canGoForward(), click: () => wc.goForward() });
  template.push({ label: 'Reload', click: () => wc.reload() });

  Menu.buildFromTemplate(template).popup({
    window: mainWindow,
    x: Math.round(params.x + studioBrowserBounds.x),
    y: Math.round(params.y + studioBrowserBounds.y)
  });
}

function attachActiveTab() {
  if (!studioBrowserVisible || !mainWindow || mainWindow.isDestroyed()) return;
  const tab = getActiveTab();
  if (!tab) return;
  mainWindow.setBrowserView(tab.view);
  applyStudioBrowserBounds(studioBrowserBounds);
}

function loadTabUrl(tab, url) {
  tab.pendingUrl = null;
  tab.pendingTitle = null;
  return tab.view.webContents.loadURL(url).catch((error) => {
    const msg = String((error && error.message) || error || '');
    if (!msg.includes('ERR_ABORTED') && !msg.includes('(-3)')) {
      console.error('Studio tab load failed:', msg);
    }
  });
}

function createStudioTab(rawUrl, options = {}) {
  const { activate = true, lazy = false, title = '' } = options;
  if (studioTabs.size >= STUDIO_MAX_TABS) return null;
  const url = normalizeUrl(rawUrl);
  const view = new BrowserView({
    webPreferences: {
      partition: STUDIO_PARTITION,
      preload: path.join(__dirname, 'browser-preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      javascript: true,
      plugins: true
    }
  });
  studioTabCounter += 1;
  const tab = { id: `t${studioTabCounter}`, view, pendingUrl: null, pendingTitle: null };
  studioTabs.set(tab.id, tab);
  wireStudioTabEvents(tab);
  if (lazy) {
    tab.pendingUrl = url;
    tab.pendingTitle = title || '';
  } else {
    loadTabUrl(tab, url);
  }
  if (activate) {
    activateStudioTab(tab.id);
  } else {
    emitStudioBrowserState();
  }
  return tab;
}

function activateStudioTab(id) {
  const tab = studioTabs.get(id);
  if (!isTabAlive(tab)) return false;
  activeTabId = id;
  if (tab.pendingUrl) loadTabUrl(tab, tab.pendingUrl);
  attachActiveTab();
  emitStudioBrowserState();
  return true;
}

function destroyTabView(tab) {
  try {
    if (mainWindow && !mainWindow.isDestroyed() && studioBrowserVisible && tab.id === activeTabId) {
      mainWindow.setBrowserView(null);
    }
    if (isTabAlive(tab)) tab.view.webContents.destroy();
  } catch (_) {
    /* ignore */
  }
}

function closeStudioTab(id) {
  const tab = studioTabs.get(id);
  if (!tab) return false;
  const ids = [...studioTabs.keys()];
  const index = ids.indexOf(id);
  const wasActive = id === activeTabId;
  destroyTabView(tab);
  studioTabs.delete(id);
  if (wasActive) {
    const remaining = [...studioTabs.keys()];
    activeTabId = null;
    if (remaining.length > 0) {
      activateStudioTab(remaining[Math.min(index, remaining.length - 1)]);
    } else {
      createStudioTab(STUDIO_HOME);
    }
  } else {
    emitStudioBrowserState();
  }
  return true;
}

function replaceStudioTabs(entries, activeIndex) {
  const list = (Array.isArray(entries) ? entries : [])
    .filter((entry) => entry && typeof entry.url === 'string' && /^https?:/i.test(entry.url))
    .slice(0, STUDIO_MAX_TABS);
  suppressStateEmit = true;
  try {
    for (const tab of studioTabs.values()) destroyTabView(tab);
    studioTabs.clear();
    activeTabId = null;
    if (list.length === 0) {
      createStudioTab(STUDIO_HOME);
    } else {
      const created = list.map((entry) => createStudioTab(entry.url, { activate: false, lazy: true, title: String(entry.title || '') }));
      const target = created[Math.min(Math.max(0, Number(activeIndex) || 0), created.length - 1)];
      activateStudioTab(target.id);
    }
  } finally {
    suppressStateEmit = false;
  }
  emitStudioBrowserState();
}

function ensureStudioBrowserView() {
  const existing = getActiveTab();
  if (existing) return existing.view;
  const alive = [...studioTabs.values()].find(isTabAlive);
  if (alive) {
    activateStudioTab(alive.id);
    return alive.view;
  }
  return createStudioTab(STUDIO_HOME).view;
}

function applyStudioBrowserBounds(bounds) {
  if (!bounds || typeof bounds !== 'object') return;
  const x = Math.max(0, Math.round(Number(bounds.x) || 0));
  const y = Math.max(0, Math.round(Number(bounds.y) || 0));
  const width = Math.max(0, Math.round(Number(bounds.width) || 0));
  const height = Math.max(0, Math.round(Number(bounds.height) || 0));
  studioBrowserBounds = { x, y, width, height };

  const tab = getActiveTab();
  if (!studioBrowserVisible || !tab || !mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  if (width < 40 || height < 40) {
    tab.view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
    return;
  }
  tab.view.setBounds(studioBrowserBounds);
}

function showStudioBrowser(bounds) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return { success: false, error: 'Main window unavailable' };
  }
  const view = ensureStudioBrowserView();
  mainWindow.setBrowserView(view);
  studioBrowserVisible = true;
  if (bounds) applyStudioBrowserBounds(bounds);
  else applyStudioBrowserBounds(studioBrowserBounds);
  emitStudioBrowserState();
  return { success: true, state: getStudioBrowserState() };
}

function hideStudioBrowser() {
  studioBrowserVisible = false;
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.setBrowserView(null);
    } catch (_) {
      /* ignore */
    }
  }
  const tab = getActiveTab();
  if (tab) tab.view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
  emitStudioBrowserState();
  return { success: true, state: getStudioBrowserState() };
}

function destroyStudioBrowser() {
  hideStudioBrowser();
  for (const tab of studioTabs.values()) destroyTabView(tab);
  studioTabs.clear();
  activeTabId = null;
}

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 500,
    height: 300,
    frame: false,
    alwaysOnTop: true,
    transparent: false,
    resizable: false,
    center: true,
    backgroundColor: '#0a0a0a',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  const splashPath = `file://${path.join(__dirname, '../public/splash.html')}`;
  splashWindow.loadURL(splashPath);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    minWidth: 1024,
    minHeight: 768,
    show: false,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      sandbox: true
    },
    icon: resolveAppIcon()
  });

  const startUrl = isDev
    ? 'http://localhost:3000'
    : `file://${path.join(__dirname, '../build/index.html')}`;

  mainWindow.loadURL(startUrl);

  // Keep every outbound http(s) navigation/popup inside Studio Browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:/i.test(url)) {
      mainWindow.webContents.send('browser:open-url', url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url || !/^https?:/i.test(url)) return;
    const isAppDev = isDev && url.startsWith('http://localhost:3000');
    const isAppFile = url.startsWith('file://');
    if (isAppDev || isAppFile) return;
    event.preventDefault();
    mainWindow.webContents.send('browser:open-url', url);
  });

  mainWindow.once('ready-to-show', () => {
    setTimeout(() => {
      if (splashWindow && !splashWindow.isDestroyed()) {
        splashWindow.destroy();
      }
      mainWindow.show();
      if (isDev) {
        mainWindow.webContents.openDevTools();
      }
    }, 500);
  });

  mainWindow.on('resize', () => {
    if (studioBrowserVisible) applyStudioBrowserBounds(studioBrowserBounds);
  });

  mainWindow.on('closed', () => {
    destroyStudioBrowser();
    mainWindow = null;
  });
}

app.on('ready', () => {
  // Warm the persisted session so logins survive relaunches
  session.fromPartition(STUDIO_PARTITION);

  createSplash();
  setTimeout(() => {
    createWindow();
  }, 100);

  if (!isDev) {
    setTimeout(() => {
      console.log('Checking for updates...');
      autoUpdater.checkForUpdates();
    }, 5000);
  }
});

app.on('window-all-closed', () => {
  destroyStudioBrowser();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        {
          label: 'Studio Browser',
          accelerator: 'CmdOrCtrl+Shift+B',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('browser:menu-open');
            }
          }
        }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About MOKHA FILM Suite',
          click: () => {
            // Show about dialog
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

app.on('ready', createMenu);

ipcMain.handle('save-file', async () => {
  try {
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('load-file', async () => {
  try {
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-app-version', async () => app.getVersion());

ipcMain.handle('browser:show', async (_event, bounds) => showStudioBrowser(bounds));
ipcMain.handle('browser:hide', async () => hideStudioBrowser());
ipcMain.handle('browser:set-bounds', async (_event, bounds) => {
  applyStudioBrowserBounds(bounds);
  return { success: true };
});
ipcMain.handle('browser:navigate', async (_event, url) => {
  const view = ensureStudioBrowserView();
  const tab = getActiveTab();
  const target = normalizeUrl(url);
  try {
    if (tab) tab.pendingUrl = null;
    await view.webContents.loadURL(target);
  } catch (error) {
    const msg = String((error && error.message) || error || '');
    // ERR_ABORTED is common when a newer navigation supersedes an in-flight one.
    if (!msg.includes('ERR_ABORTED') && !msg.includes('(-3)')) {
      throw error;
    }
  }
  emitStudioBrowserState();
  return { success: true, state: getStudioBrowserState() };
});
ipcMain.handle('browser:back', async () => {
  const view = ensureStudioBrowserView();
  if (view.webContents.canGoBack()) view.webContents.goBack();
  emitStudioBrowserState();
  return { success: true, state: getStudioBrowserState() };
});
ipcMain.handle('browser:forward', async () => {
  const view = ensureStudioBrowserView();
  if (view.webContents.canGoForward()) view.webContents.goForward();
  emitStudioBrowserState();
  return { success: true, state: getStudioBrowserState() };
});
ipcMain.handle('browser:reload', async () => {
  const view = ensureStudioBrowserView();
  view.webContents.reload();
  emitStudioBrowserState();
  return { success: true, state: getStudioBrowserState() };
});
ipcMain.handle('browser:home', async () => {
  const view = ensureStudioBrowserView();
  const tab = getActiveTab();
  if (tab) tab.pendingUrl = null;
  await view.webContents.loadURL(STUDIO_HOME).catch(() => {});
  emitStudioBrowserState();
  return { success: true, state: getStudioBrowserState() };
});
ipcMain.handle('browser:tab-create', async (_event, url) => {
  const tab = createStudioTab(url || STUDIO_HOME);
  if (!tab) {
    return { success: false, error: `Tab limit reached (${STUDIO_MAX_TABS})`, state: getStudioBrowserState() };
  }
  return { success: true, id: tab.id, state: getStudioBrowserState() };
});
ipcMain.handle('browser:tab-activate', async (_event, id) => {
  const ok = activateStudioTab(String(id || ''));
  return { success: ok, state: getStudioBrowserState() };
});
ipcMain.handle('browser:tab-close', async (_event, id) => {
  const ok = closeStudioTab(String(id || ''));
  return { success: ok, state: getStudioBrowserState() };
});
ipcMain.handle('browser:tab-list', async () => ({ success: true, state: getStudioBrowserState() }));
ipcMain.handle('browser:tab-restore', async (_event, snapshot) => {
  const data = snapshot && typeof snapshot === 'object' ? snapshot : {};
  replaceStudioTabs(data.tabs, data.activeIndex);
  return { success: true, state: getStudioBrowserState() };
});
ipcMain.handle('browser:paste-prompt', async (_event, request) => {
  const options = request && typeof request === 'object' ? request : { text: request };
  const value = String(options.text || '');
  if (!value) return { success: false, error: 'empty', copied: false };
  clipboard.writeText(value);
  const view = ensureStudioBrowserView();
  try {
    view.webContents.focus();
    const result = await view.webContents.executeJavaScript(
      buildFillScript({ text: value, mode: options.mode, submit: options.submit === true }),
      true
    );
    if (result && result.ok) {
      return { success: true, method: result.method, submitted: !!result.submitted, copied: true };
    }
    return { success: false, error: (result && result.reason) || 'no-input', copied: true };
  } catch (error) {
    return { success: false, error: (error && error.message) || 'fill-failed', copied: true };
  }
});
ipcMain.on('browser:copied', (event, payload) => {
  if (!isStudioBrowserSender(event.sender)) return;
  if (!payload || typeof payload.text !== 'string' || !payload.text.trim()) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('browser:copied', {
      text: payload.text.slice(0, 20000),
      url: String(payload.url || ''),
      title: String(payload.title || '')
    });
  }
});
ipcMain.handle('browser:get-state', async () => getStudioBrowserState());
ipcMain.handle('browser:get-selection', async () => {
  const view = ensureStudioBrowserView();
  try {
    const text = await view.webContents.executeJavaScript(
      'String(window.getSelection && window.getSelection() ? window.getSelection().toString() : "")'
    );
    return { success: true, text: String(text || '') };
  } catch (error) {
    return { success: false, text: '', error: (error && error.message) || String(error) };
  }
});

ipcMain.handle('browser:read-result', async () => {
  const view = ensureStudioBrowserView();
  try {
    const result = await view.webContents.executeJavaScript(buildReadScript(), true);
    return {
      success: !!(result && result.ok && result.text),
      text: String((result && result.text) || ''),
      source: (result && result.source) || 'none',
      generating: !!(result && result.generating)
    };
  } catch (error) {
    return { success: false, text: '', source: 'none', generating: false, error: (error && error.message) || String(error) };
  }
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

ipcMain.on('download-update', () => {
  autoUpdater.downloadUpdate();
});

ipcMain.on('install-update', () => {
  autoUpdater.quitAndInstall();
});

ipcMain.on('check-for-updates', () => {
  autoUpdater.checkForUpdates();
});
