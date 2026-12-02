import {
    AlignmentType, BorderStyle, Document, Footer, Header, HorizontalPositionRelativeFrom, ImageRun, LineRuleType,
    Packer, PageNumber, PageOrientation, Paragraph, ShadingType, TextRun, TextWrappingType, VerticalPositionRelativeFrom,
} from 'docx';
import { pageDimensions, resolveStyle } from '../model';
import { inlineImagesAfter, visibleBlocks } from './common';

const TWIP_PER_MM = 1440 / 25.4;
const EMU_PER_MM = 36000;
const PX_PER_MM = 96 / 25.4;

const twip = (mm) => Math.round((mm || 0) * TWIP_PER_MM);
const hex = (color) => (color && /^#?[0-9a-f]{6}$/i.test(color) ? color.replace('#', '').toUpperCase() : undefined);

const ALIGN = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED };
const KEEP_NEXT = new Set(['title', 'section', 'sceneHeading', 'character', 'parenthetical', 'shotMeta']);

function runs(text, style) {
    const base = {
        font: style.fontFamily,
        size: Math.round(style.fontSize * 2),
        bold: !!style.bold,
        italics: !!style.italic,
        underline: style.underline ? {} : undefined,
        color: hex(style.color),
        allCaps: !!style.uppercase,
        shading: style.highlight && !style.boxed ? { type: ShadingType.CLEAR, color: 'auto', fill: hex(style.highlight) } : undefined,
    };
    return String(text).split('\n').map((line, i) => new TextRun({ ...base, text: line, break: i ? 1 : undefined }));
}

function paragraphOptions(style, type) {
    const border = style.boxed ? { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB', space: 4 } : null;
    return {
        alignment: ALIGN[style.align] || AlignmentType.LEFT,
        indent: { left: twip(style.indentLeft), right: twip(style.indentRight) },
        spacing: {
            before: Math.round((style.spaceBefore || 0) * 20),
            after: Math.round((style.spaceAfter || 0) * 20),
            line: Math.round(style.fontSize * (style.lineHeight || 1) * 20),
            lineRule: LineRuleType.EXACT,
        },
        keepNext: KEEP_NEXT.has(type),
        keepLines: type === 'dialogue' || type === 'sceneHeading',
        border: border ? { top: border, bottom: border, left: border, right: border } : undefined,
        shading: style.boxed && style.highlight ? { type: ShadingType.CLEAR, color: 'auto', fill: hex(style.highlight) } : undefined,
    };
}

function imageType(mime) {
    if (/png/i.test(mime)) return 'png';
    if (/gif/i.test(mime)) return 'gif';
    if (/bmp/i.test(mime)) return 'bmp';
    return 'jpg';
}

function imageRun(image, prepared, { floating }) {
    const options = {
        type: imageType(prepared.mime),
        data: prepared.bytes,
        transformation: {
            width: Math.round(image.w * PX_PER_MM),
            height: Math.round(image.h * PX_PER_MM),
            rotation: image.rotation ? Math.round(image.rotation) : undefined,
        },
    };
    if (floating) {
        options.floating = {
            horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: Math.round((image.x || 0) * EMU_PER_MM) },
            verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: Math.round((image.y || 0) * EMU_PER_MM) },
            wrap: { type: image.wrap === 'block' ? TextWrappingType.TOP_AND_BOTTOM : TextWrappingType.NONE },
            allowOverlap: true,
            zIndex: 10 + (image.zIndex || 0),
        };
    }
    return new ImageRun(options);
}

function pageNumberChildren(format) {
    const parts = String(format || '{n}').split(/(\{n\}|\{total\})/);
    return parts.filter(Boolean).map(p => (p === '{n}' ? PageNumber.CURRENT : p === '{total}' ? PageNumber.TOTAL_PAGES : p));
}

function headerFooter(doc, where) {
    const pn = doc.page.pageNumbers || {};
    const block = where === 'top' ? doc.page.header : doc.page.footer;
    const style = resolveStyle(doc, { type: 'action' });
    const font = { font: style.fontFamily, size: Math.round(Math.min(10, style.fontSize) * 2), color: '4B5563' };
    const paragraphs = [];
    if (block?.show && block.text) paragraphs.push(new Paragraph({ children: [new TextRun({ ...font, text: block.text })] }));
    if (pn.show && String(pn.position || '').startsWith(where)) {
        const h = String(pn.position).split('-')[1];
        paragraphs.push(new Paragraph({
            alignment: h === 'left' ? AlignmentType.LEFT : h === 'center' ? AlignmentType.CENTER : AlignmentType.RIGHT,
            children: [new TextRun({ ...font, color: '111111', children: pageNumberChildren(pn.format) })],
        }));
    }
    return paragraphs;
}

function pageProperties(doc) {
    const dims = pageDimensions(doc.page);
    const landscape = doc.page.orientation === 'landscape';
    const m = doc.page.margins;
    return {
        size: { width: twip(Math.min(dims.width, dims.height)), height: twip(Math.max(dims.width, dims.height)), orientation: landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
        margin: { top: twip(m.top), right: twip(m.right), bottom: twip(m.bottom), left: twip(m.left), header: twip(Math.max(5, m.top / 2 - 2)), footer: twip(Math.max(5, m.bottom / 2 - 2)) },
    };
}

/**
 * @param layout   used to anchor free-positioned images to the right page
 * @param prepareImage async (image) => { bytes: Uint8Array, mime } | null — renders crop/fit into the frame
 */
export async function buildDocx(doc, layout, { prepareImage }) {
    const prepared = new Map();
    for (const image of doc.images || []) {
        try {
            const result = await prepareImage(image);
            if (result) prepared.set(image.id, result);
        } catch (e) {
            console.warn('[docx] image skipped', e);
        }
    }

    // Free images ride on the first paragraph of their page.
    const anchorFor = new Map();
    const orphanFree = [];
    const titleImages = [];
    (doc.images || []).filter(i => i.anchor !== 'inline' && prepared.has(i.id)).forEach(img => {
        if (img.page === -1) { titleImages.push(img); return; }
        const page = layout.pages.find(p => p.kind === 'content' && p.contentIndex === (img.page ?? 0));
        const blockId = page && page.rects.length ? page.rects[0].blockId : null;
        if (!blockId) { orphanFree.push(img); return; }
        if (!anchorFor.has(blockId)) anchorFor.set(blockId, []);
        anchorFor.get(blockId).push(img);
    });

    const inline = inlineImagesAfter(doc);
    const inlineParagraphs = (key) => (inline.get(key) || []).filter(img => prepared.has(img.id)).flatMap(img => {
        const out = [new Paragraph({ indent: { left: twip(img.x || 0) }, keepNext: !!img.caption, children: [imageRun(img, prepared.get(img.id), { floating: false })] })];
        if (img.caption) out.push(new Paragraph({ alignment: AlignmentType.LEFT, indent: { left: twip(img.x || 0) }, spacing: { after: 120 }, children: [new TextRun({ text: img.caption, size: 18, color: '374151', font: 'Inter' })] }));
        return out;
    });

    const children = [...inlineParagraphs('__start__')];
    let breakNext = false;
    visibleBlocks(doc).forEach(({ block, style, text }) => {
        if (block.type === 'pageBreak') { breakNext = true; return; }
        const floating = (anchorFor.get(block.id) || []).map(img => imageRun(img, prepared.get(img.id), { floating: true }));
        children.push(new Paragraph({
            ...paragraphOptions(style, block.type),
            pageBreakBefore: breakNext || undefined,
            children: [...floating, ...runs(text, style)],
        }));
        breakNext = false;
        children.push(...inlineParagraphs(block.id));
    });
    if (orphanFree.length) {
        children.push(new Paragraph({ pageBreakBefore: true, children: orphanFree.map(img => imageRun(img, prepared.get(img.id), { floating: true })) }));
    }
    if (!children.length) children.push(new Paragraph({ children: [] }));

    const pn = doc.page.pageNumbers || {};
    const headers = { default: new Header({ children: headerFooter(doc, 'top') }) };
    const footers = { default: new Footer({ children: headerFooter(doc, 'bottom') }) };
    if (pn.skipFirst) {
        headers.first = new Header({ children: doc.page.header?.show ? headerFooter({ ...doc, page: { ...doc.page, pageNumbers: { ...pn, show: false } } }, 'top') : [] });
        footers.first = new Footer({ children: doc.page.footer?.show ? headerFooter({ ...doc, page: { ...doc.page, pageNumbers: { ...pn, show: false } } }, 'bottom') : [] });
    }

    const sections = [];
    if (doc.titlePage?.show) {
        const tp = doc.titlePage;
        const ts = resolveStyle(doc, { type: 'title' });
        const plain = { ...ts, underline: false, uppercase: false, bold: false, highlight: '' };
        const dims = pageDimensions(doc.page);
        const tpChildren = [
            new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: twip(Math.max(0, dims.height * 0.36 - doc.page.margins.top)), after: Math.round(ts.fontSize * 20 * 2.5) },
                children: [...titleImages.map(img => imageRun(img, prepared.get(img.id), { floating: true })), ...runs(tp.title || doc.title, { ...ts, align: 'center' })],
            }),
        ];
        if (tp.credit) tpChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: Math.round(ts.fontSize * 20) }, children: runs(tp.credit, plain) }));
        if (tp.author) tpChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, children: runs(tp.author, plain) }));
        const contact = [tp.contact, tp.draft].filter(Boolean).join('\n');
        if (contact) tpChildren.push(new Paragraph({ spacing: { before: twip(dims.height * 0.3) }, children: runs(contact, plain) }));
        sections.push({ properties: { page: pageProperties(doc) }, children: tpChildren });
    }
    sections.push({
        properties: { page: { ...pageProperties(doc), pageNumbers: { start: 1 } }, titlePage: !!pn.skipFirst },
        headers,
        footers,
        children,
    });

    return new Document({
        creator: doc.titlePage?.author || 'Charles Emilson',
        lastModifiedBy: 'MOKHA FILM Suite by Charles Emilson',
        title: doc.title,
        description: 'Exported from MOKHA Export Studio',
        styles: { default: { document: { run: { font: resolveStyle(doc, { type: 'action' }).fontFamily, size: 22 } } } },
        sections,
    });
}

export async function docxBytes(document) {
    if (typeof Blob !== 'undefined' && Packer.toArrayBuffer) {
        return new Uint8Array(await Packer.toArrayBuffer(document));
    }
    return new Uint8Array(await Packer.toBuffer(document));
}

/** Draws the visible part of an image frame (crop + fit) into a bitmap, matching what the page shows. */
export async function renderImageFrame(image, src, { dpi = 200 } = {}) {
    const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('image failed to load'));
        el.src = src;
    });
    const pxW = Math.max(1, Math.round((image.w / 25.4) * dpi));
    const pxH = Math.max(1, Math.round((image.h / 25.4) * dpi));
    const canvas = document.createElement('canvas');
    canvas.width = pxW;
    canvas.height = pxH;
    const ctx = canvas.getContext('2d');
    const c = image.crop || {};
    const l = (c.left || 0) / 100; const r = (c.right || 0) / 100; const t = (c.top || 0) / 100; const b = (c.bottom || 0) / 100;
    const vw = pxW / Math.max(0.05, 1 - l - r);
    const vh = pxH / Math.max(0.05, 1 - t - b);
    const nw = img.naturalWidth; const nh = img.naturalHeight;
    let dw = vw; let dh = vh;
    if (image.fit === 'contain' || (image.fit || 'cover') === 'cover') {
        const s = image.fit === 'contain' ? Math.min(vw / nw, vh / nh) : Math.max(vw / nw, vh / nh);
        dw = nw * s; dh = nh * s;
    }
    const usePng = image.fit === 'contain' || (image.opacity ?? 1) < 1 || /png|gif|webp|svg/i.test(src.slice(0, 40));
    if (!usePng) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, pxW, pxH); }
    ctx.globalAlpha = image.opacity ?? 1;
    ctx.drawImage(img, -l * vw + (vw - dw) / 2, -t * vh + (vh - dh) / 2, dw, dh);
    const mime = usePng ? 'image/png' : 'image/jpeg';
    const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, 0.92));
    return { bytes: new Uint8Array(await blob.arrayBuffer()), mime };
}
