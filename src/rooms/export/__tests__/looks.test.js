import { createDocument, createBlock } from '../model';
import { applyLook, captureLook, documentStats, fitZoom, getDefaultAuthor, loadLooks, saveLooks, setDefaultAuthor, withCreditFooter } from '../looks';

const memoryStorage = () => {
    const data = new Map();
    return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)) };
};

describe('export looks', () => {
    test('a captured look restyles another document but keeps its content', () => {
        const source = createDocument({ presetId: 'storyboard' });
        source.page.margins.left = 33;
        source.styles.action.fontSize = 17;
        source.brand = {
            ...source.brand,
            templateId: 'framed-classic',
            frame: { ...source.brand.frame, show: true, style: 'double' },
            logo: { ...source.brand.logo, assetId: 'logo-42', size: 'L', showOnPages: true },
            titleLayout: 'banner',
        };
        const look = captureLook(source, '  Pitch deck  ');
        const target = createDocument({ presetId: 'screenplay', author: 'Someone' });
        target.blocks = [createBlock('action', 'Hello')];
        const result = applyLook(target, look);
        expect(look.name).toBe('Pitch deck');
        expect(result.page.margins.left).toBe(33);
        expect(result.styles.action.fontSize).toBe(17);
        expect(result.blocks).toBe(target.blocks);
        expect(result.titlePage.author).toBe('Someone');
        expect(result.brand.templateId).toBe('framed-classic');
        expect(result.brand.logo.assetId).toBe('logo-42');
        expect(result.brand.logo.size).toBe('L');
        expect(result.brand.titleLayout).toBe('banner');
        look.styles.action.fontSize = 99;
        look.brand.logo.assetId = 'mutated';
        expect(result.styles.action.fontSize).toBe(17);
        expect(result.brand.logo.assetId).toBe('logo-42');
    });

    test('older looks without brand still apply page and styles', () => {
        const look = captureLook(createDocument({ presetId: 'promptSheet' }), 'Legacy');
        delete look.brand;
        const doc = createDocument({ presetId: 'screenplay' });
        const before = doc.brand.templateId;
        const result = applyLook(doc, look);
        expect(result.presetId).toBe('promptSheet');
        expect(result.brand.templateId).toBe(before);
    });

    test('looks persist and survive corrupt storage', () => {
        const storage = memoryStorage();
        const look = captureLook(createDocument({ presetId: 'promptSheet' }), 'A');
        saveLooks([look], storage);
        expect(loadLooks(storage).map(l => l.id)).toEqual([look.id]);
        storage.setItem('mokha_export_looks', '{nope');
        expect(loadLooks(storage)).toEqual([]);
    });

    test('default author falls back to the app owner and can be cleared', () => {
        const storage = memoryStorage();
        expect(getDefaultAuthor(storage)).toBe('Charles Emilson');
        setDefaultAuthor('Someone Else', storage);
        expect(getDefaultAuthor(storage)).toBe('Someone Else');
        setDefaultAuthor('', storage);
        expect(getDefaultAuthor(storage)).toBe('');
    });

    test('credit footer turns the footer on with the brand line', () => {
        const doc = withCreditFooter(createDocument({}));
        expect(doc.page.footer).toEqual({ show: true, text: 'Made with MOKHA FILM Suite · Charles Emilson' });
    });

    test('stats count visible words and screen time only for screenplays', () => {
        const doc = createDocument({ presetId: 'screenplay' });
        doc.blocks = [createBlock('action', 'one two three'), { ...createBlock('action', 'hidden words'), hidden: true }];
        expect(documentStats(doc, 4)).toEqual({ words: 3, pages: 4, readMinutes: 1, screenMinutes: 4 });
        expect(documentStats({ ...doc, presetId: 'promptSheet' }, 4).screenMinutes).toBeNull();
    });

    test('fit zoom picks width or whole page and clamps', () => {
        const args = { pageWidthMm: 210, pageHeightMm: 297, baseScale: 96 / 25.4 };
        const wide = { width: 1280, height: 600 };
        expect(fitZoom({ ...args, viewport: wide, mode: 'width' })).toBeGreaterThan(fitZoom({ ...args, viewport: wide, mode: 'page' }));
        expect(fitZoom({ ...args, viewport: { width: 10, height: 10 }, mode: 'page' })).toBe(0.3);
        expect(fitZoom({ ...args, viewport: { width: 9000, height: 9000 }, mode: 'width' })).toBe(2.5);
    });
});
