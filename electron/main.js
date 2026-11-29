const { app, BrowserWindow, BrowserView, Menu, ipcMain, clipboard, session } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const isDev = require('electron-is-dev');

let mainWindow;
let splashWindow;
let studioBrowserView = null;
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

function getStudioBrowserState() {
  if (!studioBrowserView || studioBrowserView.webContents.isDestroyed()) {
    return {
      url: STUDIO_HOME,
      title: 'Studio Browser',
      canGoBack: false,
      canGoForward: false,
      isLoading: false,
      visible: false
    };
  }
  const wc = studioBrowserView.webContents;
  return {
    url: wc.getURL() || STUDIO_HOME,
    title: wc.getTitle() || 'Studio Browser',
    canGoBack: wc.canGoBack(),
    canGoForward: wc.canGoForward(),
    isLoading: wc.isLoading(),
    visible: studioBrowserVisible
  };
}

function emitStudioBrowserState() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('browser:state', getStudioBrowserState());
  }
}

function wireStudioBrowserEvents(view) {
  const wc = view.webContents;
  const bump = () => emitStudioBrowserState();
  wc.on('did-start-loading', bump);
  wc.on('did-stop-loading', bump);
  wc.on('did-navigate', bump);
  wc.on('did-navigate-in-page', bump);
  wc.on('page-title-updated', bump);
  wc.on('did-fail-load', bump);
  wc.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:/i.test(url)) {
      wc.loadURL(url);
    }
    return { action: 'deny' };
  });
  wc.on('before-input-event', (event, input) => {
    const isSendShortcut = input.type === 'keyDown'
      && (input.control || input.meta)
      && input.shift
      && !input.alt
      && String(input.key || '').toLowerCase() === 'v';
    if (!isSendShortcut) return;
    event.preventDefault();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('browser:send-shortcut');
    }
  });
}

function isStudioBrowserSender(sender) {
  return !!(studioBrowserView && !studioBrowserView.webContents.isDestroyed() && studioBrowserView.webContents === sender);
}

function ensureStudioBrowserView() {
  if (studioBrowserView && !studioBrowserView.webContents.isDestroyed()) {
    return studioBrowserView;
  }

  studioBrowserView = new BrowserView({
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

  wireStudioBrowserEvents(studioBrowserView);
  studioBrowserView.webContents.loadURL(STUDIO_HOME);
  return studioBrowserView;
}

function applyStudioBrowserBounds(bounds) {
  if (!bounds || typeof bounds !== 'object') return;
  const x = Math.max(0, Math.round(Number(bounds.x) || 0));
  const y = Math.max(0, Math.round(Number(bounds.y) || 0));
  const width = Math.max(0, Math.round(Number(bounds.width) || 0));
  const height = Math.max(0, Math.round(Number(bounds.height) || 0));
  studioBrowserBounds = { x, y, width, height };

  if (!studioBrowserVisible || !studioBrowserView || !mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  if (width < 40 || height < 40) {
    studioBrowserView.setBounds({ x: 0, y: 0, width: 0, height: 0 });
    return;
  }
  studioBrowserView.setBounds(studioBrowserBounds);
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
  if (studioBrowserView && !studioBrowserView.webContents.isDestroyed()) {
    studioBrowserView.setBounds({ x: 0, y: 0, width: 0, height: 0 });
  }
  emitStudioBrowserState();
  return { success: true, state: getStudioBrowserState() };
}

function destroyStudioBrowser() {
  hideStudioBrowser();
  if (studioBrowserView) {
    try {
      if (!studioBrowserView.webContents.isDestroyed()) {
        studioBrowserView.webContents.destroy();
      }
    } catch (_) {
      /* ignore */
    }
  }
  studioBrowserView = null;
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
  const target = normalizeUrl(url);
  try {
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
  await view.webContents.loadURL(STUDIO_HOME);
  emitStudioBrowserState();
  return { success: true, state: getStudioBrowserState() };
});
ipcMain.handle('browser:paste-prompt', async (_event, text) => {
  const view = ensureStudioBrowserView();
  const value = String(text || '');
  if (value) clipboard.writeText(value);
  try {
    view.webContents.focus();
    view.webContents.paste();
  } catch (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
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
