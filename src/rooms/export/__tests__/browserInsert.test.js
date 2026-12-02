import { resolveBrowserInsert } from '../browserInsert';

const blocks = [
    { id: 'a1', type: 'action', text: 'Rain hits the roof.', readOnly: false },
    { id: 'c1', type: 'character', text: 'MARA', readOnly: false, sourceRef: { kind: 'pro' } },
    { id: 'ro', type: 'shotMeta', text: 'Wide', readOnly: true },
    { id: 'pb', type: 'pageBreak', text: '', readOnly: false }
];

describe('resolveBrowserInsert', () => {
    test('empty text does nothing', () => {
        expect(resolveBrowserInsert({ text: '  ' })).toEqual({ type: 'none' });
    });

    test('note mode always makes a note', () => {
        expect(resolveBrowserInsert({
            text: 'Hello',
            mode: 'note',
            blocks,
            selection: { kind: 'block', id: 'a1' }
        })).toEqual({ type: 'note', text: 'Hello' });
    });

    test('replace fills the selected editable block', () => {
        expect(resolveBrowserInsert({
            text: 'Revised line',
            mode: 'replace',
            blocks,
            selection: { kind: 'block', id: 'a1' }
        })).toEqual({ type: 'replace', blockId: 'a1', text: 'Revised line' });
    });

    test('append keeps the previous text', () => {
        expect(resolveBrowserInsert({
            text: 'She runs.',
            mode: 'append',
            blocks,
            selection: { kind: 'block', id: 'a1' }
        })).toEqual({ type: 'replace', blockId: 'a1', text: 'Rain hits the roof.\nShe runs.' });
    });

    test('below inserts after the selected block', () => {
        expect(resolveBrowserInsert({
            text: 'New beat',
            mode: 'below',
            blocks,
            selection: { kind: 'block', id: 'c1' }
        })).toEqual({ type: 'below', blockId: 'c1', text: 'New beat' });
    });

    test('falls back to a note when nothing editable is selected', () => {
        expect(resolveBrowserInsert({
            text: 'Loose note',
            mode: 'replace',
            blocks,
            selection: { kind: 'block', id: 'ro' }
        })).toEqual({ type: 'note', text: 'Loose note' });
        expect(resolveBrowserInsert({
            text: 'Loose note',
            mode: 'replace',
            blocks,
            selection: null
        })).toEqual({ type: 'note', text: 'Loose note' });
    });
});
