const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { fileURLToPath } = require('url');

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

const MAX_FONT_BYTES = 5 * 1024 * 1024;

function isAllowedFontUrl(url) {
  return /^file:/i.test(url) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(url);
}

async function fetchBytes(net, url) {
  if (/^file:/i.test(url)) return fsp.readFile(fileURLToPath(url));
  const response = await net.fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/**
 * The print window loads a temp file, so app-relative font URLs would not
 * resolve there. Fonts are embedded as data URLs instead.
 */
async function inlineFontCss(net, fonts) {
  if (!Array.isArray(fonts) || !fonts.length) return '';
  const rules = await Promise.all(fonts.map(async (f) => {
    if (!f || typeof f.url !== 'string' || !isAllowedFontUrl(f.url)) return '';
    try {
      const bytes = await fetchBytes(net, f.url);
      if (bytes.length > MAX_FONT_BYTES) return '';
      const family = String(f.family || '').replace(/['"\\<>]/g, '');
      const style = f.style === 'italic' ? 'italic' : 'normal';
      const weight = Number(f.weight) || 400;
      const range = typeof f.unicodeRange === 'string' && /^[U+0-9A-Fa-f?,\s-]+$/.test(f.unicodeRange) ? `unicode-range:${f.unicodeRange};` : '';
      return `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};src:url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2');${range}}`;
    } catch (error) {
      console.warn('[export:pdf] font not embedded', f.url, error.message);
      return '';
    }
  }));
  return rules.filter(Boolean).join('\n');
}

function injectHead(html, css) {
  if (!css) return html;
  const tag = `<style data-embedded-fonts>${css}</style>`;
  return html.includes('</head>') ? html.replace('</head>', `${tag}</head>`) : tag + html;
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

function registerFileIpc({ ipcMain, dialog, BrowserWindow, shell, net, getMainWindow }) {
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
      const fontCss = net ? await inlineFontCss(net, options.fonts) : '';
      const html = injectHead(String(options.html || ''), fontCss);
      const pdf = await renderHtmlToPdf(BrowserWindow, html, { widthMm, heightMm });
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

module.exports = { registerFileIpc, renderHtmlToPdf, inlineFontCss, injectHead, sanitizeFileName, toBuffer };
