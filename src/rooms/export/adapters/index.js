import { proScriptAdapter } from './proScript';
import { shotsAdapter } from './shots';

export const ADAPTERS = {
    [proScriptAdapter.kind]: proScriptAdapter,
    [shotsAdapter.kind]: shotsAdapter,
};

export const EXPORT_ORIGIN = 'export-studio';

export function getAdapter(kind) {
    return ADAPTERS[kind] || null;
}

export function getSourceProject(store, source) {
    if (!source) return null;
    const adapter = getAdapter(source.kind);
    if (!adapter) return null;
    return store.get(adapter.collection, source.projectId) || null;
}

export function readSourceBlocks(store, source, ctx) {
    const adapter = getAdapter(source?.kind);
    const project = getSourceProject(store, source);
    if (!adapter || !project) return null;
    return adapter.toBlocks(project, ctx);
}

/**
 * Writes edited text back to the block's source project through the store,
 * so the editor that owns the project (App or Pro Script Builder) receives a
 * change event and refreshes. Returns false when the link is read-only or broken.
 */
export function writeBlockToSource(store, block, text) {
    const r = block?.sourceRef;
    if (!r || block.readOnly) return false;
    const adapter = getAdapter(r.kind);
    if (!adapter) return false;
    const project = store.get(adapter.collection, r.projectId);
    if (!project) return false;
    const next = adapter.writeText(project, r, text);
    if (!next) return false;
    store.put(adapter.collection, next, { origin: EXPORT_ORIGIN });
    return true;
}

export { proScriptAdapter, shotsAdapter };
