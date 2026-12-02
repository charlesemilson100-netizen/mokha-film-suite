import { createBlock, createDocument, createImage } from '../model';
import { approxMeasure, layoutDocument, wrapText } from '../layout';

function screenplay(blocks, extra = {}) {
    const doc = createDocument({ presetId: 'screenplay' });
    doc.titlePage.show = false;
    doc.blocks = blocks;
    return { ...doc, ...extra };
}

const action = (n, words = 10) => createBlock('action', Array.from({ length: words }, (_, i) => `word${n}${i}`).join(' '));

describe('wrapText', () => {
    test('greedy wraps on spaces and keeps explicit newlines', () => {
        const style = { fontFamily: 'Courier Prime', fontSize: 12 };
        // Courier 12pt: 2.54mm per char → 25.4mm = 10 chars
        expect(wrapText('aaaa bbbb cccc', 25.4, style, approxMeasure)).toEqual(['aaaa bbbb', 'cccc']);
        expect(wrapText('one\ntwo', 100, style, approxMeasure)).toEqual(['one', 'two']);
        expect(wrapText('abcdefghijklmnop', 25.4, style, approxMeasure)).toEqual(['abcdefghij', 'klmnop']);
    });
});

describe('layoutDocument', () => {
    test('screenplay: 6 lines per inch and numbered pages skipping page 1', () => {
        const blocks = Array.from({ length: 80 }, (_, i) => action(i, 3));
        const layout = layoutDocument(screenplay(blocks));
        // 9in of content at 12pt with 12pt spacing after each action = 27 blocks per page
        expect(layout.pages.length).toBe(3);
        expect(layout.pages[0].numberText).toBe('');
        expect(layout.pages[1].numberText).toBe('2.');
        const firstPageLines = layout.pages[0].lines;
        expect(firstPageLines[1].y - firstPageLines[0].y).toBeCloseTo(25.4 / 6 * 2, 3);
    });

    test('scene heading is never left at the bottom of a page', () => {
        const filler = Array.from({ length: 26 }, (_, i) => action(i, 3));
        const heading = createBlock('sceneHeading', 'INT. LAB - NIGHT');
        const after = action(99, 30);
        const layout = layoutDocument(screenplay([...filler, heading, after]));
        const headingPage = layout.pages.findIndex(p => p.lines.some(l => l.blockId === heading.id));
        const afterPage = layout.pages.findIndex(p => p.lines.some(l => l.blockId === after.id));
        expect(headingPage).toBe(afterPage);
        expect(headingPage).toBe(1);
    });

    test('long dialogue splits with (MORE) and CHARACTER (CONT\'D)', () => {
        const filler = Array.from({ length: 20 }, (_, i) => action(i, 3));
        const cue = createBlock('character', 'Maya');
        const longDialogue = createBlock('dialogue', Array.from({ length: 120 }, (_, i) => `talk${i}`).join(' '));
        const layout = layoutDocument(screenplay([...filler, cue, longDialogue]));
        const page0 = layout.pages[0];
        const page1 = layout.pages[1];
        expect(page0.lines.some(l => l.marker === 'more' && l.text === '(MORE)')).toBe(true);
        expect(page1.lines[0].text).toBe("MAYA (CONT'D)");
        expect(page0.lines.filter(l => l.blockId === longDialogue.id && !l.marker).length).toBeGreaterThanOrEqual(2);
        expect(page1.lines.filter(l => l.blockId === longDialogue.id && !l.marker).length).toBeGreaterThanOrEqual(2);
    });

    test('character cue moves to the next page instead of being stranded', () => {
        const filler = Array.from({ length: 26 }, (_, i) => action(i, 3));
        const cue = createBlock('character', 'Maya');
        const dialogue = createBlock('dialogue', 'Short line that fits on two lines maybe across the column width here.');
        const layout = layoutDocument(screenplay([...filler, cue, dialogue]));
        const cuePage = layout.pages.findIndex(p => p.lines.some(l => l.blockId === cue.id));
        const dlgPage = layout.pages.findIndex(p => p.lines.some(l => l.blockId === dialogue.id));
        expect(cuePage).toBe(dlgPage);
    });

    test('parentheticals get wrapped in brackets and empty linked parentheticals are skipped', () => {
        const p1 = createBlock('parenthetical', 'quietly');
        const p2 = createBlock('parenthetical', '', { sourceRef: { kind: 'pro', projectId: 'x', sceneId: 1, field: 'parenthetical' } });
        const layout = layoutDocument(screenplay([createBlock('character', 'A'), p1, p2, createBlock('dialogue', 'Hi')]), {
            scriptStyles: { highlightEnabled: true, parentheticalPlacement: 'below', typeColors: {}, characters: {}, locations: {} },
        });
        expect(layout.pages[0].lines.find(l => l.blockId === p1.id).text).toBe('(quietly)');
        expect(layout.pages[0].lines.some(l => l.blockId === p2.id)).toBe(false);
    });

    test('beside placement merges character cue with the next parenthetical', () => {
        const cue = createBlock('character', 'Maya');
        const paren = createBlock('parenthetical', 'whispering');
        const dlg = createBlock('dialogue', 'Hello there.');
        const layout = layoutDocument(screenplay([cue, paren, dlg]), {
            scriptStyles: { highlightEnabled: true, parentheticalPlacement: 'beside', typeColors: {}, characters: {}, locations: {} },
        });
        const cueLine = layout.pages[0].lines.find(l => l.blockId === cue.id);
        expect(cueLine.text).toBe('MAYA  (whispering)');
        expect(layout.pages[0].lines.some(l => l.blockId === paren.id)).toBe(false);
    });

    test('script colours tint character cues when highlight is on', () => {
        const cue = createBlock('character', 'Maya');
        const layout = layoutDocument(screenplay([cue, createBlock('dialogue', 'Hi')]), {
            scriptStyles: {
                highlightEnabled: true,
                parentheticalPlacement: 'below',
                typeColors: {},
                characters: { MAYA: { color: '#f43f5e' } },
                locations: {},
            },
        });
        const cueLine = layout.pages[0].lines.find(l => l.blockId === cue.id);
        expect(cueLine.style.color).toBe('#f43f5e');
    });

    test('page breaks, title page and free images that reserve space', () => {
        const doc = createDocument({ presetId: 'promptSheet' });
        const a = action(1, 3);
        const b = action(2, 3);
        doc.blocks = [a, createBlock('pageBreak'), b];
        const img = createImage('abc.png', { page: 1, x: 15, y: 15, w: 100, h: 60, wrap: 'block' });
        doc.images = [img, createImage('def.png', { page: 3 })];
        const layout = layoutDocument(doc);
        expect(layout.pages.length).toBe(4);
        const lineB = layout.pages[1].lines.find(l => l.blockId === b.id);
        expect(lineB.y).toBeGreaterThanOrEqual(15 + 60);
        expect(layout.pages[1].images[0].image.id).toBe(img.id);

        doc.titlePage.show = true;
        const withTitle = layoutDocument(doc);
        expect(withTitle.pages[0].kind).toBe('title');
        expect(withTitle.pages[1].number).toBe(1);
    });

    test('inline images flow after their block and move to the next page when needed', () => {
        const doc = createDocument({ presetId: 'promptSheet' });
        const blocks = Array.from({ length: 40 }, (_, i) => action(i, 3));
        doc.blocks = blocks;
        const img = createImage('abc.png', { anchor: 'inline', afterBlockId: blocks[39].id, w: 120, h: 150 });
        doc.images = [img];
        const layout = layoutDocument(doc);
        const imgPage = layout.pages.find(p => p.images.some(i => i.image.id === img.id));
        expect(imgPage).toBeTruthy();
        const placed = imgPage.images[0];
        expect(placed.y + placed.h).toBeLessThanOrEqual(layout.height - doc.page.margins.bottom + 0.01);
    });
});
