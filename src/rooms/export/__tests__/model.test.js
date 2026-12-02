import { applyPreset, blocksFromSource, contentBox, createBlock, createDocument, isBlockVisible, moveBlock, pageDimensions, refKey, resolveStyle, syncBlocks } from '../model';

const ref = (elementId, field = 'text') => ({ kind: 'pro', projectId: 'p1', sceneId: 's1', shotId: 'sh1', list: 'elements', elementId, field });

describe('export document model', () => {
    test('createDocument uses preset page setup and styles', () => {
        const doc = createDocument({ title: 'My Film', presetId: 'screenplay', source: { kind: 'pro', projectId: 'p1' } });
        expect(doc.page.size).toBe('Letter');
        expect(doc.page.margins.left).toBeCloseTo(38.1, 1);
        expect(doc.styles.dialogue.fontFamily).toBe('Courier Prime');
        expect(doc.titlePage.show).toBe(true);
        expect(doc.source).toEqual({ kind: 'pro', projectId: 'p1' });
    });

    test('landscape orientation swaps dimensions and content box honours margins', () => {
        const doc = createDocument({ presetId: 'storyboard' });
        const dims = pageDimensions(doc.page);
        expect(dims.width).toBe(297);
        expect(dims.height).toBe(210);
        const box = contentBox(doc.page);
        expect(box.width).toBe(297 - 24);
        expect(box.height).toBe(210 - 26);
    });

    test('applyPreset keeps blocks, images and per-block overrides', () => {
        let doc = createDocument({ presetId: 'screenplay' });
        doc.blocks = [createBlock('action', 'Hello', { overrides: { color: '#ff0000' } })];
        doc.images = [{ id: 'i1' }];
        doc = applyPreset(doc, 'storyboard');
        expect(doc.presetId).toBe('storyboard');
        expect(doc.blocks[0].overrides.color).toBe('#ff0000');
        expect(doc.images).toHaveLength(1);
        expect(resolveStyle(doc, doc.blocks[0]).fontFamily).toBe('Inter');
        expect(resolveStyle(doc, doc.blocks[0]).color).toBe('#ff0000');
    });

    test('resolveStyle applies shared script colours for characters and types', () => {
        const doc = createDocument({ presetId: 'screenplay' });
        const cue = createBlock('character', 'Maya');
        const styles = {
            highlightEnabled: true,
            parentheticalPlacement: 'below',
            typeColors: { action: '#22c55e' },
            characters: { MAYA: { color: '#f43f5e' } },
            locations: {},
        };
        expect(resolveStyle(doc, cue, styles).color).toBe('#f43f5e');
        expect(resolveStyle(doc, createBlock('action', 'Runs'), styles).color).toBe('#22c55e');
        expect(resolveStyle(doc, cue, { ...styles, highlightEnabled: false }).color).not.toBe('#f43f5e');
    });

    test('type visibility and block hidden flag', () => {
        const doc = createDocument({ presetId: 'screenplay' });
        expect(isBlockVisible(doc, createBlock('shotPrompt', 'x'))).toBe(false);
        expect(isBlockVisible(doc, createBlock('action', 'x'))).toBe(true);
        expect(isBlockVisible(doc, createBlock('action', 'x', { hidden: true }))).toBe(false);
    });

    test('syncBlocks refreshes text, inserts new source blocks in order and flags missing ones', () => {
        const source = [
            { type: 'action', text: 'A', sourceRef: ref('e1') },
            { type: 'action', text: 'B', sourceRef: ref('e2') },
        ];
        const free = createBlock('note', 'my note');
        let blocks = blocksFromSource(source);
        blocks.splice(1, 0, free);

        const updated = [
            { type: 'action', text: 'A edited', sourceRef: ref('e1') },
            { type: 'action', text: 'new', sourceRef: ref('e3') },
        ];
        const result = syncBlocks(blocks, updated);
        expect(result.added).toBe(1);
        expect(result.missing).toBe(1);
        const texts = result.blocks.map(b => b.text);
        expect(texts).toEqual(['A edited', 'new', 'my note', 'B']);
        expect(result.blocks[3].missing).toBe(true);
        expect(result.blocks[2]).toBe(free);
    });

    test('syncBlocks is a no-op when nothing changed', () => {
        const source = [{ type: 'action', text: 'A', sourceRef: ref('e1') }];
        const blocks = blocksFromSource(source);
        const result = syncBlocks(blocks, source);
        expect(result.changed).toBe(0);
        expect(result.blocks[0]).toBe(blocks[0]);
    });

    test('refKey is stable for numeric and string ids', () => {
        expect(refKey({ ...ref('e1'), sceneId: 5 })).toBe(refKey({ ...ref('e1'), sceneId: '5' }));
    });

    test('moveBlock reorders', () => {
        expect(moveBlock(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
        expect(moveBlock(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    });
});
