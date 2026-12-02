import { uid } from '../../core/ids';
import { documentSummary, ensureDocumentBrand } from './model';

const COLLECTION = 'documents';

export function listDocuments(store) {
    return store.getAll(COLLECTION)
        .map(documentSummary)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export function loadDocument(store, id) {
    const doc = store.get(COLLECTION, id);
    return doc ? ensureDocumentBrand(JSON.parse(JSON.stringify(doc))) : null;
}

export function saveDocument(store, doc, { origin = 'export-studio' } = {}) {
    const saved = { ...doc, updatedAt: Date.now() };
    store.put(COLLECTION, saved, { origin });
    return saved;
}

export function deleteDocument(store, id) {
    store.remove(COLLECTION, id);
}

export function duplicateDocument(store, id) {
    const doc = loadDocument(store, id);
    if (!doc) return null;
    const now = Date.now();
    const copy = { ...doc, id: uid('doc'), title: `${doc.title} (copy)`, createdAt: now, updatedAt: now };
    store.put(COLLECTION, copy, { origin: 'export-studio' });
    return copy;
}

export function documentsForSource(store, source) {
    if (!source) return [];
    return listDocuments(store).filter(d => d.source && d.source.kind === source.kind && String(d.source.projectId) === String(source.projectId));
}
