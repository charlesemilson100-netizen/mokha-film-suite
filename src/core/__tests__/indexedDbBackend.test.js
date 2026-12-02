/**
 * @jest-environment node
 */
// Jest 27's node environment leaves out a few web globals fake-indexeddb needs; borrow Node's own.
const vm = require('vm');
['DOMException', 'structuredClone', 'Blob'].forEach((name) => {
    if (typeof global[name] === 'undefined') global[name] = vm.runInThisContext(name);
});
const { IDBFactory } = require('fake-indexeddb');
const { createIndexedDbBackend } = require('../storeBackends');
const { COLLECTIONS, createProjectStore, MIGRATION_FLAG } = require('../projectStore');

const storage = () => {
    const data = { [MIGRATION_FLAG]: 'x' };
    return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; } };
};

test('IndexedDB backend round-trips items in their saved order', async () => {
    const idb = new IDBFactory();
    const backend = await createIndexedDbBackend(COLLECTIONS, idb);
    expect(backend.name).toBe('indexeddb');
    await backend.write('projects', 'b', { id: 'b', name: 'B' });
    await backend.write('projects', 'a', { id: 'a', name: 'A' });
    await backend.setOrder('projects', ['b', 'a']);
    expect((await backend.list('projects')).map(p => p.id)).toEqual(['b', 'a']);
    await backend.remove('projects', 'b');
    expect(await backend.list('projects')).toEqual([{ id: 'a', name: 'A' }]);
});

test('IndexedDB backend stores assets by content hash', async () => {
    const backend = await createIndexedDbBackend(COLLECTIONS, new IDBFactory());
    const bytes = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
    const id = await backend.putAsset(bytes, 'image/png');
    expect(id).toMatch(/^[0-9a-f]{40}\.png$/);
    expect(Array.from(await backend.readAsset(id))).toEqual(Array.from(bytes));
    await expect(backend.readAsset('0'.repeat(40) + '.png')).rejects.toThrow(/Asset not found/);
});

test('projectStore persists through IndexedDB and reloads in a new session', async () => {
    const idb = new IDBFactory();
    const first = createProjectStore({ backend: await createIndexedDbBackend(COLLECTIONS, idb), storage: storage() });
    await first.init();
    first.put('documents', { id: 'doc-1', title: 'Pilot' }, { origin: 'export-studio' });
    first.put('storyProjects', { id: 'story-1', title: 'Story' });
    await first.flush();

    const second = createProjectStore({ backend: await createIndexedDbBackend(COLLECTIONS, idb), storage: storage() });
    await second.init();
    expect(second.get('documents', 'doc-1')).toEqual({ id: 'doc-1', title: 'Pilot' });
    expect(second.getAll('storyProjects').map(p => p.id)).toEqual(['story-1']);
});
