import { BRAND } from '../../data/brand';
import { normalizeBrand } from './branding';
import { isBlockVisible } from './model';

const LOOKS_KEY = 'mokha_export_looks';
const AUTHOR_KEY = 'mokha_export_author';
const MAX_LOOKS = 24;

const clone = (value) => JSON.parse(JSON.stringify(value));

/** Everything that makes a document look the way it does, without its content. */
export function captureLook(doc, name) {
    const { size, orientation, width, height, margins, pageNumbers, header, footer, screenplayRules } = doc.page;
    return {
        id: `look-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: String(name || '').trim().slice(0, 40) || 'My look',
        createdAt: Date.now(),
        presetId: doc.presetId,
        page: clone({ size, orientation, width, height, margins, pageNumbers, header, footer, screenplayRules }),
        styles: clone(doc.styles),
        titlePageShow: !!doc.titlePage?.show,
        brand: clone(normalizeBrand(doc.brand)),
    };
}

/** Applies a saved look; the document's text, images, title page details and per-block overrides stay as they are. */
export function applyLook(doc, look) {
    if (!look || !look.page || !look.styles) return doc;
    const next = {
        ...doc,
        presetId: look.presetId || doc.presetId,
        page: { ...doc.page, ...clone(look.page) },
        styles: clone(look.styles),
        titlePage: { ...doc.titlePage, show: look.titlePageShow },
    };
    if (look.brand) next.brand = normalizeBrand(clone(look.brand));
    return next;
}

export function loadLooks(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
    if (!storage) return [];
    try {
        const parsed = JSON.parse(storage.getItem(LOOKS_KEY) || '[]');
        return Array.isArray(parsed) ? parsed.filter(l => l && l.id && l.page && l.styles) : [];
    } catch (_) {
        return [];
    }
}

export function saveLooks(looks, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
    if (!storage) return;
    storage.setItem(LOOKS_KEY, JSON.stringify(looks.slice(0, MAX_LOOKS)));
}

export function getDefaultAuthor(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
    const saved = storage ? storage.getItem(AUTHOR_KEY) : null;
    return saved === null || saved === undefined ? BRAND.owner : saved;
}

export function setDefaultAuthor(name, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
    if (storage) storage.setItem(AUTHOR_KEY, String(name || '').trim());
}

export function withCreditFooter(doc) {
    return { ...doc, page: { ...doc.page, footer: { show: true, text: BRAND.exportCredit } } };
}

export function documentStats(doc, pageCount) {
    const words = doc.blocks
        .filter(block => isBlockVisible(doc, block))
        .reduce((total, block) => total + (String(block.text || '').trim().match(/\S+/g) || []).length, 0);
    const readMinutes = Math.max(1, Math.round(words / 220));
    return {
        words,
        pages: pageCount,
        readMinutes,
        screenMinutes: doc.presetId === 'screenplay' ? pageCount : null,
    };
}

/** Largest zoom at which the page fits the viewport, never below the smallest or above the largest allowed zoom. */
export function fitZoom({ viewport, pageWidthMm, pageHeightMm, baseScale, mode, padding = { x: 80, y: 56 }, min = 0.3, max = 2.5 }) {
    const byWidth = (viewport.width - padding.x) / (pageWidthMm * baseScale);
    const byHeight = (viewport.height - padding.y) / (pageHeightMm * baseScale);
    const zoom = mode === 'width' ? byWidth : Math.min(byWidth, byHeight);
    if (!Number.isFinite(zoom)) return 1;
    return Math.round(Math.min(max, Math.max(min, zoom)) * 100) / 100;
}
