import { uid } from '../../core/ids';
import { defaultBrand, normalizeBrand } from './branding';

// Geometry is in millimetres, type sizes and vertical spacing in points.
export const MM_PER_INCH = 25.4;
export const PT_PER_MM = 72 / 25.4;

export const PAGE_SIZES = {
    Letter: { label: 'US Letter', width: 215.9, height: 279.4 },
    A4: { label: 'A4', width: 210, height: 297 },
    Legal: { label: 'US Legal', width: 215.9, height: 355.6 },
    A5: { label: 'A5', width: 148, height: 210 },
    Tabloid: { label: 'Tabloid', width: 279.4, height: 431.8 },
};

export const FONT_FAMILIES = [
    { id: 'Courier Prime', css: "'Courier Prime', 'Courier New', Courier, monospace", bundled: true },
    { id: 'Inter', css: "'Inter', 'Segoe UI', Arial, sans-serif", bundled: true },
    { id: 'Lora', css: "'Lora', Georgia, serif", bundled: true },
    { id: 'Oswald', css: "'Oswald', 'Arial Narrow', sans-serif", bundled: true },
    { id: 'Courier New', css: "'Courier New', Courier, monospace" },
    { id: 'Georgia', css: 'Georgia, serif' },
    { id: 'Times New Roman', css: "'Times New Roman', Times, serif" },
    { id: 'Arial', css: 'Arial, Helvetica, sans-serif' },
];

export function fontCss(family) {
    const found = FONT_FAMILIES.find(f => f.id === family);
    return found ? found.css : `'${String(family || 'Inter').replace(/'/g, '')}', sans-serif`;
}

export const BLOCK_TYPES = {
    title: { label: 'Title' },
    section: { label: 'Section / Act' },
    sceneHeading: { label: 'Scene Heading' },
    action: { label: 'Action' },
    character: { label: 'Character' },
    parenthetical: { label: 'Parenthetical' },
    dialogue: { label: 'Dialogue' },
    transition: { label: 'Transition' },
    shotMeta: { label: 'Shot Details' },
    shotPrompt: { label: 'Shot Prompt' },
    note: { label: 'Note' },
    pageBreak: { label: 'Page Break' },
};

export const BLOCK_TYPE_IDS = Object.keys(BLOCK_TYPES);

export const DEFAULT_STYLE = {
    fontFamily: 'Inter',
    fontSize: 11,
    color: '#111111',
    highlight: '',
    bold: false,
    italic: false,
    underline: false,
    uppercase: false,
    align: 'left',
    indentLeft: 0,
    indentRight: 0,
    spaceBefore: 0,
    spaceAfter: 6,
    lineHeight: 1.25,
    visible: true,
    boxed: false,
};

const SCREENPLAY_STYLES = (() => {
    const base = { ...DEFAULT_STYLE, fontFamily: 'Courier Prime', fontSize: 12, lineHeight: 1, spaceAfter: 0, color: '#000000' };
    return {
        title: { ...base, uppercase: true, align: 'center', spaceAfter: 12, underline: true },
        section: { ...base, uppercase: true, bold: true, align: 'center', spaceBefore: 12, spaceAfter: 12, visible: false },
        sceneHeading: { ...base, uppercase: true, bold: true, spaceBefore: 24, spaceAfter: 12 },
        action: { ...base, spaceAfter: 12 },
        character: { ...base, uppercase: true, indentLeft: 55.9, spaceBefore: 0 },
        parenthetical: { ...base, indentLeft: 40.6, indentRight: 61 },
        dialogue: { ...base, indentLeft: 25.4, indentRight: 38.1, spaceAfter: 12 },
        transition: { ...base, uppercase: true, align: 'right', spaceBefore: 0, spaceAfter: 12 },
        shotMeta: { ...base, fontSize: 10, color: '#555555', visible: false },
        shotPrompt: { ...base, fontSize: 10, color: '#333333', visible: false },
        note: { ...base, italic: true, color: '#555555', spaceAfter: 12 },
        pageBreak: { ...base },
    };
})();

const STORYBOARD_STYLES = (() => {
    const base = { ...DEFAULT_STYLE, fontFamily: 'Inter', fontSize: 10, lineHeight: 1.35 };
    return {
        title: { ...base, fontFamily: 'Oswald', fontSize: 26, uppercase: true, bold: true, spaceAfter: 10 },
        section: { ...base, fontFamily: 'Oswald', fontSize: 16, uppercase: true, color: '#b45309', spaceBefore: 10, spaceAfter: 6 },
        sceneHeading: { ...base, fontFamily: 'Oswald', fontSize: 15, uppercase: true, bold: true, spaceBefore: 14, spaceAfter: 6, color: '#111827' },
        action: { ...base, spaceAfter: 6 },
        character: { ...base, bold: true, uppercase: true, fontSize: 9, color: '#1d4ed8', spaceBefore: 2, spaceAfter: 0 },
        parenthetical: { ...base, italic: true, fontSize: 9, color: '#4b5563', spaceAfter: 0 },
        dialogue: { ...base, indentLeft: 6, spaceAfter: 6 },
        transition: { ...base, uppercase: true, align: 'right', fontSize: 9, color: '#6b7280', spaceAfter: 6 },
        shotMeta: { ...base, fontSize: 9, bold: true, color: '#b45309', uppercase: true, spaceBefore: 8, spaceAfter: 3 },
        shotPrompt: { ...base, fontFamily: 'Courier Prime', fontSize: 8.5, color: '#374151', highlight: '#f3f4f6', boxed: true, spaceAfter: 8 },
        note: { ...base, italic: true, color: '#6b7280', highlight: '#fef9c3', spaceAfter: 6 },
        pageBreak: { ...base },
    };
})();

const PROMPT_SHEET_STYLES = (() => {
    const base = { ...DEFAULT_STYLE, fontFamily: 'Inter', fontSize: 10, lineHeight: 1.3 };
    return {
        title: { ...base, fontSize: 20, bold: true, spaceAfter: 8 },
        section: { ...base, fontSize: 13, bold: true, color: '#6d28d9', spaceBefore: 8, spaceAfter: 4 },
        sceneHeading: { ...base, fontSize: 13, bold: true, uppercase: true, spaceBefore: 12, spaceAfter: 4, color: '#111827' },
        action: { ...base, spaceAfter: 4 },
        character: { ...base, bold: true, fontSize: 9, uppercase: true, spaceAfter: 0 },
        parenthetical: { ...base, italic: true, fontSize: 9, spaceAfter: 0 },
        dialogue: { ...base, fontSize: 9.5, indentLeft: 5, spaceAfter: 4 },
        transition: { ...base, fontSize: 9, align: 'right', uppercase: true, spaceAfter: 4 },
        shotMeta: { ...base, fontSize: 8.5, bold: true, color: '#6d28d9', uppercase: true, spaceBefore: 6, spaceAfter: 2 },
        shotPrompt: { ...base, fontFamily: 'Courier Prime', fontSize: 9, highlight: '#f5f3ff', boxed: true, spaceAfter: 6 },
        note: { ...base, italic: true, color: '#6b7280', spaceAfter: 4 },
        pageBreak: { ...base },
    };
})();

const inch = (n) => n * MM_PER_INCH;

export const PRESETS = {
    screenplay: {
        id: 'screenplay',
        label: 'Hollywood Screenplay',
        description: 'Courier 12pt, industry margins, numbered pages, (MORE)/(CONT\'D) dialogue breaks.',
        page: { size: 'Letter', orientation: 'portrait', margins: { top: inch(1), right: inch(1), bottom: inch(1), left: inch(1.5) } },
        pageNumbers: { show: true, position: 'top-right', format: '{n}.', skipFirst: true },
        titlePage: true,
        screenplayRules: true,
        styles: SCREENPLAY_STYLES,
    },
    storyboard: {
        id: 'storyboard',
        label: 'Storyboard',
        description: 'Landscape pages, shot details, prompts and reference frames side by side.',
        page: { size: 'A4', orientation: 'landscape', margins: { top: 12, right: 12, bottom: 14, left: 12 } },
        pageNumbers: { show: true, position: 'bottom-center', format: 'Page {n} of {total}', skipFirst: false },
        titlePage: false,
        screenplayRules: false,
        styles: STORYBOARD_STYLES,
    },
    promptSheet: {
        id: 'promptSheet',
        label: 'Prompt Sheet',
        description: 'Compact A4 list of every shot prompt with dialogue, ready for generation.',
        page: { size: 'A4', orientation: 'portrait', margins: { top: 15, right: 15, bottom: 15, left: 15 } },
        pageNumbers: { show: true, position: 'bottom-right', format: '{n}', skipFirst: false },
        titlePage: false,
        screenplayRules: false,
        styles: PROMPT_SHEET_STYLES,
    },
};

export const PRESET_IDS = Object.keys(PRESETS);

export function pageDimensions(page) {
    const size = PAGE_SIZES[page.size] || PAGE_SIZES.A4;
    const w = page.size === 'Custom' ? page.width : size.width;
    const h = page.size === 'Custom' ? page.height : size.height;
    return page.orientation === 'landscape' ? { width: Math.max(w, h), height: Math.min(w, h) } : { width: Math.min(w, h), height: Math.max(w, h) };
}

export function contentBox(page) {
    const { width, height } = pageDimensions(page);
    const m = page.margins;
    return { x: m.left, y: m.top, width: width - m.left - m.right, height: height - m.top - m.bottom };
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

export function createBlock(type, text = '', extra = {}) {
    return { id: uid('blk'), type, text, sourceRef: null, overrides: null, hidden: false, ...extra };
}

export function createImage(assetId, extra = {}) {
    return {
        id: uid('img'),
        assetId,
        anchor: 'free',
        page: 0,
        afterBlockId: null,
        x: 20, y: 20, w: 80, h: 50,
        rotation: 0,
        crop: { top: 0, right: 0, bottom: 0, left: 0 },
        fit: 'cover',
        opacity: 1,
        caption: '',
        border: false,
        zIndex: 1,
        naturalWidth: null,
        naturalHeight: null,
        ...extra,
    };
}

export function createDocument({ title = 'Untitled Document', presetId = 'screenplay', source = null, author = '' } = {}) {
    const preset = PRESETS[presetId] || PRESETS.screenplay;
    const now = Date.now();
    return {
        id: uid('doc'),
        version: 1,
        title,
        createdAt: now,
        updatedAt: now,
        presetId: preset.id,
        source: source ? { kind: source.kind, projectId: source.projectId } : null,
        page: {
            ...clone(preset.page),
            header: { show: false, text: '' },
            footer: { show: false, text: '' },
            pageNumbers: clone(preset.pageNumbers),
            screenplayRules: preset.screenplayRules,
        },
        titlePage: { show: preset.titlePage, title, credit: 'Written by', author, contact: '', draft: '' },
        styles: clone(preset.styles),
        brand: defaultBrand(),
        blocks: [],
        images: [],
    };
}

/** Ensure older saved documents still have a usable brand block. */
export function ensureDocumentBrand(doc) {
    if (!doc) return doc;
    return { ...doc, brand: normalizeBrand(doc.brand) };
}

/** Replaces page setup and styles with a preset, keeping content, images and per-block overrides. */
export function applyPreset(doc, presetId) {
    const preset = PRESETS[presetId];
    if (!preset) return doc;
    return {
        ...doc,
        presetId,
        page: {
            ...doc.page,
            ...clone(preset.page),
            pageNumbers: clone(preset.pageNumbers),
            screenplayRules: preset.screenplayRules,
        },
        titlePage: { ...doc.titlePage, show: preset.titlePage },
        styles: clone(preset.styles),
    };
}

export function resolveStyle(doc, block, scriptStyles = null) {
    const base = doc.styles?.[block.type] || DEFAULT_STYLE;
    let style = block.overrides ? { ...DEFAULT_STYLE, ...base, ...block.overrides } : { ...DEFAULT_STYLE, ...base };
    if (!scriptStyles || scriptStyles.highlightEnabled === false) return style;

    const typeColor = scriptStyles.typeColors && scriptStyles.typeColors[block.type];
    if (typeColor) style = { ...style, color: typeColor };

    const name = String(block.text || '').trim();
    if (block.type === 'character' && name) {
        const key = name.toUpperCase();
        const entry = scriptStyles.characters && scriptStyles.characters[key];
        if (entry && entry.color) style = { ...style, color: entry.color };
    }
    if (block.type === 'sceneHeading' && name) {
        const key = name.toUpperCase();
        // Prefer an exact location match; otherwise leave the type colour.
        const entry = scriptStyles.locations && (scriptStyles.locations[key]
            || Object.entries(scriptStyles.locations).find(([loc]) => key.includes(loc))?.[1]);
        if (entry && entry.color) style = { ...style, color: entry.color };
    }
    return style;
}

export function isBlockVisible(doc, block) {
    if (block.hidden) return false;
    const style = doc.styles?.[block.type];
    return style ? style.visible !== false : true;
}

export function refKey(ref) {
    if (!ref) return null;
    return [ref.kind, ref.projectId, ref.sceneId ?? '', ref.shotId ?? '', ref.list ?? '', ref.elementId ?? '', ref.field ?? ''].map(String).join('|');
}

/**
 * Reconciles document blocks with the current source blocks.
 * - linked blocks get the latest source text (they are the source's view);
 * - source blocks the document has never seen are inserted after their
 *   source predecessor (or appended);
 * - linked blocks whose source disappeared are kept and flagged `missing`.
 * Free (unlinked) blocks are never touched.
 */
export function syncBlocks(blocks, sourceBlocks) {
    const sourceByKey = new Map();
    sourceBlocks.forEach((sb, index) => sourceByKey.set(refKey(sb.sourceRef), { ...sb, index }));

    const known = new Set();
    let changed = 0;
    let missing = 0;
    const next = blocks.map(block => {
        const key = refKey(block.sourceRef);
        if (!key) return block;
        known.add(key);
        const src = sourceByKey.get(key);
        if (!src) {
            if (!block.missing) changed++;
            missing++;
            return block.missing ? block : { ...block, missing: true };
        }
        const readOnly = !!src.readOnly;
        if (block.text === src.text && !block.missing && !!block.readOnly === readOnly) return block;
        changed++;
        return { ...block, text: src.text, missing: false, readOnly };
    });

    let added = 0;
    sourceBlocks.forEach((sb, index) => {
        const key = refKey(sb.sourceRef);
        if (known.has(key)) return;
        known.add(key);
        let insertAt = next.length;
        for (let i = index - 1; i >= 0; i--) {
            const prevKey = refKey(sourceBlocks[i].sourceRef);
            const pos = next.findIndex(b => refKey(b.sourceRef) === prevKey);
            if (pos >= 0) { insertAt = pos + 1; break; }
        }
        if (insertAt === next.length && index === 0) {
            const firstLinked = next.findIndex(b => b.sourceRef);
            if (firstLinked >= 0) insertAt = firstLinked;
        }
        next.splice(insertAt, 0, createBlock(sb.type, sb.text, { sourceRef: sb.sourceRef, readOnly: !!sb.readOnly }));
        added++;
    });

    return { blocks: next, added, missing, changed };
}

export function blocksFromSource(sourceBlocks) {
    return sourceBlocks.map(sb => createBlock(sb.type, sb.text, { sourceRef: sb.sourceRef, readOnly: !!sb.readOnly }));
}

export function moveBlock(blocks, fromIndex, toIndex) {
    if (fromIndex === toIndex || fromIndex < 0 || fromIndex >= blocks.length) return blocks;
    const next = blocks.slice();
    const [item] = next.splice(fromIndex, 1);
    next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, item);
    return next;
}

export function documentSummary(doc) {
    return {
        id: doc.id,
        title: doc.title,
        presetId: doc.presetId,
        updatedAt: doc.updatedAt,
        source: doc.source,
        blockCount: doc.blocks.length,
        imageCount: doc.images.length,
    };
}
