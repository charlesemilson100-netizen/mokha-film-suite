import { createMemoryBackend } from '../../../core/storeBackends';
import { createProjectStore } from '../../../core/projectStore';
import { ensureShotIds } from '../../../core/ids';
import { proScriptAdapter, shotsAdapter, writeBlockToSource, readSourceBlocks } from '../adapters';
import { blocksFromSource, syncBlocks } from '../model';

const storyProject = () => ({
    id: 'story1',
    title: 'Night Run',
    author: 'Ana',
    script: {
        scenes: [{
            id: 'scene1',
            label: 'Act One',
            shots: [{
                id: 'shot1',
                sceneHeading: 'EXT. ROOFTOP - NIGHT',
                elements: [
                    { id: 'el1', type: 'action', text: 'Rain hammers the roof.' },
                    { id: 'el2', type: 'dialogue', characterName: 'MAYA', parenthetical: 'whispering', dialogue: 'They found us.' },
                ],
                dialogueBlocks: [{ characterName: 'OLD', parenthetical: '', dialogue: 'legacy line' }],
            }],
        }],
    },
});

const shotProject = () => ensureShotIds([{
    id: 'proj1',
    name: 'Promo',
    scenes: [{ id: 111, name: 'Opening', shots: [
        { subject: 'A drone rises over the city', selections: { shotType: 'Wide', lens: '24mm', duration: '5' }, dialogues: [{ character: 'NARRATOR', text: 'It began here.' }], customPromptOverride: null },
        { subject: 'Close on her eyes', selections: {}, dialogues: [], customPromptOverride: 'Override prompt' },
    ] }],
}])[0];

async function makeStore() {
    const store = createProjectStore({ backend: createMemoryBackend(), storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
    await store.init();
    return store;
}

describe('proScript adapter', () => {
    test('toBlocks maps headings, actions, dialogue parts and legacy dialogueBlocks', () => {
        const blocks = proScriptAdapter.toBlocks(storyProject());
        expect(blocks.map(b => [b.type, b.text])).toEqual([
            ['section', 'Act One'],
            ['sceneHeading', 'EXT. ROOFTOP - NIGHT'],
            ['action', 'Rain hammers the roof.'],
            ['character', 'MAYA'],
            ['parenthetical', 'whispering'],
            ['dialogue', 'They found us.'],
            ['character', 'OLD'],
            ['parenthetical', ''],
            ['dialogue', 'legacy line'],
        ]);
    });

    test('writeText updates the right field and readText reads it back', () => {
        const project = storyProject();
        const blocks = proScriptAdapter.toBlocks(project);
        const dialogue = blocks.find(b => b.type === 'dialogue');
        const next = proScriptAdapter.writeText(project, dialogue.sourceRef, 'They FOUND us!');
        expect(next.script.scenes[0].shots[0].elements[1].dialogue).toBe('They FOUND us!');
        expect(project.script.scenes[0].shots[0].elements[1].dialogue).toBe('They found us.');
        expect(proScriptAdapter.readText(next, dialogue.sourceRef)).toBe('They FOUND us!');

        const legacy = blocks.filter(b => b.type === 'character')[1];
        const next2 = proScriptAdapter.writeText(project, legacy.sourceRef, 'ELDER');
        expect(next2.script.scenes[0].shots[0].dialogueBlocks[0].characterName).toBe('ELDER');
    });

    test('writeText returns null for a broken reference', () => {
        const project = storyProject();
        expect(proScriptAdapter.writeText(project, { kind: 'pro', projectId: 'story1', sceneId: 'nope', shotId: null, field: 'label' }, 'x')).toBeNull();
    });
});

describe('shots adapter', () => {
    test('toBlocks yields scene, meta, subject, dialogue and prompt blocks', () => {
        const project = shotProject();
        const blocks = shotsAdapter.toBlocks(project, { compileShotPrompt: (s) => `COMPILED: ${s.subject}` });
        expect(blocks.map(b => b.type)).toEqual(['sceneHeading', 'shotMeta', 'action', 'character', 'dialogue', 'shotPrompt', 'shotMeta', 'action', 'shotPrompt']);
        expect(blocks[1].text).toBe('SHOT 1 · Wide · 24mm · 5s');
        expect(blocks[1].readOnly).toBe(true);
        expect(blocks[5].text).toBe('COMPILED: A drone rises over the city');
        expect(blocks[8].text).toBe('Override prompt');
    });

    test('refs survive shot reordering because they use uids', () => {
        const project = shotProject();
        const blocks = shotsAdapter.toBlocks(project);
        const subject2 = blocks[7];
        const reordered = { ...project, scenes: [{ ...project.scenes[0], shots: [...project.scenes[0].shots].reverse() }] };
        expect(shotsAdapter.readText(reordered, subject2.sourceRef)).toBe('Close on her eyes');
        const next = shotsAdapter.writeText(reordered, subject2.sourceRef, 'Extreme close on her eyes');
        expect(next.scenes[0].shots[0].subject).toBe('Extreme close on her eyes');
    });

    test('editing the prompt writes customPromptOverride; meta is read-only', () => {
        const project = shotProject();
        const blocks = shotsAdapter.toBlocks(project);
        const next = shotsAdapter.writeText(project, blocks[5].sourceRef, 'new prompt');
        expect(next.scenes[0].shots[0].customPromptOverride).toBe('new prompt');
        expect(shotsAdapter.writeText(project, blocks[1].sourceRef, 'x')).toBeNull();
    });
});

describe('two-way link through the store', () => {
    test('editing a document block updates the source project with export-studio origin, and sync picks up editor edits', async () => {
        const store = await makeStore();
        store.put('storyProjects', storyProject(), { origin: 'test' });
        const events = [];
        store.subscribe('storyProjects', e => events.push(e));

        const source = { kind: 'pro', projectId: 'story1' };
        let blocks = blocksFromSource(readSourceBlocks(store, source));
        const action = blocks.find(b => b.type === 'action');
        expect(writeBlockToSource(store, action, 'Thunder cracks.')).toBe(true);
        expect(events[0].origin).toBe('export-studio');
        expect(store.get('storyProjects', 'story1').script.scenes[0].shots[0].elements[0].text).toBe('Thunder cracks.');

        // Editor side change → document sync
        const p = JSON.parse(JSON.stringify(store.get('storyProjects', 'story1')));
        p.script.scenes[0].shots[0].elements.push({ id: 'el3', type: 'action', text: 'She jumps.' });
        store.put('storyProjects', p, { origin: 'pro-script-builder' });
        const result = syncBlocks(blocks, readSourceBlocks(store, source));
        expect(result.added).toBe(1);
        const texts = result.blocks.map(b => b.text);
        expect(texts).toContain('Thunder cracks.');
        expect(texts.indexOf('She jumps.')).toBe(texts.indexOf('They found us.') + 1);
    });
});
