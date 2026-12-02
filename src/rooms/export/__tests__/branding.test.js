import {
    applyBrandTemplate,
    brandPageBackground,
    contentLogoRect,
    defaultBrand,
    logoSizeMm,
    normalizeBrand,
    patchBrand,
    titleLogoRect,
} from '../branding';
import { createDocument } from '../model';
import { layoutDocument } from '../layout';

describe('export branding model', () => {
    test('createDocument starts with a clean brand pack', () => {
        const doc = createDocument({});
        expect(doc.brand).toEqual(defaultBrand());
        expect(doc.brand.templateId).toBe('clean');
        expect(doc.brand.logo.size).toBe('M');
    });

    test('normalizeBrand fills gaps and clamps inset', () => {
        expect(normalizeBrand(null).enabled).toBe(true);
        expect(normalizeBrand({ background: { mode: 'neon' } }).background.mode).toBe('none');
        expect(normalizeBrand({ logo: { size: 'XXL', placement: 'side' } }).logo).toMatchObject({ size: 'M', placement: 'top-left' });
        expect(normalizeBrand({ frame: { show: true, insetMm: 99 } }).frame.insetMm).toBe(30);
        expect(normalizeBrand({ frame: { insetMm: 0 } }).frame.insetMm).toBe(2);
    });

    test('logo size map grows for title pages', () => {
        expect(logoSizeMm('S')).toBe(12);
        expect(logoSizeMm('M')).toBe(18);
        expect(logoSizeMm('L')).toBe(28);
        expect(logoSizeMm('S', { title: true })).toBe(18);
        expect(logoSizeMm('L', { title: true })).toBe(42);
    });

    test('templates keep the existing logo asset and never wipe story text', () => {
        const doc = createDocument({ title: 'Keep me' });
        doc.blocks = [{ id: 'b1', type: 'action', text: 'Stay' }];
        doc.brand = normalizeBrand({ logo: { assetId: 'logo-1' } });
        const next = applyBrandTemplate(doc, 'framed-classic');
        expect(next.title).toBe('Keep me');
        expect(next.blocks[0].text).toBe('Stay');
        expect(next.brand.templateId).toBe('framed-classic');
        expect(next.brand.frame.show).toBe(true);
        expect(next.brand.logo.assetId).toBe('logo-1');
    });

    test('patchBrand deep-merges background, frame and logo', () => {
        const doc = createDocument({});
        const next = patchBrand(doc, { background: { mode: 'solid', color: '#ffe4e6' }, logo: { size: 'L' } });
        expect(next.brand.background).toMatchObject({ mode: 'solid', color: '#ffe4e6', color2: '#f3f4f6' });
        expect(next.brand.logo.size).toBe('L');
        expect(next.brand.logo.placement).toBe('top-left');
    });

    test('content pages refuse dark washes; title pages keep them', () => {
        const dark = normalizeBrand({ background: { mode: 'solid', color: '#0f172a' } });
        expect(brandPageBackground(dark, { pageKind: 'content' })).toBe('#ffffff');
        expect(brandPageBackground(dark, { pageKind: 'title' })).toBe('#0f172a');
        const wash = normalizeBrand({ background: { mode: 'gradient', color: '#fffbeb', color2: '#ffedd5', angle: 135 } });
        expect(brandPageBackground(wash, { pageKind: 'content' })).toContain('linear-gradient(135deg');
    });

    test('logo rects are square and honour placement', () => {
        const brand = normalizeBrand({
            logo: { assetId: 'a1', showOnPages: true, showOnTitle: true, placement: 'top-right', size: 'S' },
        });
        const page = contentLogoRect(brand, 210, 297, { top: 20, right: 20, bottom: 20, left: 20 });
        expect(page.w).toBe(page.h);
        expect(page.w).toBe(12);
        expect(page.x).toBeCloseTo(210 - 20 - 12, 5);

        const title = titleLogoRect(
            normalizeBrand({ logo: { assetId: 'a1', showOnTitle: true, placement: 'title-above', size: 'M' }, titleLayout: 'logoTop' }),
            210,
            297,
            'logoTop',
        );
        expect(title.w).toBe(title.h);
        expect(title.w).toBe(28);
        expect(title.x).toBeCloseTo((210 - 28) / 2, 5);
    });
});

describe('branded title layout', () => {
    test('logoTop reserves space so the title sits below the logo slot', () => {
        const doc = createDocument({ title: 'Branded', author: 'A' });
        doc.titlePage = { ...doc.titlePage, show: true, title: 'Branded', credit: 'by', author: 'A' };
        doc.brand = normalizeBrand({
            titleLayout: 'logoTop',
            logo: { assetId: 'logo-x', showOnTitle: true, placement: 'title-above', size: 'L' },
        });
        const layout = layoutDocument(doc);
        const titlePage = layout.pages[0];
        expect(titlePage.kind).toBe('title');
        expect(titlePage.brandLogo).toMatchObject({ w: 42, h: 42 });
        const titleLine = titlePage.lines.find((l) => l.text === 'Branded' || l.text === 'BRANDED');
        expect(titleLine).toBeTruthy();
        expect(titleLine.y).toBeGreaterThanOrEqual(titlePage.brandLogo.y + titlePage.brandLogo.h);
    });

    test('framed template still lays out story pages', () => {
        const doc = applyBrandTemplate(createDocument({ presetId: 'screenplay' }), 'framed-classic');
        doc.titlePage.show = false;
        doc.blocks = Array.from({ length: 5 }, (_, i) => ({
            id: `b${i}`,
            type: 'action',
            text: `Line ${i} with enough words to wrap a little bit.`,
            overrides: {},
            hidden: false,
            sourceRef: null,
            readOnly: false,
            missing: false,
        }));
        const layout = layoutDocument(doc);
        expect(layout.pages.length).toBeGreaterThanOrEqual(1);
        expect(layout.pages[0].kind).toBe('content');
    });
});
