// Document branding for Export Studio pages and PDF: backgrounds, frames,
// logo placements and first-page layouts. Painted by PageSheet so canvas = PDF.

export const LOGO_SIZES = {
    S: { pageMm: 12, titleMm: 18 },
    M: { pageMm: 18, titleMm: 28 },
    L: { pageMm: 28, titleMm: 42 },
};

export const LOGO_PLACEMENTS = ['top-left', 'top-center', 'top-right', 'title-above', 'title-below'];
export const TITLE_LAYOUTS = ['classic', 'logoTop', 'banner', 'minimal'];
export const FRAME_STYLES = ['thin', 'double', 'bold'];
export const BACKGROUND_MODES = ['none', 'solid', 'gradient'];

export function defaultBrand() {
    return {
        enabled: true,
        templateId: 'clean',
        background: { mode: 'none', color: '#ffffff', color2: '#f3f4f6', angle: 160 },
        frame: { show: false, style: 'thin', color: '#111827', insetMm: 8 },
        logo: {
            assetId: null,
            showOnTitle: true,
            showOnPages: false,
            placement: 'top-left',
            size: 'M',
        },
        titleLayout: 'classic',
    };
}

export function normalizeBrand(raw) {
    const base = defaultBrand();
    if (!raw || typeof raw !== 'object') return base;
    const bg = raw.background || {};
    const frame = raw.frame || {};
    const logo = raw.logo || {};
    const mode = BACKGROUND_MODES.includes(bg.mode) ? bg.mode : base.background.mode;
    const size = LOGO_SIZES[logo.size] ? logo.size : base.logo.size;
    const placement = LOGO_PLACEMENTS.includes(logo.placement) ? logo.placement : base.logo.placement;
    const titleLayout = TITLE_LAYOUTS.includes(raw.titleLayout) ? raw.titleLayout : base.titleLayout;
    const frameStyle = FRAME_STYLES.includes(frame.style) ? frame.style : base.frame.style;
    const inset = Number(frame.insetMm);
    return {
        enabled: raw.enabled !== false,
        templateId: typeof raw.templateId === 'string' && raw.templateId ? raw.templateId : base.templateId,
        background: {
            mode,
            color: String(bg.color || base.background.color),
            color2: String(bg.color2 || base.background.color2),
            angle: Number.isFinite(Number(bg.angle)) ? Number(bg.angle) : base.background.angle,
        },
        frame: {
            show: !!frame.show,
            style: frameStyle,
            color: String(frame.color || base.frame.color),
            insetMm: Number.isFinite(inset) ? Math.max(2, Math.min(30, inset)) : base.frame.insetMm,
        },
        logo: {
            assetId: logo.assetId || null,
            showOnTitle: logo.showOnTitle !== false,
            showOnPages: !!logo.showOnPages,
            placement,
            size,
        },
        titleLayout,
    };
}

export function logoSizeMm(size, { title = false } = {}) {
    const entry = LOGO_SIZES[size] || LOGO_SIZES.M;
    return title ? entry.titleMm : entry.pageMm;
}

export function hexLuma(color) {
    const m = String(color || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return 1;
    let hex = m[1];
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Title-page ink should flip light when the brand wash itself is dark. */
export function brandTitleUsesLightText(brand) {
    const b = normalizeBrand(brand);
    if (!b.enabled || b.background.mode === 'none') return false;
    return hexLuma(b.background.color) < 0.45;
}

/** CSS background for a page given brand settings. */
export function brandPageBackground(brand, { pageKind = 'content' } = {}) {
    const b = normalizeBrand(brand);
    if (!b.enabled || b.background.mode === 'none') return '#ffffff';
    // Dark washes are for title pages; story pages stay readable in black type.
    if (pageKind !== 'title' && hexLuma(b.background.color) < 0.45) return '#ffffff';
    if (b.background.mode === 'solid') return b.background.color || '#ffffff';
    const angle = b.background.angle || 160;
    return `linear-gradient(${angle}deg, ${b.background.color || '#ffffff'}, ${b.background.color2 || '#f3f4f6'})`;
}

/** Absolute mm rect for a content-page logo. */
export function contentLogoRect(brand, layoutWidth, layoutHeight, margins) {
    const b = normalizeBrand(brand);
    if (!b.enabled || !b.logo.assetId || !b.logo.showOnPages) return null;
    const side = logoSizeMm(b.logo.size, { title: false });
    const m = margins || { top: 15, right: 15, bottom: 15, left: 15 };
    const gap = 4;
    const top = Math.max(2, (m.top - side) / 2);
    let left = m.left;
    const placement = b.logo.placement.startsWith('top-') ? b.logo.placement : 'top-left';
    if (placement === 'top-center') left = (layoutWidth - side) / 2;
    else if (placement === 'top-right') left = layoutWidth - m.right - side;
    return { x: left, y: Math.max(2, top), w: side, h: side, placement };
}

/** Absolute mm rect for a title-page logo. */
export function titleLogoRect(brand, layoutWidth, layoutHeight, titleLayout) {
    const b = normalizeBrand(brand);
    if (!b.enabled || !b.logo.assetId || !b.logo.showOnTitle) return null;
    const layout = titleLayout || b.titleLayout;
    const side = logoSizeMm(b.logo.size, { title: true });
    const centerX = (layoutWidth - side) / 2;
    if (layout === 'logoTop' || b.logo.placement === 'title-above' || layout === 'banner') {
        const y = layout === 'banner' ? 18 : layoutHeight * 0.18;
        return { x: centerX, y, w: side, h: side };
    }
    if (b.logo.placement === 'title-below' || layout === 'minimal') {
        return { x: centerX, y: layoutHeight * 0.58, w: side, h: side };
    }
    // classic + top-* placements: top corner or center above title block
    if (b.logo.placement === 'top-left') return { x: 25, y: 20, w: side, h: side };
    if (b.logo.placement === 'top-right') return { x: layoutWidth - 25 - side, y: 20, w: side, h: side };
    return { x: centerX, y: layoutHeight * 0.18, w: side, h: side };
}

export const BRAND_TEMPLATES = [
    {
        id: 'clean',
        label: 'Clean',
        swatch: ['#ffffff', '#e5e7eb'],
        description: 'White pages, no frame — classic delivery.',
        brand: {
            templateId: 'clean',
            background: { mode: 'none', color: '#ffffff', color2: '#f3f4f6', angle: 160 },
            frame: { show: false, style: 'thin', color: '#111827', insetMm: 8 },
            logo: { showOnTitle: true, showOnPages: false, placement: 'top-left', size: 'M' },
            titleLayout: 'classic',
        },
    },
    {
        id: 'studio-bar',
        label: 'Studio bar',
        swatch: ['#0f172a', '#f8fafc'],
        description: 'Soft slate wash with a bold corner logo.',
        brand: {
            templateId: 'studio-bar',
            background: { mode: 'gradient', color: '#f8fafc', color2: '#e2e8f0', angle: 180 },
            frame: { show: false, style: 'thin', color: '#0f172a', insetMm: 8 },
            logo: { showOnTitle: true, showOnPages: true, placement: 'top-left', size: 'S' },
            titleLayout: 'logoTop',
        },
    },
    {
        id: 'gradient-wash',
        label: 'Gradient wash',
        swatch: ['#fff7ed', '#ffedd5'],
        description: 'Warm paper gradient for pitch decks.',
        brand: {
            templateId: 'gradient-wash',
            background: { mode: 'gradient', color: '#fffbeb', color2: '#ffedd5', angle: 135 },
            frame: { show: false, style: 'thin', color: '#9a3412', insetMm: 10 },
            logo: { showOnTitle: true, showOnPages: false, placement: 'title-above', size: 'L' },
            titleLayout: 'logoTop',
        },
    },
    {
        id: 'framed-classic',
        label: 'Framed classic',
        swatch: ['#ffffff', '#111827'],
        description: 'Double frame around every page.',
        brand: {
            templateId: 'framed-classic',
            background: { mode: 'solid', color: '#ffffff', color2: '#f3f4f6', angle: 160 },
            frame: { show: true, style: 'double', color: '#111827', insetMm: 10 },
            logo: { showOnTitle: true, showOnPages: true, placement: 'top-right', size: 'S' },
            titleLayout: 'classic',
        },
    },
    {
        id: 'bold-poster',
        label: 'Bold poster',
        swatch: ['#111827', '#f43f5e'],
        description: 'Dark wash title layout with a large centered logo.',
        brand: {
            templateId: 'bold-poster',
            background: { mode: 'gradient', color: '#0f172a', color2: '#1e293b', angle: 200 },
            frame: { show: true, style: 'bold', color: '#f43f5e', insetMm: 12 },
            logo: { showOnTitle: true, showOnPages: false, placement: 'title-above', size: 'L' },
            titleLayout: 'banner',
        },
    },
];

export function getBrandTemplate(id) {
    return BRAND_TEMPLATES.find((t) => t.id === id) || BRAND_TEMPLATES[0];
}

/** Apply a built-in brand template without wiping story text or images. */
export function applyBrandTemplate(doc, templateId) {
    const tpl = getBrandTemplate(templateId);
    const current = normalizeBrand(doc.brand);
    const next = normalizeBrand({
        ...tpl.brand,
        enabled: true,
        logo: { ...tpl.brand.logo, assetId: current.logo.assetId },
    });
    return { ...doc, brand: next };
}

export function patchBrand(doc, patch) {
    const current = normalizeBrand(doc.brand);
    const next = normalizeBrand({
        ...current,
        ...patch,
        background: { ...current.background, ...(patch.background || {}) },
        frame: { ...current.frame, ...(patch.frame || {}) },
        logo: { ...current.logo, ...(patch.logo || {}) },
    });
    return { ...doc, brand: next };
}
