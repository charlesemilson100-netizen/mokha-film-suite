import { createBlock, createDocument } from '../../rooms/export/model';
import { countNameHits, swapInExportDoc, swapInProScript, swapInShotsProject, swapNamesInText } from '../roleSwap';

describe('roleSwap', () => {
    test('swapNamesInText swaps both ways without collapsing', () => {
        expect(swapNamesInText('MAYA talks to JEAN about Maya', 'Maya', 'Jean')).toBe('JEAN talks to MAYA about Jean');
        expect(swapNamesInText('hello', 'Maya', 'Jean')).toBe('hello');
        expect(swapNamesInText('Maya', 'Maya', 'Maya')).toBe('Maya');
    });

    test('swapInExportDoc swaps character cues and dialogue mentions', () => {
        const doc = createDocument({ presetId: 'screenplay' });
        doc.titlePage.show = false;
        doc.blocks = [
            createBlock('character', 'MAYA'),
            createBlock('dialogue', 'Jean is late.'),
            createBlock('character', 'JEAN'),
            createBlock('dialogue', 'Maya called.'),
            createBlock('sceneHeading', 'INT. LAB - NIGHT'),
        ];
        const next = swapInExportDoc(doc, 'character', 'Maya', 'Jean');
        expect(next.blocks[0].text).toBe('JEAN');
        expect(next.blocks[1].text).toBe('Maya is late.');
        expect(next.blocks[2].text).toBe('MAYA');
        expect(next.blocks[3].text).toBe('Jean called.');
        expect(next.blocks[4].text).toBe('INT. LAB - NIGHT');
    });

    test('swapInExportDoc swaps locations in scene headings', () => {
        const doc = createDocument({ presetId: 'screenplay' });
        doc.blocks = [createBlock('sceneHeading', 'INT. LAB - NIGHT'), createBlock('action', 'They leave the Lab quietly.')];
        const next = swapInExportDoc(doc, 'location', 'Lab', 'Rooftop');
        expect(next.blocks[0].text).toMatch(/ROOFTOP/i);
        expect(next.blocks[1].text).toMatch(/Rooftop/i);
    });

    test('swapInProScript and swapInShotsProject rewrite dialogue speakers', () => {
        const script = {
            scenes: [{
                id: 's1',
                shots: [{
                    id: 'sh1',
                    elements: [
                        { type: 'dialogue', characterName: 'Maya', dialogue: 'Hi Jean' },
                        { type: 'dialogue', characterName: 'Jean', dialogue: 'Hi Maya' },
                    ],
                    dialogueBlocks: [
                        { character: 'Maya', dialogue: 'Again' },
                    ],
                }],
            }],
        };
        const swapped = swapInProScript(script, 'character', 'Maya', 'Jean');
        expect(swapped.scenes[0].shots[0].elements[0].characterName).toBe('Jean');
        expect(swapped.scenes[0].shots[0].elements[1].characterName).toBe('Maya');
        expect(swapped.scenes[0].shots[0].dialogueBlocks[0].character).toBe('Jean');

        const shots = {
            scenes: [{
                id: 'sc1',
                name: 'INT. LAB',
                shots: [{ dialogues: [{ character: 'Maya', text: 'Jean?' }], subject: 'Maya walks' }],
            }],
        };
        const shotSwap = swapInShotsProject(shots, 'character', 'Maya', 'Jean');
        expect(shotSwap.scenes[0].shots[0].dialogues[0].character).toBe('Jean');
        expect(shotSwap.scenes[0].shots[0].subject).toMatch(/Jean/);
        expect(countNameHits('Maya and Maya', 'Maya')).toBe(2);
    });
});
