import { FONT_FACES } from './fonts';

const STYLE_ID = 'mokha-export-fonts';
let readyPromise = null;

function absolute(url) {
    try {
        return new URL(url, window.location.href).href;
    } catch (e) {
        return url;
    }
}

export function fontFaceCss(faces = FONT_FACES, resolveUrl = absolute) {
    return faces.map(f => `@font-face{font-family:'${f.family}';font-style:${f.style};font-weight:${f.weight};font-display:block;src:url("${resolveUrl(f.url)}") format('woff2');${f.unicodeRange ? `unicode-range:${f.unicodeRange};` : ''}}`).join('\n');
}

/** Font faces with absolute URLs, for documents rendered outside the app window (PDF export). */
export function absoluteFontFaces() {
    return FONT_FACES.map(f => ({ ...f, url: absolute(f.url) }));
}

/** Injects the bundled @font-face rules once and resolves when the faces used for layout are loaded. */
export function ensureStudioFonts() {
    if (readyPromise) return readyPromise;
    if (typeof document === 'undefined') return Promise.resolve();
    if (!document.getElementById(STYLE_ID)) {
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = fontFaceCss();
        document.head.appendChild(style);
    }
    if (!document.fonts || typeof document.fonts.load !== 'function') {
        readyPromise = Promise.resolve();
        return readyPromise;
    }
    const loads = [];
    const seen = new Set();
    FONT_FACES.forEach(f => {
        const key = `${f.family}|${f.weight}|${f.style}`;
        if (seen.has(key)) return;
        seen.add(key);
        loads.push(document.fonts.load(`${f.style === 'italic' ? 'italic ' : ''}${f.weight} 12pt '${f.family}'`, 'AaЖ').catch(() => null));
    });
    readyPromise = Promise.all(loads).then(() => undefined);
    return readyPromise;
}
