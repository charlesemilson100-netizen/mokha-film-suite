// Save / open files through native Electron dialogs, falling back to browser
// downloads and <input type="file"> in the web build.

const electronApi = () => (typeof window !== 'undefined' ? window.electronAPI : null);

export const FILE_FILTERS = {
    pdf: [{ name: 'PDF Document', extensions: ['pdf'] }],
    docx: [{ name: 'Word Document', extensions: ['docx'] }],
    txt: [{ name: 'Text File', extensions: ['txt'] }],
    fountain: [{ name: 'Fountain Screenplay', extensions: ['fountain'] }],
    md: [{ name: 'Markdown', extensions: ['md'] }],
    json: [{ name: 'JSON', extensions: ['json'] }],
    csv: [{ name: 'CSV', extensions: ['csv'] }]
};

export function safeFileName(name, fallback = 'export') {
    const clean = Array.from(String(name || ''))
        .filter(c => c.charCodeAt(0) >= 32 && !'\\/:*?"<>|'.includes(c))
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
    return clean || fallback;
}

function browserDownload(data, fileName, mime) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * @param {{ data: string|Uint8Array|ArrayBuffer|Blob, fileName: string, mime?: string, filters?: object[] }} options
 */
export async function saveFile({ data, fileName, mime, filters }) {
    const api = electronApi();
    if (api && api.saveFile) {
        let payload = data;
        if (data instanceof Blob) payload = new Uint8Array(await data.arrayBuffer());
        else if (data instanceof ArrayBuffer) payload = new Uint8Array(data);
        const result = await api.saveFile({ defaultName: fileName, filters, data: payload });
        if (result && result.success) return result;
        if (result && result.canceled) return { success: false, canceled: true };
        throw new Error((result && result.error) || 'Save failed');
    }
    browserDownload(data, fileName, mime);
    return { success: true, filePath: fileName };
}

/**
 * @param fonts      [{ family, weight, style, url, unicodeRange }] embedded by the main process
 * @param fontCss    @font-face CSS used by the browser print fallback instead
 */
export async function exportPdfHtml({ html, fileName, widthMm, heightMm, fonts, fontCss }) {
    const api = electronApi();
    if (api && api.exportPdf) {
        const result = await api.exportPdf({ html, fileName, widthMm, heightMm, fonts });
        if (result && result.success) return result;
        if (result && result.canceled) return { success: false, canceled: true };
        throw new Error((result && result.error) || 'PDF export failed');
    }
    const withFonts = fontCss ? html.replace('</head>', `<style>${fontCss}</style></head>`) : html;
    return printHtmlInBrowser(withFonts);
}

// Web fallback: print the same page HTML through the browser print dialog.
function printHtmlInBrowser(html) {
    return new Promise((resolve) => {
        const iframe = document.createElement('iframe');
        iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
        document.body.appendChild(iframe);
        const doc = iframe.contentDocument;
        doc.open();
        doc.write(html);
        doc.close();
        const done = () => {
            try { iframe.contentWindow.focus(); iframe.contentWindow.print(); } finally {
                setTimeout(() => iframe.remove(), 1000);
                resolve({ success: true, printed: true });
            }
        };
        if (doc.readyState === 'complete') setTimeout(done, 300);
        else iframe.onload = () => setTimeout(done, 300);
    });
}

export async function openFile({ accept = '', as = 'text', filters } = {}) {
    const api = electronApi();
    if (api && api.loadFile) {
        const result = await api.loadFile({ filters, as });
        if (!result || !result.success) return null;
        return { name: result.name, data: result.data, filePath: result.filePath };
    }
    return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = accept;
        input.onchange = async () => {
            const file = input.files && input.files[0];
            if (!file) return resolve(null);
            const data = as === 'binary' ? new Uint8Array(await file.arrayBuffer()) : await file.text();
            resolve({ name: file.name, data, file });
        };
        input.click();
    });
}

export const revealFile = (filePath) => {
    const api = electronApi();
    if (api && api.revealFile && filePath) api.revealFile(filePath);
};
