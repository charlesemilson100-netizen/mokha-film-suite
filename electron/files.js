const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const fsp = fs.promises;
const MM_PER_INCH = 25.4;

function sanitizeFileName(name, fallback) {
  const clean = String(name || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '').trim();
  return clean || fallback;
}

function toBuffer(data, encoding) {
  if (data === undefined || data === null) return Buffer.alloc(0);
  if (typeof data === 'string') return Buffer.from(data, encoding === 'base64' ? 'base64' : 'utf8');
  return Buffer.from(data);
}

/**
 * Picks the destination for an export. MOKHA_EXPORT_DIR skips the dialog so
 * automated end-to-end runs can export without a human clicking "Save".
 */
async function chooseSavePath({ dialog, parent, defaultName, filters }) {
  const autoDir = process.env.MOKHA_EXPORT_DIR;
  if (autoDir) {
    await fsp.mkdir(autoDir, { recursive: true });
    return path.join(autoDir, defaultName);
  }
  const result = await dialog.showSaveDialog(parent, {
    defaultPath: defaultName,
    filters: filters && filters.length ? filters : undefined
  });
  if (result.canceled || !result.filePath) return null;
  return result.filePath;
}

async function renderHtmlToPdf(BrowserWindow, html, { widthMm, heightMm }) {
  const tmpFile = path.join(os.tmpdir(), `mokha-export-${crypto.randomBytes(6).toString('hex')}.html`);
  await fsp.writeFile(tmpFile, html, 'utf8');
  const win = new BrowserWindow({
    show: false,
    width: 1200,
    height: 1600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  try {
    await win.loadFile(tmpFile);
    await win.webContents.executeJavaScript(
      'Promise.all([document.fonts ? document.fonts.ready : Promise.resolve(), ' +
        'Promise.all(Array.from(document.images).map(img => img.complete ? null : new Promise(r => { img.onload = img.onerror = r; })))]).then(() => true)'
    );
    return await win.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      pageSize: { width: widthMm / MM_PER_INCH, height: heightMm / MM_PER_INCH }
    });
  } finally {
    if (!win.isDestroyed()) win.destroy();
    fsp.unlink(tmpFile).catch(() => {});
  }
}

function registerFileIpc({ ipcMain, dialog, BrowserWindow, shell, getMainWindow }) {
  ipcMain.handle('save-file', async (_event, options = {}) => {
    try {
      const defaultName = sanitizeFileName(options.defaultName, 'export.txt');
      const filePath = await chooseSavePath({ dialog, parent: getMainWindow(), defaultName, filters: options.filters });
      if (!filePath) return { success: false, canceled: true };
      await fsp.writeFile(filePath, toBuffer(options.data, options.encoding));
      return { success: true, filePath };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('load-file', async (_event, options = {}) => {
    try {
      const result = await dialog.showOpenDialog(getMainWindow(), {
        properties: ['openFile'],
        filters: options.filters && options.filters.length ? options.filters : undefined
      });
      if (result.canceled || !result.filePaths.length) return { success: false, canceled: true };
      const filePath = result.filePaths[0];
      const buffer = await fsp.readFile(filePath);
      return {
        success: true,
        filePath,
        name: path.basename(filePath),
        data: options.as === 'binary' ? new Uint8Array(buffer) : buffer.toString('utf8')
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('export:pdf', async (_event, options = {}) => {
    try {
      const widthMm = Number(options.widthMm) || 210;
      const heightMm = Number(options.heightMm) || 297;
      const pdf = await renderHtmlToPdf(BrowserWindow, String(options.html || ''), { widthMm, heightMm });
      const defaultName = sanitizeFileName(options.fileName, 'document.pdf');
      const filePath = await chooseSavePath({
        dialog,
        parent: getMainWindow(),
        defaultName,
        filters: [{ name: 'PDF Document', extensions: ['pdf'] }]
      });
      if (!filePath) return { success: false, canceled: true };
      await fsp.writeFile(filePath, pdf);
      return { success: true, filePath, bytes: pdf.length };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('file:reveal', async (_event, filePath) => {
    if (typeof filePath === 'string' && filePath) shell.showItemInFolder(filePath);
    return { success: true };
  });
}

module.exports = { registerFileIpc, renderHtmlToPdf, sanitizeFileName, toBuffer };
