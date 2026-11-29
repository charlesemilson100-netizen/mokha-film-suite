const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  saveFile: (data) => ipcRenderer.invoke('save-file', data),
  loadFile: (filePath) => ipcRenderer.invoke('load-file', filePath),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getPlatform: () => process.platform,
  getArch: () => process.arch,
  onFileOpen: (callback) => ipcRenderer.on('file-open', (_event, ...args) => callback(...args)),
  onAppUpdate: (callback) => ipcRenderer.on('app-update', (_event, ...args) => callback(...args)),

  browser: {
    isAvailable: true,
    show: (bounds) => ipcRenderer.invoke('browser:show', bounds),
    hide: () => ipcRenderer.invoke('browser:hide'),
    setBounds: (bounds) => ipcRenderer.invoke('browser:set-bounds', bounds),
    navigate: (url) => ipcRenderer.invoke('browser:navigate', url),
    back: () => ipcRenderer.invoke('browser:back'),
    forward: () => ipcRenderer.invoke('browser:forward'),
    reload: () => ipcRenderer.invoke('browser:reload'),
    home: () => ipcRenderer.invoke('browser:home'),
    newTab: (url) => ipcRenderer.invoke('browser:tab-create', url),
    activateTab: (id) => ipcRenderer.invoke('browser:tab-activate', id),
    closeTab: (id) => ipcRenderer.invoke('browser:tab-close', id),
    listTabs: () => ipcRenderer.invoke('browser:tab-list'),
    restoreTabs: (snapshot) => ipcRenderer.invoke('browser:tab-restore', snapshot),
    pastePrompt: (text) => ipcRenderer.invoke('browser:paste-prompt', text),
    getState: () => ipcRenderer.invoke('browser:get-state'),
    getSelection: () => ipcRenderer.invoke('browser:get-selection'),
    readResult: () => ipcRenderer.invoke('browser:read-result'),
    onState: (callback) => {
      const listener = (_event, state) => callback(state);
      ipcRenderer.on('browser:state', listener);
      return () => ipcRenderer.removeListener('browser:state', listener);
    },
    onMenuOpen: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('browser:menu-open', listener);
      return () => ipcRenderer.removeListener('browser:menu-open', listener);
    },
    onOpenUrl: (callback) => {
      const listener = (_event, url) => callback(url);
      ipcRenderer.on('browser:open-url', listener);
      return () => ipcRenderer.removeListener('browser:open-url', listener);
    },
    onCopy: (callback) => {
      const listener = (_event, payload) => callback(payload);
      ipcRenderer.on('browser:copied', listener);
      return () => ipcRenderer.removeListener('browser:copied', listener);
    },
    onCaptureRequest: (callback) => {
      const listener = (_event, payload) => callback(payload);
      ipcRenderer.on('browser:capture-request', listener);
      return () => ipcRenderer.removeListener('browser:capture-request', listener);
    },
    onSendShortcut: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('browser:send-shortcut', listener);
      return () => ipcRenderer.removeListener('browser:send-shortcut', listener);
    },
    onPullShortcut: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('browser:pull-shortcut', listener);
      return () => ipcRenderer.removeListener('browser:pull-shortcut', listener);
    },
    onPasteShortcut: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('browser:paste-shortcut', listener);
      return () => ipcRenderer.removeListener('browser:paste-shortcut', listener);
    }
  }
});
