import { createProjectStore, LEGACY_KEYS, MIGRATION_FLAG } from '../projectStore';
import { createMemoryBackend } from '../storeBackends';

const makeStorage = (initial = {}) => {
    const data = { ...initial };
    return {
        getItem: (k) => (k in data ? data[k] : null),
        setItem: (k, v) => { data[k] = String(v); },
        removeItem: (k) => { delete data[k]; },
        _data: data
    };
};

describe('projectStore', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    test('migrates legacy localStorage collections once and keeps the backup keys', async () => {
        const legacyProjects = [{ id: 'p1', name: 'One', scenes: [] }, { id: 'p2', name: 'Two', scenes: [] }];
        const legacyStory = [{ id: 'project-1', title: 'Story', script: { scenes: [] } }];
        const storage = makeStorage({
            [LEGACY_KEYS.projects]: JSON.stringify(legacyProjects),
            [LEGACY_KEYS.storyProjects]: JSON.stringify(legacyStory)
        });
        const backend = createMemoryBackend();
        const store = createProjectStore({ backend, storage });
        const result = await store.init();

        expect(result.migrated).toBe(true);
        expect(result.counts).toEqual({ projects: 2, storyProjects: 1 });
        expect(store.getAll('projects').map(p => p.id)).toEqual(['p1', 'p2']);
        expect(await backend.list('storyProjects')).toEqual(legacyStory);
        expect(storage.getItem(MIGRATION_FLAG)).toBeTruthy();
        expect(storage.getItem(LEGACY_KEYS.projects)).toBe(JSON.stringify(legacyProjects));

        const second = createProjectStore({ backend, storage });
        const again = await second.init();
        expect(again.migrated).toBe(false);
        expect(second.getAll('projects')).toHaveLength(2);
    });

    test('replaceAll writes only changed items, deletes removed ones and keeps order', async () => {
        const backend = createMemoryBackend({ projects: [{ id: 'a', v: 1 }, { id: 'b', v: 1 }] });
        const writeSpy = jest.spyOn(backend, 'write');
        const removeSpy = jest.spyOn(backend, 'remove');
        const store = createProjectStore({ backend, storage: makeStorage({ [MIGRATION_FLAG]: 'x' }) });
        await store.init();

        store.replaceAll('projects', [{ id: 'c', v: 1 }, { id: 'a', v: 2 }], { origin: 'test' });
        await store.flush();

        expect(writeSpy.mock.calls.map(c => c[1]).sort()).toEqual(['a', 'c']);
        expect(removeSpy.mock.calls.map(c => c[1])).toEqual(['b']);
        expect((await backend.list('projects')).map(p => p.id)).toEqual(['c', 'a']);
    });

    test('notifies subscribers with the origin of the change', async () => {
        const store = createProjectStore({ backend: createMemoryBackend(), storage: makeStorage({ [MIGRATION_FLAG]: 'x' }) });
        await store.init();
        const events = [];
        const off = store.subscribe('documents', (e) => events.push(e));
        store.put('documents', { id: 'd1', title: 'Doc' }, { origin: 'export-studio' });
        store.put('documents', { id: 'd1', title: 'Doc' }, { origin: 'export-studio' });
        store.update('documents', 'd1', (d) => ({ ...d, title: 'Renamed' }), { origin: 'editor' });
        off();
        store.remove('documents', 'd1', { origin: 'x' });
        expect(events.map(e => e.origin)).toEqual(['export-studio', 'editor']);
        expect(store.get('documents', 'd1')).toBeNull();
    });

    test('flushSync pushes pending writes and deletes through the synchronous path', async () => {
        const backend = createMemoryBackend({ projects: [{ id: 'gone' }] });
        const store = createProjectStore({ backend, storage: makeStorage({ [MIGRATION_FLAG]: 'x' }) });
        await store.init();
        store.put('projects', { id: 'kept', name: 'Kept' });
        store.remove('projects', 'gone');
        expect(store.pendingCount()).toBeGreaterThan(0);
        store.flushSync();
        expect(store.pendingCount()).toBe(0);
        expect((await backend.list('projects')).map(p => p.id)).toEqual(['kept']);
    });

    test('stores assets by content hash and reads them back', async () => {
        const store = createProjectStore({ backend: createMemoryBackend(), storage: makeStorage({ [MIGRATION_FLAG]: 'x' }) });
        await store.init();
        const dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
        const id1 = await store.putAsset(dataUrl);
        const id2 = await store.putAsset(dataUrl);
        expect(id1).toMatch(/^[0-9a-f]{40}\.png$/);
        expect(id2).toBe(id1);
        expect(await store.readAssetAsDataUrl(id1)).toBe(dataUrl);
    });
});
