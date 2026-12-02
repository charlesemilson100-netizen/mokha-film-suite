import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PageSheet } from '../PageSheet';
import { exportPdfHtml, safeFileName } from '../../../core/fileService';
import { absoluteFontFaces, fontFaceCss } from '../fontLoader';

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Asset ids the PDF print path must resolve (story images + brand logo). */
export function collectPrintAssetIds(doc) {
    const ids = (doc?.images || []).map((i) => i?.assetId).filter(Boolean);
    const logoId = doc?.brand?.logo?.assetId;
    if (logoId) ids.push(logoId);
    return Array.from(new Set(ids));
}

/** Builds a print-ready HTML document from a computed layout; the same PageSheet the Studio shows. */
export function buildPrintHtml(doc, layout, assetUrl) {
    const pages = layout.pages.map(page => renderToStaticMarkup(
        <PageSheet page={page} layout={layout} doc={doc} scale="print" assetUrl={assetUrl} className="page" />
    )).join('\n');
    return `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title>
<style>
@page { size: ${layout.width}mm ${layout.height}mm; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { break-after: page; page-break-after: always; }
.page:last-child { break-after: auto; page-break-after: auto; }
img { image-rendering: auto; }
</style></head>
<body>
${pages}
</body></html>`;
}

export async function exportPdf({ doc, layout, store }) {
    const ids = collectPrintAssetIds(doc);
    const urls = new Map();
    await Promise.all(ids.map(async id => {
        try { urls.set(id, await store.assetUrl(id)); } catch (e) { urls.set(id, ''); }
    }));
    const html = buildPrintHtml(doc, layout, (id) => urls.get(id) || '');
    return exportPdfHtml({
        html,
        fileName: `${safeFileName(doc.title, 'document')}.pdf`,
        widthMm: layout.width,
        heightMm: layout.height,
        fonts: absoluteFontFaces(),
        fontCss: fontFaceCss(),
    });
}
