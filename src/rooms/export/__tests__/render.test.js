/**
 * @jest-environment node
 */
import { strFromU8, unzipSync } from 'fflate';

import { createBlock, createDocument, createImage } from '../model';
import { layoutDocument } from '../layout';
import { renderText } from '../render/text';
import { renderFountain } from '../render/fountain';
import { renderMarkdown } from '../render/markdown';
import { buildDocx, docxBytes } from '../render/docx';
import { buildPrintHtml, collectPrintAssetIds } from '../render/pdf';

const unzip = (bytes) => {
    const files = unzipSync(bytes);
    return { names: Object.keys(files), read: (name) => strFromU8(files[name]) };
};

function screenplayDoc() {
    const doc = createDocument({ title: 'Night Run', presetId: 'screenplay', author: 'Ana' });
    doc.titlePage = { ...doc.titlePage, show: true, title: 'Night Run', author: 'Ana', contact: 'ana@example.com', draft: 'First Draft' };
    doc.blocks = [
        createBlock('sceneHeading', 'ext. rooftop - night'),
        createBlock('action', 'Rain hammers the roof. MAYA (30s) waits.'),
        createBlock('character', 'Maya'),
        createBlock('parenthetical', 'whispering'),
        createBlock('dialogue', 'They found us.'),
        createBlock('transition', 'cut to:'),
        createBlock('sceneHeading', 'Kitchen'),
        createBlock('note', 'Check the light.'),
        createBlock('pageBreak'),
        createBlock('action', 'THE END'),
    ];
    return doc;
}

describe('text renderer', () => {
    test('keeps screenplay columns (dialogue at 10, cue at 22)', () => {
        const txt = renderText(screenplayDoc());
        const lines = txt.split('\n');
        expect(lines.find(l => l.trim() === 'MAYA')).toBe(`${' '.repeat(22)}MAYA`);
        expect(lines.find(l => l.includes('They found us.'))).toBe(`${' '.repeat(10)}They found us.`);
        expect(lines.find(l => l.includes('(whispering)'))).toBe(`${' '.repeat(16)}(whispering)`);
        expect(lines.find(l => l.includes('CUT TO:')).trimStart()).toBe('CUT TO:');
        expect(lines.find(l => l.includes('CUT TO:')).length).toBe(60);
        expect(txt).toContain('EXT. ROOFTOP - NIGHT');
        expect(txt).toContain('\f');
        expect(lines.every(l => l.length <= 60)).toBe(true);
    });
});

describe('fountain renderer', () => {
    test('writes a valid fountain screenplay', () => {
        const out = renderFountain(screenplayDoc());
        expect(out.startsWith('Title: Night Run\nCredit: Written by\nAuthor: Ana\nDraft date: First Draft\nContact:\n    ana@example.com\n\n')).toBe(true);
        expect(out).toContain('EXT. ROOFTOP - NIGHT');
        expect(out).toContain('\n.KITCHEN\n');
        expect(out).toContain('\n\nMAYA\n(whispering)\nThey found us.\n');
        expect(out).toContain('\nCUT TO:\n');
        expect(out).toContain('[[Check the light.]]');
        expect(out).toContain('\n===\n');
        expect(out).toContain('\n!THE END\n');
    });
});

describe('markdown renderer', () => {
    test('maps structure to markdown and inlines images when a source is given', async () => {
        const doc = screenplayDoc();
        doc.images = [createImage('a.png', { anchor: 'inline', afterBlockId: doc.blocks[1].id, caption: 'Rooftop' })];
        const md = await renderMarkdown(doc, { imageSrc: async () => 'data:image/png;base64,AAAA' });
        expect(md).toContain('# Night Run');
        expect(md).toContain('### EXT. ROOFTOP - NIGHT');
        expect(md).toContain('**MAYA** *(whispering)*');
        expect(md).toContain('> They found us.');
        expect(md).toContain('![Rooftop](data:image/png;base64,AAAA)');
        expect(md).toContain('> **Note:** Check the light.');
    });
});

describe('docx renderer', () => {
    test('produces a Word file with page setup, styles, numbering and images', async () => {
        const doc = screenplayDoc();
        doc.page.header = { show: true, text: 'NIGHT RUN — Blue' };
        doc.images = [
            createImage('a.png', { anchor: 'inline', afterBlockId: doc.blocks[1].id, w: 80, h: 45, caption: 'Rooftop' }),
            createImage('b.png', { page: 0, x: 30, y: 40, w: 50, h: 30 }),
        ];
        const layout = layoutDocument(doc);
        const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
        const document = await buildDocx(doc, layout, { prepareImage: async () => ({ bytes: png, mime: 'image/png' }) });
        const bytes = await docxBytes(document);
        const zip = unzip(bytes);
        const xml = zip.read('word/document.xml');
        expect(xml).toContain('They found us.');
        expect(xml).toContain('w:caps');
        expect(xml).toContain('Courier Prime');
        expect(xml).toMatch(/<w:pgSz w:w="12240" w:h="15840"/);
        expect(xml).toMatch(/w:left="2160"/);
        expect(xml).toContain('<w:titlePg/>');
        expect(xml).toContain('wp:anchor');
        expect(xml).toContain('wp:inline');
        expect(xml).toContain('<w:pageBreakBefore/>');
        const headerXml = zip.names.filter(f => /word\/header\d+\.xml/.test(f)).map(zip.read).join('');
        expect(headerXml).toContain('NIGHT RUN — Blue');
        expect(headerXml).toContain('PAGE');
        expect(zip.names.some(f => f.startsWith('word/media/'))).toBe(true);
    });

    test('landscape storyboard page size', async () => {
        const doc = createDocument({ presetId: 'storyboard' });
        doc.blocks = [createBlock('action', 'x')];
        const document = await buildDocx(doc, layoutDocument(doc), { prepareImage: async () => null });
        const xml = unzip(await docxBytes(document)).read('word/document.xml');
        expect(xml).toMatch(/<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/);
    });
});

describe('print html', () => {
    test('renders every page with physical units and the page size rule', () => {
        const doc = screenplayDoc();
        const layout = layoutDocument(doc);
        const html = buildPrintHtml(doc, layout, () => 'mokha-asset://asset/x.png');
        expect(html).toContain('@page { size: 215.9mm 279.4mm; margin: 0; }');
        expect((html.match(/class="page"/g) || []).length).toBe(layout.pages.length);
        expect(html).toContain('They found us.');
        expect(html).toContain('font-size:12pt');
    });

    test('collectPrintAssetIds includes brand logo alongside story images', () => {
        const doc = screenplayDoc();
        doc.images = [createImage('story-img', { page: 0, x: 10, y: 10, w: 40, h: 30 })];
        doc.brand = { ...doc.brand, logo: { ...(doc.brand?.logo || {}), assetId: 'brand-logo-9' } };
        const ids = collectPrintAssetIds(doc);
        expect(ids).toEqual(expect.arrayContaining(['story-img', 'brand-logo-9']));
        expect(ids).toHaveLength(2);
    });

    test('print html resolves brand logo through assetUrl', () => {
        const doc = screenplayDoc();
        doc.brand = {
            ...(doc.brand || {}),
            enabled: true,
            logo: { assetId: 'brand-logo-9', showOnTitle: true, showOnPages: false, placement: 'title-above', size: 'L' },
            titleLayout: 'logoTop',
        };
        const layout = layoutDocument(doc);
        const html = buildPrintHtml(doc, layout, (id) => (id === 'brand-logo-9' ? 'mokha-asset://logo.png' : ''));
        expect(html).toContain('mokha-asset://logo.png');
    });
});
