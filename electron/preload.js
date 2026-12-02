const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  saveFile: (options) => ipcRenderer.invoke('save-file', options),
  loadFile: (options) => ipcRenderer.invoke('load-file', options),
  revealFile: (filePath) => ipcRenderer.invoke('file:reveal', filePath),
  exportPdf: (options) => ipcRenderer.invoke('export:pdf', options),

  backups: {
    isAvailable: true,
    list: () => ipcRenderer.invoke('backup:list'),
    create: (label) => ipcRenderer.invoke('backup:create', label),
    restore: (id) => ipcRenderer.invoke('backup:restore', id),
    remove: (id) => ipcRenderer.invoke('backup:remove', id),
    reveal: () => ipcRenderer.invoke('backup:reveal')
  },

  store: {
    isAvailable: true,
    list: (collection) => ipcRenderer.invoke('store:list', collection),
    read: (collection, id) => ipcRenderer.invoke('store:read', collection, id),
    write: (collection, id, data) => ipcRenderer.invoke('store:write', collection, id, data),
    remove: (collection, id) => ipcRenderer.invoke('store:delete', collection, id),
    setOrder: (collection, ids) => ipcRenderer.invoke('store:set-order', collection, ids),
    info: () => ipcRenderer.invoke('store:info'),
    flushSync: (writes) => ipcRenderer.sendSync('store:flush-sync', writes)
  },

  assets: {
    put: (bytes, mime) => ipcRenderer.invoke('asset:put', bytes, mime),
    read: (assetId) => ipcRenderer.invoke('asset:read', assetId),
    remove: (assetId) => ipcRenderer.invoke('asset:remove', assetId),
    url: (assetId) => `mokha-asset://asset/${encodeURIComponent(assetId)}`
  },

  cinema: {
    isAvailable: true,
    saveClip: (input) => ipcRenderer.invoke('cinema:save-clip', input),
    request: (spec) => ipcRenderer.invoke('cinema:request', spec)
  },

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
    pastePrompt: (text) => ipcRenderer.invoke('browser:paste-prompt', text),
    getState: () => ipcRenderer.invoke('browser:get-state'),
    getSelection: () => ipcRenderer.invoke('browser:get-selection'),
    sendToAI: (payload) => ipcRenderer.invoke('browser:send-to-ai', payload),
    readLastReply: (payload) => ipcRenderer.invoke('browser:read-last-reply', payload),
    onToApp: (callback) => {
      const listener = (_event, message) => callback(message || {});
      ipcRenderer.on('browser:to-app', listener);
      return () => ipcRenderer.removeListener('browser:to-app', listener);
    },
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
    }
  }
});
