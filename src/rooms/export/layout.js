import { contentBox, fontCss, isBlockVisible, pageDimensions, PT_PER_MM, resolveStyle } from './model';
import { loadScriptStyles } from '../../core/scriptStyles';
import { normalizeBrand, titleLogoRect } from './branding';

// The layout engine decides every line break and page break itself, so the
// Studio canvas, the PDF and the page count always agree. Renderers position
// each line absolutely; they never let the browser re-wrap text.

const MIN_SPLIT_LINES = 2;
const BOX_PAD = 2.5;
const CAPTION_GAP = 1.5;

const ptToMm = (pt) => pt / PT_PER_MM;

export function lineHeightMm(style) {
    return ptToMm(style.fontSize * (style.lineHeight || 1));
}

/** Width estimate used when no canvas is available (tests, workers). Exact for monospace fonts. */
export function approxMeasure(text, style) {
    const mono = /courier/i.test(style.fontFamily || '');
    const factor = mono ? 0.6 : (style.bold ? 0.56 : 0.5);
    return ptToMm(String(text).length * style.fontSize * factor);
}

export function createCanvasMeasurer() {
    if (typeof document === 'undefined') return approxMeasure;
    let ctx = null;
    try {
        const canvas = document.createElement('canvas');
        ctx = canvas.getContext && canvas.getContext('2d');
    } catch (e) {
        ctx = null;
    }
    if (!ctx || typeof ctx.measureText !== 'function') return approxMeasure;
    const cache = new Map();
    return (text, style) => {
        const font = `${style.italic ? 'italic ' : ''}${style.bold ? '700 ' : '400 '}${style.fontSize}pt ${fontCss(style.fontFamily)}`;
        const key = `${font}\u0000${text}`;
        let w = cache.get(key);
        if (w === undefined) {
            ctx.font = font;
            w = (ctx.measureText(text).width * MM_PER_PX);
            if (cache.size > 20000) cache.clear();
            cache.set(key, w);
        }
        return w;
    };
}

const MM_PER_PX = 25.4 / 96;

export function displayText(block, style) {
    let text = block.text == null ? '' : String(block.text);
    if (block.type === 'parenthetical') {
        const t = text.trim();
        if (t && !t.startsWith('(')) text = `(${t})`;
    }
    if (block.type === 'title' && !text.trim()) text = '';
    return style.uppercase ? text.toUpperCase() : text;
}

export function wrapText(text, maxWidth, style, measure) {
    const lines = [];
    const width = Math.max(maxWidth, 5);
    String(text).split('\n').forEach(paragraph => {
        const words = paragraph.split(/(\s+)/).filter(w => w.length);
        let line = '';
        words.forEach(word => {
            const candidate = line + word;
            if (!line || measure(candidate.trimEnd(), style) <= width) {
                if (!line && /^\s+$/.test(word)) return;
                if (!line && measure(word, style) > width) {
                    let chunk = '';
                    for (const ch of word) {
                        if (chunk && measure(chunk + ch, style) > width) { lines.push(chunk); chunk = ''; }
                        chunk += ch;
                    }
                    line = chunk;
                    return;
                }
                line = candidate;
                return;
            }
            lines.push(line.trimEnd());
            if (/^\s+$/.test(word)) { line = ''; return; }
            if (measure(word, style) > width) {
                let chunk = '';
                for (const ch of word) {
                    if (chunk && measure(chunk + ch, style) > width) { lines.push(chunk); chunk = ''; }
                    chunk += ch;
                }
                line = chunk;
            } else {
                line = word;
            }
        });
        lines.push(line.trimEnd());
    });
    return lines;
}

function measureBlock(doc, block, box, measure, scriptStyles, textOverride = null) {
    const style = resolveStyle(doc, block, scriptStyles);
    const text = textOverride != null ? textOverride : displayText(block, style);
    const pad = style.boxed ? BOX_PAD : 0;
    const x = box.x + (style.indentLeft || 0) + pad;
    const width = Math.max(10, box.width - (style.indentLeft || 0) - (style.indentRight || 0) - pad * 2);
    const lines = wrapText(text, width, style, measure);
    return {
        kind: 'text',
        block,
        style,
        lines,
        x,
        width,
        pad,
        lineH: lineHeightMm(style),
        spaceBefore: ptToMm(style.spaceBefore || 0),
        spaceAfter: ptToMm(style.spaceAfter || 0),
        empty: !text.trim(),
    };
}

function parentheticalDisplay(block, style) {
    return displayText(block, style);
}

function buildFlow(doc, box, measure, scriptStyles) {
    const inlineByBlock = new Map();
    (doc.images || []).forEach(img => {
        if (img.anchor !== 'inline') return;
        const key = img.afterBlockId || '__start__';
        if (!inlineByBlock.has(key)) inlineByBlock.set(key, []);
        inlineByBlock.get(key).push(img);
    });
    const flow = [];
    const pushImages = (key) => (inlineByBlock.get(key) || []).forEach(image => flow.push({ kind: 'image', image }));
    pushImages('__start__');
    const beside = scriptStyles && scriptStyles.parentheticalPlacement === 'beside';
    const blocks = doc.blocks || [];
    for (let i = 0; i < blocks.length; i += 1) {
        const block = blocks[i];
        if (block.type === 'pageBreak') {
            if (!block.hidden) flow.push({ kind: 'break', block });
            pushImages(block.id);
            continue;
        }
        if (!isBlockVisible(doc, block)) {
            pushImages(block.id);
            continue;
        }
        // Character cue + next parenthetical on one line when placement is "beside".
        if (beside && block.type === 'character') {
            let j = i + 1;
            while (j < blocks.length && blocks[j].type === 'parenthetical' && (blocks[j].hidden || !isBlockVisible(doc, blocks[j]))) j += 1;
            const next = j < blocks.length ? blocks[j] : null;
            if (next && next.type === 'parenthetical' && isBlockVisible(doc, next)) {
                const cue = displayText(block, resolveStyle(doc, block, scriptStyles));
                const paren = parentheticalDisplay(next, resolveStyle(doc, next, scriptStyles));
                const merged = `${cue}${cue && paren ? '  ' : ''}${paren}`;
                const item = measureBlock(doc, block, box, measure, scriptStyles, merged);
                if (!item.empty || !block.sourceRef) flow.push({ ...item, mergedParentheticalId: next.id });
                pushImages(block.id);
                pushImages(next.id);
                i = j;
                continue;
            }
        }
        if (beside && block.type === 'parenthetical') {
            // Already absorbed into the previous character cue.
            const prev = flow.length ? flow[flow.length - 1] : null;
            if (prev && prev.mergedParentheticalId === block.id) {
                pushImages(block.id);
                continue;
            }
        }
        const item = measureBlock(doc, block, box, measure, scriptStyles);
        const keepEmpty = !block.sourceRef && block.type !== 'parenthetical';
        if (!item.empty || keepEmpty) flow.push(item);
        pushImages(block.id);
    }
    return flow;
}

function nextTextItem(flow, i) {
    for (let j = i + 1; j < flow.length; j++) {
        if (flow[j].kind === 'text') return flow[j];
        if (flow[j].kind === 'break') return null;
    }
    return null;
}

function imageHeight(image) {
    return image.h + (image.caption ? CAPTION_GAP + ptToMm(9) * 1.3 : 0);
}

function layoutTitlePage(doc, dims, measure) {
    const tp = doc.titlePage || {};
    const brand = normalizeBrand(doc.brand);
    const layout = brand.titleLayout || 'classic';
    const base = resolveStyle(doc, { type: 'title' });
    const accentColor = layout === 'banner' && brand.enabled && brand.background.mode !== 'none'
        ? '#f8fafc'
        : base.color;
    const style = {
        ...base,
        align: 'center',
        underline: layout === 'minimal' ? false : base.underline,
        bold: layout === 'banner' ? true : base.bold,
        color: accentColor,
        fontSize: layout === 'banner' ? Math.max(base.fontSize, 28) : layout === 'minimal' ? Math.max(base.fontSize, 18) : base.fontSize,
        spaceBefore: 0,
        spaceAfter: 0,
    };
    const plain = { ...style, underline: false, uppercase: false, bold: false, fontSize: Math.min(style.fontSize, 14), color: layout === 'banner' ? '#cbd5e1' : base.color };
    const lines = [];
    const width = dims.width - 50;
    const x = 25;
    const logoRect = titleLogoRect(brand, dims.width, dims.height, layout);
    let y;
    if (layout === 'logoTop') y = logoRect ? logoRect.y + logoRect.h + 10 : dims.height * 0.28;
    else if (layout === 'banner') y = dims.height * 0.42;
    else if (layout === 'minimal') y = dims.height * 0.40;
    else y = dims.height * 0.36;

    // When classic layout has a top logo, keep title block clear of it.
    if (layout === 'classic' && logoRect && logoRect.y < y) {
        y = Math.max(y, logoRect.y + logoRect.h + 8);
    }

    const add = (text, st, gapAfter) => {
        if (!text) return;
        const shown = st.uppercase ? text.toUpperCase() : text;
        wrapText(shown, width, st, measure).forEach(t => {
            lines.push({ blockId: '__title__', x, y, width, height: lineHeightMm(st), text: t, style: st, last: true });
            y += lineHeightMm(st);
        });
        y += gapAfter;
    };
    add(tp.title || doc.title, style, ptToMm(style.fontSize) * (layout === 'minimal' ? 1.4 : 2.5));
    if (layout !== 'minimal') add(tp.credit, plain, ptToMm(plain.fontSize));
    add(tp.author, plain, 0);

    // title-below logo sits under the author block when requested.
    if (logoRect && (brand.logo.placement === 'title-below' || (layout === 'minimal' && brand.logo.showOnTitle))) {
        // geometry already computed by titleLogoRect; PageSheet paints it.
    }

    const small = { ...plain, align: 'left', color: layout === 'banner' ? '#94a3b8' : plain.color };
    let by = dims.height - 25 - lineHeightMm(small) * 4;
    String(tp.contact || '').split('\n').filter(Boolean).forEach(t => {
        lines.push({ blockId: '__title__', x: 25, y: by, width: width / 2, height: lineHeightMm(small), text: t, style: small, last: true });
        by += lineHeightMm(small);
    });
    if (tp.draft) {
        const right = { ...plain, align: 'right', color: small.color };
        lines.push({ blockId: '__title__', x: dims.width / 2, y: dims.height - 25 - lineHeightMm(right), width: dims.width / 2 - 25, height: lineHeightMm(right), text: tp.draft, style: right, last: true });
    }
    return { lines, brandLogo: logoRect };
}

/**
 * @returns {{ width, height, pages: Array<{ index, kind, contentIndex, number, numberText, lines, boxes, images, rects }>, blockPages: Object }}
 */
export function layoutDocument(doc, { measure = approxMeasure, scriptStyles = null } = {}) {
    const dims = pageDimensions(doc.page);
    const box = contentBox(doc.page);
    const bottom = box.y + box.height;
    const rules = !!doc.page.screenplayRules;
    const styles = scriptStyles || (doc && doc.scriptStyles) || loadScriptStyles();
    const flow = buildFlow(doc, box, measure, styles);

    const freeImages = (doc.images || []).filter(img => img.anchor !== 'inline');
    const bandsFor = (contentIndex) => freeImages
        .filter(img => img.page === contentIndex && img.wrap === 'block')
        .map(img => {
            const r = rotatedBounds(img);
            return [r.y - 1.5, r.y + r.h + 1.5];
        })
        .sort((a, b) => a[0] - b[0]);

    const contentPages = [];
    let page;
    let y;
    let bands;
    const openPage = () => {
        page = { kind: 'content', contentIndex: contentPages.length, lines: [], boxes: [], images: [], rects: [], hasFlow: false };
        contentPages.push(page);
        y = box.y;
        bands = bandsFor(page.contentIndex);
    };
    const atTop = () => !page.hasFlow;
    const clearOfBands = (top, h) => {
        let pos = top;
        for (const [a, b] of bands) {
            if (pos < b && pos + h > a) pos = b;
        }
        return pos;
    };
    const fits = (h) => clearOfBands(y, h) + h <= bottom + 0.01;

    openPage();
    let lastCharacter = null;

    const placeLine = (item, text, isLast, extra = {}) => {
        y = clearOfBands(y, item.lineH);
        page.lines.push({ blockId: item.block.id, type: item.block.type, x: extra.x ?? item.x, y, width: extra.width ?? item.width, height: item.lineH, text, style: extra.style || item.style, last: isLast, marker: extra.marker || null });
        y += item.lineH;
        page.hasFlow = true;
    };

    const segment = (item, startY) => {
        const rect = { blockId: item.block.id, x: item.x - item.pad, y: startY, width: item.width + item.pad * 2, height: y - startY };
        page.rects.push(rect);
        if (item.style.boxed || item.style.highlightBlock) page.boxes.push({ ...rect, style: item.style });
    };

    for (let i = 0; i < flow.length; i++) {
        const item = flow[i];
        if (item.kind === 'break') {
            openPage();
            continue;
        }
        if (item.kind === 'image') {
            const h = imageHeight(item.image);
            if (!atTop() && !fits(h)) openPage();
            y = clearOfBands(y, h);
            page.images.push({ image: item.image, x: box.x + (item.image.x || 0), y, w: item.image.w, h: item.image.h, inline: true });
            page.hasFlow = true;
            y += h + 2;
            continue;
        }

        const type = item.block.type;
        if (type === 'character') lastCharacter = item;
        const spaceBefore = atTop() ? 0 : item.spaceBefore;
        const linesH = (n) => n * item.lineH + item.pad * 2;

        // Keep-with-next: headings never sit alone at the bottom of a page.
        let breakBefore = false;
        if (['sceneHeading', 'section', 'shotMeta', 'title'].includes(type) && !atTop()) {
            let need = spaceBefore + linesH(item.lines.length);
            const next = nextTextItem(flow, i);
            if (next) need += next.spaceBefore + Math.min(next.lines.length, MIN_SPLIT_LINES) * next.lineH + next.pad * 2;
            breakBefore = need <= (bottom - box.y) && !fits(need);
        }

        // Screenplay: a character cue (plus parentheticals) only goes on this page if
        // its dialogue either fits whole or splits with 2+ lines on each side.
        if (rules && type === 'character' && !atTop() && !breakBefore) {
            let h = spaceBefore + item.lines.length * item.lineH;
            let j = i;
            let next = nextTextItem(flow, j);
            while (next && next.block.type === 'parenthetical') {
                h += next.spaceBefore + next.lines.length * next.lineH;
                j = flow.indexOf(next);
                next = nextTextItem(flow, j);
            }
            if (next && next.block.type === 'dialogue') {
                const avail = bottom - (clearOfBands(y, item.lineH) + h + next.spaceBefore);
                const fitRaw = Math.floor(avail / next.lineH + 1e-6);
                const total = next.lines.length;
                const ok = fitRaw >= total || (fitRaw - 1 >= MIN_SPLIT_LINES && total - (fitRaw - 1) >= MIN_SPLIT_LINES);
                if (!ok) breakBefore = true;
            } else if (!fits(h)) {
                breakBefore = true;
            }
        }
        if (breakBefore) openPage();

        y += atTop() ? 0 : spaceBefore;
        let startY = y;
        y += item.pad;
        const total = item.lines.length;
        const isDialogueRule = rules && type === 'dialogue';
        for (let li = 0; li < total; li++) {
            const isLastLine = li === total - 1;
            const lineNeed = item.lineH + (isLastLine ? item.pad : 0) + (isDialogueRule && !isLastLine && li > 0 ? item.lineH : 0);
            if (!fits(lineNeed)) {
                if (li === 0) {
                    if (!atTop()) {
                        openPage();
                        startY = y;
                        y += item.pad;
                    }
                    placeLine(item, item.lines[li], isLastLine);
                    continue;
                }
                const remaining = total - li;
                const canSplit = li >= MIN_SPLIT_LINES && remaining >= MIN_SPLIT_LINES;
                if (!canSplit && !atTopOfBlock(page, item.block.id)) {
                    // Pull back the lines already placed and move the whole block.
                    page.lines = page.lines.filter(l => l.blockId !== item.block.id);
                    page.rects = page.rects.filter(r => r.blockId !== item.block.id);
                    page.boxes = page.boxes.filter(r => r.blockId !== item.block.id);
                    if (page.lines.length === 0 && page.images.length === 0) page.hasFlow = false;
                    openPage();
                    startY = y;
                    y += item.pad;
                    li = -1;
                    continue;
                }
                y += item.pad;
                segment(item, startY);
                if (isDialogueRule && lastCharacter) {
                    const cue = lastCharacter;
                    page.lines.push({ blockId: item.block.id, type: 'character', x: cue.x, y, width: cue.width, height: cue.lineH, text: '(MORE)', style: cue.style, last: true, marker: 'more' });
                    openPage();
                    const name = cue.lines.join(' ').replace(/\s*\(CONT'D\)\s*$/i, '').trim();
                    page.lines.push({ blockId: item.block.id, type: 'character', x: cue.x, y, width: cue.width, height: cue.lineH, text: `${name} (CONT'D)`, style: cue.style, last: true, marker: 'contd' });
                    y += cue.lineH;
                    page.hasFlow = true;
                } else {
                    openPage();
                }
                startY = y;
                y += item.pad;
            }
            placeLine(item, item.lines[li], isLastLine);
        }
        y += item.pad;
        segment(item, startY);
        y += item.spaceAfter;
    }

    const maxImagePage = freeImages.reduce((m, img) => Math.max(m, img.page ?? 0), 0);
    while (contentPages.length <= maxImagePage) openPage();
    freeImages.forEach(img => {
        const target = img.page === -1 ? null : contentPages[img.page ?? 0];
        if (target) target.images.push({ image: img, x: img.x, y: img.y, w: img.w, h: img.h, inline: false });
    });

    const pages = [];
    if (doc.titlePage && doc.titlePage.show) {
        const titleLayout = layoutTitlePage(doc, dims, measure);
        pages.push({
            index: 0,
            kind: 'title',
            contentIndex: -1,
            number: null,
            numberText: '',
            lines: titleLayout.lines,
            brandLogo: titleLayout.brandLogo || null,
            boxes: [],
            rects: [],
            images: freeImages.filter(img => img.page === -1).map(img => ({ image: img, x: img.x, y: img.y, w: img.w, h: img.h, inline: false })),
        });
    }
    const pn = doc.page.pageNumbers || {};
    const total = contentPages.length;
    contentPages.forEach((p, ci) => {
        const number = ci + 1;
        const show = pn.show && !(pn.skipFirst && number === 1);
        pages.push({
            ...p,
            index: pages.length,
            number,
            numberText: show ? String(pn.format || '{n}').replace('{n}', number).replace('{total}', total) : '',
        });
    });

    const blockPages = {};
    pages.forEach(p => p.rects.forEach(r => {
        if (!(r.blockId in blockPages)) blockPages[r.blockId] = p.index;
    }));

    return { width: dims.width, height: dims.height, box, pages, blockPages };
}

function atTopOfBlock(page, blockId) {
    const first = page.lines.find(l => l.blockId === blockId);
    if (!first) return false;
    return page.lines[0] === first;
}

export function rotatedBounds(img) {
    const rot = ((img.rotation || 0) * Math.PI) / 180;
    if (!rot) return { x: img.x, y: img.y, w: img.w, h: img.h };
    const cos = Math.abs(Math.cos(rot));
    const sin = Math.abs(Math.sin(rot));
    const w = img.w * cos + img.h * sin;
    const h = img.w * sin + img.h * cos;
    return { x: img.x + img.w / 2 - w / 2, y: img.y + img.h / 2 - h / 2, w, h };
}
