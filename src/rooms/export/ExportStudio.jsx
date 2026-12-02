import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { projectStore } from '../../core/projectStore';
import { appBus, BUS_EVENTS } from '../../core/appBus';
import { applyPreset, blocksFromSource, contentBox, createBlock, createDocument, createImage, moveBlock, PRESETS, syncBlocks } from './model';
import { createCanvasMeasurer, layoutDocument } from './layout';
import { EXPORT_ORIGIN, getAdapter, getSourceProject, readSourceBlocks, shotsAdapter, writeBlockToSource } from './adapters';
import { deleteDocument, documentsForSource, duplicateDocument, listDocuments, loadDocument, saveDocument } from './documents';
import { ensureStudioFonts } from './fontLoader';
import { useDocHistory } from './useDocHistory';
import { imageSize, useAssetUrls } from './useAssetUrls';
import { PageCanvas } from './PageCanvas';
import { OutlinePanel } from './OutlinePanel';
import { ImagesPanel } from './ImagesPanel';
import { Inspector } from './Inspector';
import { Library } from './Library';
import { EXPORT_FORMATS, exportDocument } from './render';
import { BlockMenu } from './BlockMenu';
import { EmojiPicker } from './EmojiPicker';
import { StudioGuide } from './StudioGuide';
import { CastPanel } from './CastPanel';
import { AI_TARGETS, getAiTarget, loadAiTemplates } from '../../core/aiBridge';
import { resolveBrowserInsert } from './browserInsert';
import { applyLook, captureLook, documentStats, fitZoom, getDefaultAuthor, loadLooks, saveLooks, setDefaultAuthor, withCreditFooter } from './looks';
import { useScriptStyles, paletteColorForName, setCharacterColor, setLocationColor } from '../../core/scriptStyles';
import { swapInExportDoc, swapInProScript, swapInShotsProject } from '../../core/roleSwap';
import { applyBrandTemplate, patchBrand } from './branding';
import { cropAvatarFile } from '../../core/avatarCrop';

const BASE_SCALE = 96 / 25.4;
const ZOOMS = [0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
const SOURCE_WRITE_DELAY = 350;

function defaultPresetFor(source) {
    if (!source) return 'promptSheet';
    return source.kind === 'pro' ? 'screenplay' : 'storyboard';
}

function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

export default function ExportStudio({ params = {}, onClose, context = {} }) {
    const store = projectStore;
    const contextRef = useRef(context);
    contextRef.current = context;
    const toast = useCallback((msg, type = 'info') => { if (contextRef.current.addToast) contextRef.current.addToast(msg, type); }, []);
    const adapterCtx = useMemo(() => ({ compileShotPrompt: (shot) => (contextRef.current.compileShotPrompt ? contextRef.current.compileShotPrompt(shot) : shot.subject) }), []);
    const globalCharacters = context.globalCharacters || [];
    const globalLocations = context.globalLocations || [];

    const history = useDocHistory(null);
    const { doc, commit, replace, reset } = history;
    const docRef = useRef(doc);
    docRef.current = doc;

    const [view, setView] = useState('loading');
    const [documents, setDocuments] = useState(() => listDocuments(store));
    const [selection, setSelection] = useState(null);
    const [editingBlockId, setEditingBlockId] = useState(null);
    const [scrollTarget, setScrollTarget] = useState(null);
    const [zoom, setZoom] = useState(() => Number(localStorage.getItem('mokha_export_zoom')) || 1);
    const [leftTab, setLeftTab] = useState('outline');
    const [fontsReady, setFontsReady] = useState(false);
    const [saveState, setSaveState] = useState('saved');
    const [currentPage, setCurrentPage] = useState(0);
    const [exporting, setExporting] = useState(null);
    const [exportMenu, setExportMenu] = useState(false);
    const [sourceVersion, setSourceVersion] = useState(0);
    const fitToRef = useRef(() => {});
    const [looks, setLooks] = useState(() => loadLooks());
    const [defaultAuthor, setDefaultAuthorState] = useState(() => getDefaultAuthor());

    const scale = BASE_SCALE * zoom;
    useEffect(() => { localStorage.setItem('mokha_export_zoom', String(zoom)); }, [zoom]);

    useEffect(() => {
        let alive = true;
        ensureStudioFonts().then(() => { if (alive) setFontsReady(true); });
        return () => { alive = false; };
    }, []);

    const scriptStyles = useScriptStyles();
    const measure = useMemo(() => createCanvasMeasurer(), [fontsReady]);
    const layout = useMemo(() => (doc ? layoutDocument(doc, { measure, scriptStyles }) : null), [doc, measure, scriptStyles]);
    const assetIds = useMemo(() => {
        if (!doc) return [];
        const ids = doc.images.map(i => i.assetId);
        if (doc.brand?.logo?.assetId) ids.push(doc.brand.logo.assetId);
        return Array.from(new Set(ids.filter(Boolean)));
    }, [doc]);
    const assetUrl = useAssetUrls(store, assetIds);

    // ── Source link ──────────────────────────────────────────────────────
    const sourceProject = useMemo(() => (doc?.source ? getSourceProject(store, doc.source) : null), [doc?.source, sourceVersion]);
    const sourceInfo = useMemo(() => {
        if (!doc?.source) return null;
        const adapter = getAdapter(doc.source.kind);
        return { label: adapter?.label || doc.source.kind, title: sourceProject ? adapter.title(sourceProject) : 'Missing project', broken: !sourceProject };
    }, [doc?.source, sourceProject]);

    const syncFromSource = useCallback((target, { announce = false } = {}) => {
        const current = target || docRef.current;
        if (!current?.source) return current;
        const sourceBlocks = readSourceBlocks(store, current.source, adapterCtx);
        if (!sourceBlocks) {
            if (announce) toast('The linked project no longer exists. The document keeps its last text.', 'warning');
            return current;
        }
        const result = syncBlocks(current.blocks, sourceBlocks);
        if (announce) {
            const parts = [];
            if (result.added) parts.push(`${result.added} new`);
            if (result.changed - result.missing > 0) parts.push(`${result.changed} updated`);
            if (result.missing) parts.push(`${result.missing} removed in editor`);
            toast(parts.length ? `Synced from editor: ${parts.join(', ')}` : 'Already up to date with the editor', 'success');
        }
        if (!result.added && !result.changed) return current;
        return { ...current, blocks: result.blocks };
    }, [store, adapterCtx, toast]);

    useEffect(() => {
        if (!doc?.source) return undefined;
        const adapter = getAdapter(doc.source.kind);
        if (!adapter) return undefined;
        const projectId = String(doc.source.projectId);
        return store.subscribe(adapter.collection, (event) => {
            if (event.origin === EXPORT_ORIGIN) return;
            const touched = (event.ids || []).includes(projectId) || (event.removed || []).includes(projectId) || (!event.ids?.length && !event.removed?.length);
            if (!touched) return;
            setSourceVersion(v => v + 1);
            replace(d => (d ? syncFromSource(d) : d));
        });
    }, [doc?.source?.kind, doc?.source?.projectId, store, replace, syncFromSource]);

    // ── Source write-back (debounced per block) ──────────────────────────
    const writeTimers = useRef(new Map());
    const flushWrite = useCallback((blockId) => {
        const entry = writeTimers.current.get(blockId);
        if (!entry) return;
        clearTimeout(entry.timer);
        writeTimers.current.delete(blockId);
        const ok = writeBlockToSource(store, entry.block, entry.text);
        if (!ok && !entry.block.readOnly) toast('Could not update the linked editor — the element may have been removed.', 'warning');
    }, [store, toast]);
    const scheduleWrite = useCallback((block, text) => {
        if (!block?.sourceRef || block.readOnly || block.missing) return;
        const prev = writeTimers.current.get(block.id);
        if (prev) clearTimeout(prev.timer);
        const timer = setTimeout(() => flushWrite(block.id), SOURCE_WRITE_DELAY);
        writeTimers.current.set(block.id, { timer, block, text });
    }, [flushWrite]);
    useEffect(() => () => { Array.from(writeTimers.current.keys()).forEach(flushWrite); }, [flushWrite]);

    // ── Open / create ────────────────────────────────────────────────────
    const lastSavedJson = useRef(null);
    const openDoc = useCallback((loaded) => {
        const synced = syncFromSource(loaded);
        lastSavedJson.current = JSON.stringify(loaded);
        reset(synced);
        setSelection(null);
        setEditingBlockId(null);
        setCurrentPage(0);
        setView('editor');
        setScrollTarget({ kind: 'page', page: 0, at: Date.now() });
    }, [reset, syncFromSource]);

    const insertShotFrames = useCallback(async (target, { silent = false } = {}) => {
        const current = target || docRef.current;
        if (!current?.source || current.source.kind !== 'shots') return current;
        const project = getSourceProject(store, current.source);
        if (!project) return current;
        const box = contentBox(current.page);
        const additions = [];
        for (const block of current.blocks) {
            if (block.type !== 'shotMeta' || !block.sourceRef) continue;
            if (current.images.some(img => img.anchor === 'inline' && img.afterBlockId === block.id)) continue;
            const src = shotsAdapter.referenceImages(project, block.sourceRef)[0];
            if (!src) continue;
            try {
                const assetId = await store.putAsset(src);
                const size = await imageSize(src);
                const w = Math.min(box.width * 0.45, 110);
                const h = Math.min(size ? (w * size.height) / size.width : w * 0.5625, box.height * 0.5);
                additions.push(createImage(assetId, { anchor: 'inline', afterBlockId: block.id, x: 0, w: size ? Math.min(w, (h * size.width) / size.height) : w, h, fit: 'cover', naturalWidth: size?.width, naturalHeight: size?.height }));
            } catch (e) {
                console.warn('[ExportStudio] could not import reference image', e);
            }
        }
        if (!silent) toast(additions.length ? `Inserted ${additions.length} reference frame${additions.length > 1 ? 's' : ''}` : 'No new shot reference images found', additions.length ? 'success' : 'info');
        return additions.length ? { ...current, images: [...current.images, ...additions] } : current;
    }, [store, toast]);

    const createDoc = useCallback(async ({ source = null, presetId } = {}) => {
        const preset = presetId || defaultPresetFor(source);
        let doc0;
        if (source) {
            const adapter = getAdapter(source.kind);
            const project = getSourceProject(store, source);
            if (!adapter || !project) { toast('That project could not be found.', 'error'); return null; }
            doc0 = createDocument({ title: adapter.title(project), presetId: preset, source, author: adapter.author(project) || getDefaultAuthor() });
            doc0.blocks = blocksFromSource(adapter.toBlocks(project, adapterCtx));
            if (source.kind === 'shots') doc0.blocks.unshift(createBlock('title', adapter.title(project)));
            if (source.kind === 'shots' && preset === 'storyboard') doc0 = await insertShotFrames(doc0, { silent: true });
        } else {
            doc0 = createDocument({ title: 'Untitled Document', presetId: preset, author: getDefaultAuthor() });
            doc0.blocks = [createBlock('title', 'Untitled Document'), createBlock('action', '')];
        }
        const saved = saveDocument(store, doc0);
        setDocuments(listDocuments(store));
        openDoc(saved);
        return saved;
    }, [store, adapterCtx, toast, insertShotFrames, openDoc]);

    const addNote = useCallback((text) => {
        if (!text) return;
        const note = createBlock('note', String(text));
        commit(d => {
            if (!d) return d;
            const sel = selection?.kind === 'block' ? d.blocks.findIndex(b => b.id === selection.id) : -1;
            const blocks = d.blocks.slice();
            blocks.splice(sel >= 0 ? sel + 1 : blocks.length, 0, note);
            return { ...d, blocks };
        });
        setSelection({ kind: 'block', id: note.id });
        setScrollTarget({ kind: 'block', id: note.id, at: Date.now() });
        toast('Added to the document as a note', 'success');
    }, [commit, selection, toast]);

    const initDone = useRef(false);
    useEffect(() => {
        if (initDone.current) return;
        initDone.current = true;
        (async () => {
            let opened = null;
            if (params.documentId) {
                opened = loadDocument(store, params.documentId);
                if (opened) openDoc(opened);
            } else if (params.source) {
                const existing = documentsForSource(store, params.source).filter(d => !params.presetId || d.presetId === params.presetId);
                if (existing.length && !params.forceNew) {
                    opened = loadDocument(store, existing[0].id);
                    openDoc(opened);
                } else {
                    opened = await createDoc({ source: params.source, presetId: params.presetId });
                }
            } else if (params.pendingNote) {
                const recent = listDocuments(store)[0];
                if (recent) { opened = loadDocument(store, recent.id); openDoc(opened); } else opened = await createDoc({});
            }
            if (!opened) setView('library');
            if (params.pendingNote && opened) setTimeout(() => addNote(params.pendingNote), 0);
        })();
    }, []);

    useEffect(() => appBus.on(BUS_EVENTS.ADD_EXPORT_NOTE, ({ text } = {}) => {
        if (docRef.current) addNote(text);
        else createDoc({}).then(() => setTimeout(() => addNote(text), 0));
    }), [addNote, createDoc]);

    const selectionRef = useRef(selection);
    selectionRef.current = selection;

    // ── Autosave ─────────────────────────────────────────────────────────
    useEffect(() => {
        if (!doc || view !== 'editor') return undefined;
        const json = JSON.stringify(doc);
        if (json === lastSavedJson.current) { setSaveState('saved'); return undefined; }
        setSaveState('unsaved');
        const timer = setTimeout(() => {
            saveDocument(store, doc);
            lastSavedJson.current = json;
            setSaveState('saved');
        }, 700);
        return () => clearTimeout(timer);
    }, [doc, view, store]);

    const saveNow = useCallback(() => {
        const current = docRef.current;
        if (!current) return;
        Array.from(writeTimers.current.keys()).forEach(flushWrite);
        saveDocument(store, current);
        lastSavedJson.current = JSON.stringify(current);
        setSaveState('saved');
        store.flush().catch(() => {});
    }, [store, flushWrite]);

    useEffect(() => () => {
        const current = docRef.current;
        if (current && JSON.stringify(current) !== lastSavedJson.current) saveDocument(store, current);
    }, [store]);

    // ── Editing ──────────────────────────────────────────────────────────
    const onDoc = useCallback((updater, coalesce) => commit(updater, { coalesce }), [commit]);

    const editText = useCallback((blockId, text) => {
        const block = docRef.current?.blocks.find(b => b.id === blockId);
        if (!block || block.readOnly) return;
        commit(d => ({ ...d, blocks: d.blocks.map(b => (b.id === blockId ? { ...b, text } : b)) }), { coalesce: `text-${blockId}` });
        scheduleWrite(block, text);
    }, [commit, scheduleWrite]);

    const startEdit = useCallback((blockId) => {
        const block = docRef.current?.blocks.find(b => b.id === blockId);
        if (!block) return;
        if (block.readOnly) { toast('Shot details come from the shot settings — change them in the editor.', 'info'); return; }
        setSelection({ kind: 'block', id: blockId });
        setEditingBlockId(blockId);
    }, [toast]);

    const stopEdit = useCallback(() => {
        if (editingBlockId) flushWrite(editingBlockId);
        setEditingBlockId(null);
    }, [editingBlockId, flushWrite]);

    // Undo/redo also rewinds linked text in the editor.
    const applyHistory = useCallback((fn) => {
        const before = docRef.current;
        fn();
        setTimeout(() => {
            const after = docRef.current;
            if (!before || !after) return;
            const prevText = new Map(before.blocks.map(b => [b.id, b.text]));
            after.blocks.forEach(b => {
                if (b.sourceRef && !b.readOnly && !b.missing && prevText.has(b.id) && prevText.get(b.id) !== b.text) writeBlockToSource(store, b, b.text);
            });
        }, 0);
    }, [store]);
    const undo = useCallback(() => applyHistory(history.undo), [applyHistory, history.undo]);
    const redo = useCallback(() => applyHistory(history.redo), [applyHistory, history.redo]);

    const selectFromList = useCallback((sel, scroll) => {
        setSelection(sel);
        if (scroll && sel) {
            if (sel.kind === 'block') setScrollTarget({ kind: 'block', id: sel.id, at: Date.now() });
            else {
                const img = docRef.current.images.find(i => i.id === sel.id);
                const pageIndex = layout?.pages.findIndex(p => p.images.some(pi => pi.image.id === sel.id));
                if (img && pageIndex >= 0) setScrollTarget({ kind: 'page', page: pageIndex, at: Date.now() });
            }
        }
    }, [layout]);

    const addBlock = useCallback((type) => {
        const block = createBlock(type, type === 'pageBreak' ? '' : '');
        commit(d => {
            const sel = selection?.kind === 'block' ? d.blocks.findIndex(b => b.id === selection.id) : -1;
            const blocks = d.blocks.slice();
            blocks.splice(sel >= 0 ? sel + 1 : blocks.length, 0, block);
            return { ...d, blocks };
        });
        setSelection({ kind: 'block', id: block.id });
        if (type !== 'pageBreak') setTimeout(() => { setEditingBlockId(block.id); setScrollTarget({ kind: 'block', id: block.id, at: Date.now() }); }, 30);
    }, [commit, selection]);

    const [blockMenu, setBlockMenu] = useState(null);
    const [emojiPicker, setEmojiPicker] = useState(null);
    const closeBlockMenu = useCallback(() => setBlockMenu(null), []);
    const openBlockMenu = useCallback((e, blockId) => {
        e.preventDefault();
        e.stopPropagation();
        if (editingBlockId && editingBlockId !== blockId) stopEdit();
        setSelection({ kind: 'block', id: blockId });
        setEmojiPicker(null);
        setBlockMenu({ x: e.clientX, y: e.clientY, blockId, templates: loadAiTemplates() });
    }, [editingBlockId, stopEdit]);

    const reorderBlocks = useCallback((from, to) => {
        commit(d => ({ ...d, blocks: moveBlock(d.blocks, from, to) }));
    }, [commit]);

    const createLibraryCharacter = useCallback((draft) => {
        const setChars = contextRef.current.setGlobalCharacters;
        if (!setChars) {
            toast('Character library is not available here', 'warning');
            return;
        }
        const name = String(draft.name || '').trim();
        if (!name) return;
        const color = draft.color || paletteColorForName(name);
        setChars((prev) => {
            if (prev.some((c) => String(c.name).toLowerCase() === name.toLowerCase())) return prev;
            return [...prev, { id: `char_${Date.now()}`, name, role: draft.role || '', appearance: draft.appearance || '', color, avatar: draft.avatar || '' }];
        });
        setCharacterColor(name, color);
        toast(`Added ${name} to the character library`, 'success');
    }, [toast]);

    const updateLibraryCharacter = useCallback((id, field, value) => {
        const setChars = contextRef.current.setGlobalCharacters;
        if (!setChars) return;
        setChars((prev) => prev.map((c) => {
            if (c.id !== id) return c;
            const next = { ...c, [field]: value };
            if (field === 'color') setCharacterColor(next.name, value);
            if (field === 'name' && c.color) setCharacterColor(value, c.color);
            return next;
        }));
    }, []);

    const createLibraryLocation = useCallback((draft) => {
        const setLocs = contextRef.current.setGlobalLocations;
        if (!setLocs) {
            toast('Location library is not available here', 'warning');
            return;
        }
        const name = String(draft.name || '').trim();
        if (!name) return;
        const color = draft.color || paletteColorForName(name);
        setLocs((prev) => {
            if (prev.some((l) => String(l.name).toLowerCase() === name.toLowerCase())) return prev;
            return [...prev, { id: `loc_${Date.now()}`, name, description: draft.description || '', color }];
        });
        setLocationColor(name, color);
        toast(`Added ${name} to the location library`, 'success');
    }, [toast]);

    const updateLibraryLocation = useCallback((id, field, value) => {
        const setLocs = contextRef.current.setGlobalLocations;
        if (!setLocs) return;
        setLocs((prev) => prev.map((l) => {
            if (l.id !== id) return l;
            const next = { ...l, [field]: value };
            if (field === 'color') setLocationColor(next.name, value);
            if (field === 'name' && l.color) setLocationColor(value, l.color);
            return next;
        }));
    }, []);

    const uploadBrandLogo = useCallback(async (file) => {
        if (!file) return;
        try {
            // Square-fit the logo for consistent sheet placement, then store as an asset.
            const cropped = await cropAvatarFile(file, { size: 512 });
            const res = await fetch(cropped);
            const blob = await res.blob();
            const assetId = await store.putAsset(new File([blob], 'brand-logo.jpg', { type: 'image/jpeg' }));
            commit((d) => patchBrand(d, { logo: { assetId } }));
            toast('Logo added to branding', 'success');
        } catch (e) {
            toast(e.message || 'Could not add logo', 'warning');
        }
    }, [store, commit, toast]);

    const applyRoleSwap = useCallback((kind, nameA, nameB) => {
        const a = String(nameA || '').trim();
        const b = String(nameB || '').trim();
        if (!a || !b || a.toUpperCase() === b.toUpperCase()) return;
        commit((d) => swapInExportDoc(d, kind, a, b));
        const source = docRef.current?.source;
        if (source) {
            const adapter = getAdapter(source.kind);
            const project = getSourceProject(store, source);
            if (adapter && project) {
                let next = project;
                if (source.kind === 'pro') next = { ...project, script: swapInProScript(project.script || project, kind, a, b) };
                else if (source.kind === 'shots') next = swapInShotsProject(project, kind, a, b);
                if (next && next !== project) store.put(adapter.collection, next, { origin: EXPORT_ORIGIN });
            }
        }
        toast(kind === 'location' ? `Swapped locations ${a} ↔ ${b}` : `Swapped roles ${a} ↔ ${b}`, 'success');
        setSourceVersion((v) => v + 1);
    }, [commit, store, toast]);

    const insertEmojiIntoBlock = useCallback((blockId, emoji) => {
        commit(d => ({
            ...d,
            blocks: d.blocks.map((b) => {
                if (b.id !== blockId || b.readOnly || b.type === 'pageBreak') return b;
                const text = String(b.text || '');
                const next = text ? `${text}${/\s$/.test(text) ? '' : ' '}${emoji}` : emoji;
                return { ...b, text: next };
            }),
        }));
        setSelection({ kind: 'block', id: blockId });
        toast('Emoji added', 'success');
    }, [commit, toast]);

    const insertBlockAfter = useCallback((afterId, type, text) => {
        const block = createBlock(type, text);
        commit(d => {
            const index = d.blocks.findIndex(b => b.id === afterId);
            const blocks = d.blocks.slice();
            blocks.splice(index >= 0 ? index + 1 : blocks.length, 0, block);
            return { ...d, blocks };
        });
        setSelection({ kind: 'block', id: block.id });
        setScrollTarget({ kind: 'block', id: block.id, at: Date.now() });
    }, [commit]);

    const applyBrowserText = useCallback(({ text, mode = 'replace' } = {}) => {
        if (!docRef.current) {
            createDoc({}).then(() => setTimeout(() => addNote(text), 0));
            return;
        }
        const plan = resolveBrowserInsert({
            text,
            mode,
            blocks: docRef.current.blocks,
            selection: selectionRef.current
        });
        if (plan.type === 'none') return;
        if (plan.type === 'note') {
            addNote(plan.text);
            toast('Added as a note — select a story line first to paste into it', 'info');
            return;
        }
        if (plan.type === 'below') {
            insertBlockAfter(plan.blockId, 'action', plan.text);
            toast('Inserted AI text below the selected line', 'success');
            return;
        }
        if (plan.type === 'replace') {
            editText(plan.blockId, plan.text);
            setSelection({ kind: 'block', id: plan.blockId });
            setScrollTarget({ kind: 'block', id: plan.blockId, at: Date.now() });
            toast(mode === 'append' ? 'Appended AI text to the selected line' : 'Pasted AI text into the selected line', 'success');
        }
    }, [addNote, createDoc, editText, insertBlockAfter, toast]);

    useEffect(() => appBus.on(BUS_EVENTS.APPLY_EXPORT_BROWSER_TEXT, applyBrowserText), [applyBrowserText]);

    const browserApi = typeof window !== 'undefined' && window.electronAPI ? window.electronAPI.browser : null;
    const openBrowser = useCallback((url, promptText) => {
        const open = contextRef.current.openStudioBrowser;
        if (!open) {
            toast('Studio Browser needs the desktop app', 'warning');
            return;
        }
        open(url, promptText);
    }, [toast]);

    const selectedBlockText = useCallback(() => {
        const sel = selectionRef.current;
        if (!sel || sel.kind !== 'block' || !docRef.current) return '';
        const block = docRef.current.blocks.find((b) => b.id === sel.id);
        return String((block && block.text) || '').trim();
    }, []);

    const sendSelectionToAI = useCallback((targetId) => {
        const text = selectedBlockText();
        const send = contextRef.current.sendTextToAI;
        if (!text) {
            openBrowser(getAiTarget(targetId).url);
            toast('Opened the browser — select a line to send its text next time', 'info');
            return;
        }
        if (send) send({ text, target: targetId, autoSend: true });
        else openBrowser(getAiTarget(targetId).url, text);
    }, [openBrowser, selectedBlockText, toast]);

    const insertLastReply = useCallback(async (mode = 'replace') => {
        if (!(browserApi && browserApi.readLastReply)) {
            toast('Open ChatGPT or Gemini in the Studio Browser first', 'warning');
            return;
        }
        const result = await browserApi.readLastReply({});
        if (result && result.success && result.text) applyBrowserText({ text: result.text, mode });
        else toast((result && result.error) || 'Open ChatGPT or Gemini in the Studio Browser first', 'warning');
    }, [browserApi, applyBrowserText, toast]);

    const handleBlockAction = useCallback(async (action, payload = {}) => {
        const block = docRef.current?.blocks.find(b => b.id === blockMenu?.blockId);
        if (!block) return;
        const text = String(block.text || '').trim();
        if (action === 'edit') startEdit(block.id);
        else if (action === 'copy') {
            try { await navigator.clipboard.writeText(text); toast('Copied', 'success'); } catch (_) { toast('Clipboard blocked — select the text and press Ctrl+C', 'warning'); }
        } else if (action === 'send') {
            const send = contextRef.current.sendTextToAI;
            if (send) send({ text, target: payload.target, templateId: payload.templateId, autoSend: payload.autoSend !== false });
        } else if (action === 'insert-reply') {
            setSelection({ kind: 'block', id: block.id });
            selectionRef.current = { kind: 'block', id: block.id };
            await insertLastReply('below');
        } else if (action === 'replace-reply') {
            setSelection({ kind: 'block', id: block.id });
            selectionRef.current = { kind: 'block', id: block.id };
            await insertLastReply('replace');
        } else if (action === 'open-browser') {
            openBrowser(payload.url || getAiTarget(payload.target).url, text || undefined);
        } else if (action === 'toggle-hidden') {
            commit(d => ({ ...d, blocks: d.blocks.map(b => (b.id === block.id ? { ...b, hidden: !b.hidden } : b)) }));
        } else if (action === 'delete') {
            commit(d => ({ ...d, blocks: d.blocks.filter(b => b.id !== block.id), images: d.images.map(img => (img.afterBlockId === block.id ? { ...img, anchor: 'free', afterBlockId: null, page: currentPage } : img)) }));
            setSelection(null);
        } else if (action === 'emoji') {
            setEmojiPicker({ x: blockMenu.x, y: blockMenu.y, blockId: block.id });
        } else if (action === 'duplicate') {
            const copy = createBlock(block.type, block.text, { overrides: block.overrides ? { ...block.overrides } : null });
            commit(d => {
                const index = d.blocks.findIndex(b => b.id === block.id);
                const blocks = d.blocks.slice();
                blocks.splice(index >= 0 ? index + 1 : blocks.length, 0, copy);
                return { ...d, blocks };
            });
            setSelection({ kind: 'block', id: copy.id });
            setScrollTarget({ kind: 'block', id: copy.id, at: Date.now() });
        } else if (action === 'move-up' || action === 'move-down') {
            const index = docRef.current.blocks.findIndex(b => b.id === block.id);
            if (index < 0) return;
            const to = action === 'move-up' ? index - 1 : index + 1;
            if (to < 0 || to >= docRef.current.blocks.length) return;
            reorderBlocks(index, to);
        }
    }, [blockMenu, startEdit, toast, insertLastReply, openBrowser, commit, currentPage, reorderBlocks]);

    const deleteBlock = useCallback((id) => {
        commit(d => ({ ...d, blocks: d.blocks.filter(b => b.id !== id), images: d.images.map(img => (img.afterBlockId === id ? { ...img, anchor: 'free', afterBlockId: null, page: currentPage } : img)) }));
        setSelection(null);
    }, [commit, currentPage]);

    // ── Images ───────────────────────────────────────────────────────────
    const placeImage = useCallback(async (input, { page = currentPage, x, y, caption = '' } = {}) => {
        try {
            const assetId = await store.putAsset(input);
            const url = typeof input === 'string' ? input : await store.assetUrl(assetId);
            const size = await imageSize(url);
            const current = docRef.current;
            const box = contentBox(current.page);
            const pageH = layout?.height || box.y * 2 + box.height;
            const pageW = layout?.width || box.x * 2 + box.width;
            let w = Math.min(box.width * 0.6, 120);
            let h = size ? (w * size.height) / size.width : w * 0.5625;
            if (h > box.height * 0.6) { h = box.height * 0.6; w = size ? (h * size.width) / size.height : h / 0.5625; }
            const px = x === undefined ? box.x + (box.width - w) / 2 : Math.min(Math.max(0, x - w / 2), pageW - w);
            const py = y === undefined ? box.y : Math.min(Math.max(0, y - h / 2), pageH - h);
            const img = createImage(assetId, { page, x: Math.round(px * 10) / 10, y: Math.round(py * 10) / 10, w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10, caption, wrap: 'block', naturalWidth: size?.width, naturalHeight: size?.height, zIndex: current.images.length });
            commit(d => ({ ...d, images: [...d.images, img] }));
            setSelection({ kind: 'image', id: img.id });
            return img;
        } catch (e) {
            console.error('[ExportStudio] image import failed', e);
            toast(`Could not add image: ${e.message || e}`, 'error');
            return null;
        }
    }, [store, commit, currentPage, layout, toast]);

    const addFiles = useCallback(async (files, page, x, y) => {
        let offset = 0;
        for (const file of files) {
            await placeImage(file, { page: page ?? currentPage, x: x !== undefined ? x + offset : undefined, y: y !== undefined ? y + offset : undefined });
            offset += 8;
        }
    }, [placeImage, currentPage]);

    const changeImage = useCallback((id, patch, coalesce) => {
        commit(d => ({ ...d, images: d.images.map(img => (img.id === id ? { ...img, ...patch } : img)) }), { coalesce });
    }, [commit]);

    const replaceImage = useCallback(async (id, file) => {
        const assetId = await store.putAsset(file);
        const size = await imageSize(await store.assetUrl(assetId));
        commit(d => ({ ...d, images: d.images.map(img => {
            if (img.id !== id) return img;
            const h = size ? Math.round(((img.w * size.height) / size.width) * 10) / 10 : img.h;
            return { ...img, assetId, h, crop: { top: 0, right: 0, bottom: 0, left: 0 }, naturalWidth: size?.width, naturalHeight: size?.height };
        }) }));
        toast('Image replaced', 'success');
    }, [store, commit, toast]);

    const deleteImage = useCallback((id) => {
        commit(d => ({ ...d, images: d.images.filter(img => img.id !== id) }));
        setSelection(null);
    }, [commit]);

    const duplicateImage = useCallback((id) => {
        const src = docRef.current.images.find(i => i.id === id);
        if (!src) return;
        const { id: _ignored, ...rest } = src;
        const copy = createImage(src.assetId, { ...rest, x: (src.x || 0) + 6, y: (src.y || 0) + 6, zIndex: docRef.current.images.length });
        commit(d => ({ ...d, images: [...d.images, copy] }));
        setSelection({ kind: 'image', id: copy.id });
    }, [commit]);

    const arrangeImage = useCallback((id, dir) => {
        commit(d => {
            const sorted = d.images.slice().sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
            const index = sorted.findIndex(i => i.id === id);
            const swap = index + dir;
            if (index < 0 || swap < 0 || swap >= sorted.length) return d;
            [sorted[index], sorted[swap]] = [sorted[swap], sorted[index]];
            const z = new Map(sorted.map((img, i) => [img.id, i]));
            return { ...d, images: d.images.map(img => ({ ...img, zIndex: z.get(img.id) })) };
        });
    }, [commit]);

    const projectImages = useMemo(() => {
        const out = [];
        const collect = (project) => {
            let n = 0;
            (project?.scenes || []).forEach(scene => (scene.shots || []).forEach(shot => {
                n++;
                (shot.referenceImages || []).forEach((img, i) => {
                    const src = typeof img === 'string' ? img : img?.data;
                    if (src) out.push({ src, label: `${scene.name || 'Scene'} · Shot ${n}${i ? ` (${i + 1})` : ''}` });
                });
            }));
        };
        if (doc?.source?.kind === 'shots') collect(sourceProject);
        else collect((context.projects || []).find(p => p.id === context.activeProjectId));
        return out.slice(0, 120);
    }, [doc?.source?.kind, sourceProject, context.projects, context.activeProjectId]);

    // ── Export ───────────────────────────────────────────────────────────
    const runExport = useCallback(async (format) => {
        setExportMenu(false);
        if (!docRef.current || !layout) return;
        Array.from(writeTimers.current.keys()).forEach(flushWrite);
        saveNow();
        setExporting(format);
        try {
            const result = await exportDocument(format, { doc: docRef.current, layout, store, measure });
            if (result?.canceled) return;
            if (result?.success === false) throw new Error(result.error || 'Export failed');
            toast(result?.filePath ? `Exported ${result.filePath.split(/[\\/]/).pop()}` : `Exported ${EXPORT_FORMATS.find(f => f.id === format)?.label}`, 'success');
        } catch (e) {
            console.error('[ExportStudio] export failed', e);
            toast(`Export failed: ${e.message || e}`, 'error');
        } finally {
            setExporting(null);
        }
    }, [layout, store, measure, toast, saveNow, flushWrite]);

    // ── Keyboard & paste ─────────────────────────────────────────────────
    useEffect(() => {
        if (view !== 'editor') return undefined;
        const onKey = (e) => {
            const mod = e.ctrlKey || e.metaKey;
            const key = e.key.toLowerCase();
            if (mod && key === 's') { e.preventDefault(); saveNow(); toast('Saved', 'success'); return; }
            if (mod && key === 'p') { e.preventDefault(); runExport('pdf'); return; }
            if (mod && e.shiftKey && e.code === 'Digit9') { e.preventDefault(); fitToRef.current('width'); return; }
            if (mod && e.shiftKey && e.code === 'Digit0') { e.preventDefault(); fitToRef.current('page'); return; }
            if (isTypingTarget(document.activeElement)) return;
            if (mod && key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
            if ((mod && key === 'z' && e.shiftKey) || (mod && key === 'y')) { e.preventDefault(); redo(); return; }
            if (key === 'escape') { setSelection(null); return; }
            if (!selection) return;
            if (selection.kind === 'image') {
                if (key === 'delete' || key === 'backspace') { e.preventDefault(); deleteImage(selection.id); return; }
                if (mod && key === 'd') { e.preventDefault(); duplicateImage(selection.id); return; }
                const step = e.shiftKey ? 5 : 0.5;
                const nudges = { arrowleft: { x: -step }, arrowright: { x: step }, arrowup: { y: -step }, arrowdown: { y: step } };
                if (nudges[key]) {
                    e.preventDefault();
                    const img = docRef.current.images.find(i => i.id === selection.id);
                    if (!img) return;
                    const n = nudges[key];
                    changeImage(img.id, { x: Math.round(((img.x || 0) + (n.x || 0)) * 10) / 10, y: Math.round(((img.y || 0) + (n.y || 0)) * 10) / 10 }, `nudge-${img.id}`);
                }
            } else if (selection.kind === 'block') {
                if (key === 'enter') { e.preventDefault(); startEdit(selection.id); return; }
                if (key === 'delete') {
                    const block = docRef.current.blocks.find(b => b.id === selection.id);
                    if (block && (!block.sourceRef || block.missing)) { e.preventDefault(); deleteBlock(block.id); }
                }
                if (e.altKey && (key === 'arrowup' || key === 'arrowdown')) {
                    e.preventDefault();
                    const index = docRef.current.blocks.findIndex(b => b.id === selection.id);
                    const to = key === 'arrowup' ? index - 1 : index + 1;
                    if (index >= 0 && to >= 0 && to < docRef.current.blocks.length) reorderBlocks(index, to);
                    return;
                }
                if (e.altKey && (key === 'arrowleft' || key === 'arrowright')) {
                    e.preventDefault();
                    const step = e.shiftKey ? 5 : 1;
                    const delta = key === 'arrowleft' ? -step : step;
                    commit(d => ({
                        ...d,
                        blocks: d.blocks.map((b) => {
                            if (b.id !== selection.id) return b;
                            const base = (b.overrides && b.overrides.indentLeft != null)
                                ? b.overrides.indentLeft
                                : (d.styles?.[b.type]?.indentLeft || 0);
                            return { ...b, overrides: { ...(b.overrides || {}), indentLeft: Math.max(0, Math.round((base + delta) * 10) / 10) } };
                        }),
                    }), `indent-${selection.id}`);
                }
            }
        };
        const onPaste = (e) => {
            if (isTypingTarget(document.activeElement)) return;
            const files = Array.from(e.clipboardData?.files || []).filter(f => f.type.startsWith('image/'));
            if (!files.length) return;
            e.preventDefault();
            addFiles(files, currentPage);
        };
        window.addEventListener('keydown', onKey);
        window.addEventListener('paste', onPaste);
        return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('paste', onPaste); };
    }, [view, selection, saveNow, runExport, undo, redo, deleteImage, duplicateImage, changeImage, startEdit, deleteBlock, addFiles, currentPage, toast, reorderBlocks, commit]);

    // ── Render ───────────────────────────────────────────────────────────
    const close = () => { saveNow(); onClose && onClose(); };

    if (view === 'loading') {
        return <div className="flex-1 flex items-center justify-center bg-[#0b0d12] text-neutral-400 text-sm">Opening Export Studio…</div>;
    }

    if (view === 'library' || !doc) {
        return (
            <div className="flex-1 flex flex-col min-h-0 bg-[#0b0d12] text-neutral-100">
                <Library
                    store={store}
                    documents={documents}
                    onOpen={(id) => { const d = loadDocument(store, id); if (d) openDoc(d); }}
                    onCreate={createDoc}
                    onDuplicate={(id) => { duplicateDocument(store, id); setDocuments(listDocuments(store)); }}
                    onDelete={async (id) => {
                        const ok = contextRef.current.confirm ? await contextRef.current.confirm('Delete this document? Linked scripts and shots are not affected.', { confirmLabel: 'Delete' }) : window.confirm('Delete this document?');
                        if (!ok) return;
                        deleteDocument(store, id);
                        setDocuments(listDocuments(store));
                    }}
                    onClose={onClose}
                />
            </div>
        );
    }

    const contentPages = layout.pages.filter(p => p.kind === 'content').length;
    const stats = documentStats(doc, contentPages);

    const fitTo = (mode) => {
        const canvas = document.querySelector('[data-export-studio] [data-export-canvas]');
        if (!canvas) return;
        setZoom(fitZoom({ viewport: { width: canvas.clientWidth, height: canvas.clientHeight }, pageWidthMm: layout.width, pageHeightMm: layout.height, baseScale: BASE_SCALE, mode }));
    };
    fitToRef.current = fitTo;
    const persistLooks = (next) => { setLooks(next); saveLooks(next); };
    const saveLook = (name) => {
        persistLooks([captureLook(docRef.current, name), ...looks]);
        toast('Look saved ✓ Apply it to any document from the Page tab.', 'success');
    };
    const changeDefaultAuthor = (name) => { setDefaultAuthorState(name); setDefaultAuthor(name); };
    const currentPageLabel = currentPage === -1 ? 'the title page' : `page ${currentPage + 1}`;

    return (
        <div className="flex-1 flex flex-col min-h-0 bg-[#0b0d12] text-neutral-100" data-export-studio="true">
            <div className="h-12 shrink-0 flex items-center gap-2 px-3 border-b border-white/10 bg-[#11141b]">
                <button onClick={close} title="Back to the app (saves automatically)" className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold text-neutral-300 hover:bg-white/10"><Icon name="ArrowLeft" size={14} />Back</button>
                <button onClick={() => { saveNow(); setDocuments(listDocuments(store)); setView('library'); }} title="All documents" className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold text-neutral-300 hover:bg-white/10"><Icon name="Folder" size={14} />Documents</button>
                <div className="w-px h-6 bg-white/10 mx-1" />
                <Icon name="FileDown" size={16} className="text-emerald-400" />
                <input value={doc.title} onChange={(e) => onDoc(d => ({ ...d, title: e.target.value }), 'doc-title')} className="bg-transparent text-sm font-bold text-white outline-none border-b border-transparent focus:border-primary min-w-[120px] max-w-[320px]" data-export-title="true" />
                <span className={`text-[10px] font-semibold ${saveState === 'saved' ? 'text-emerald-500/80' : 'text-amber-400'}`}>{saveState === 'saved' ? 'Saved' : 'Saving…'}</span>
                <div className="flex-1" />
                <div className="flex items-center gap-0.5">
                    <button onClick={undo} disabled={!history.canUndo} title="Undo (Ctrl+Z)" className="p-1.5 rounded-md text-neutral-300 hover:bg-white/10 disabled:opacity-30"><Icon name="Undo" size={15} /></button>
                    <button onClick={redo} disabled={!history.canRedo} title="Redo (Ctrl+Shift+Z)" className="p-1.5 rounded-md text-neutral-300 hover:bg-white/10 disabled:opacity-30"><Icon name="Redo" size={15} /></button>
                </div>
                <div className="w-px h-6 bg-white/10 mx-1" />
                <div className="flex items-center gap-0.5">
                    <button onClick={() => setZoom(z => ZOOMS.slice().reverse().find(v => v < z - 0.001) || z)} title="Zoom out" className="p-1.5 rounded-md text-neutral-300 hover:bg-white/10"><Icon name="ZoomOut" size={15} /></button>
                    <button onClick={() => setZoom(1)} className="w-12 text-[11px] font-bold text-neutral-300 tabular-nums hover:text-white" title="Reset zoom">{Math.round(zoom * 100)}%</button>
                    <button onClick={() => setZoom(z => ZOOMS.find(v => v > z + 0.001) || z)} title="Zoom in" className="p-1.5 rounded-md text-neutral-300 hover:bg-white/10"><Icon name="ZoomIn" size={15} /></button>
                    <button onClick={() => fitTo('width')} title="Fit page width (Ctrl+Shift+9)" data-zoom-fit="width" className="px-1.5 py-1 rounded-md text-[10px] font-bold text-neutral-300 hover:bg-white/10">Fit width</button>
                    <button onClick={() => fitTo('page')} title="Fit whole page (Ctrl+Shift+0)" data-zoom-fit="page" className="px-1.5 py-1 rounded-md text-[10px] font-bold text-neutral-300 hover:bg-white/10">Fit page</button>
                </div>
                <div className="w-px h-6 bg-white/10 mx-1" />
                <div className="flex items-center gap-0.5" data-export-browser="true">
                    <button
                        type="button"
                        data-testid="export-open-browser"
                        onClick={() => {
                            const text = selectedBlockText();
                            openBrowser(text ? getAiTarget('chatgpt').url : undefined, text || undefined);
                        }}
                        title="Open Studio Browser beside Export Studio"
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 hover:bg-cyan-500/20"
                    >
                        <Icon name="Globe" size={14} />Browser
                    </button>
                    {AI_TARGETS.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            data-testid={`export-send-${t.id}`}
                            onClick={() => sendSelectionToAI(t.id)}
                            title={`Send the selected line to ${t.label}`}
                            className="px-2 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wide text-neutral-300 hover:bg-white/10"
                        >
                            {t.label}
                        </button>
                    ))}
                    <button
                        type="button"
                        data-testid="export-insert-reply"
                        onClick={() => insertLastReply('replace')}
                        disabled={!(browserApi && browserApi.readLastReply)}
                        title="Paste the last AI reply into the selected line"
                        className="px-2 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wide text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-30"
                    >
                        Paste reply
                    </button>
                </div>
                <div className="w-px h-6 bg-white/10 mx-1" />
                <select value={doc.presetId} onChange={(e) => onDoc(d => applyPreset(d, e.target.value))} title="Layout preset" className="bg-black/30 border border-white/10 rounded-md px-2 py-1 text-[11px] text-neutral-200">
                    {Object.values(PRESETS).map(p => <option key={p.id} value={p.id} className="bg-neutral-900">{p.label}</option>)}
                </select>
                <div className="relative flex">
                    <button onClick={() => runExport('pdf')} disabled={!!exporting} data-export-format="pdf" className="flex items-center gap-1.5 pl-3 pr-2.5 py-1.5 rounded-l-md bg-emerald-500 text-black text-xs font-black hover:brightness-110 disabled:opacity-60">
                        <Icon name="Download" size={14} />{exporting === 'pdf' ? 'Exporting…' : 'Export PDF'}
                    </button>
                    <button onClick={() => setExportMenu(v => !v)} disabled={!!exporting} title="More formats" data-export-more="true" className="px-1.5 rounded-r-md bg-emerald-600 text-black border-l border-black/20 hover:brightness-110"><Icon name="ChevronDown" size={14} /></button>
                    {exportMenu && (
                        <div className="absolute right-0 top-full mt-1 w-56 bg-neutral-900 border border-white/10 rounded-lg shadow-2xl py-1 z-50" onMouseLeave={() => setExportMenu(false)}>
                            {EXPORT_FORMATS.map(f => (
                                <button key={f.id} onClick={() => runExport(f.id)} data-export-format={f.id} className="w-full text-left px-3 py-2 hover:bg-white/10">
                                    <div className="text-xs font-bold text-neutral-100">{f.label}</div>
                                    <div className="text-[10px] text-neutral-500">{f.description}</div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <div className="flex-1 flex min-h-0">
                <div className="w-[280px] shrink-0 border-r border-white/10 bg-[#0f1218] flex flex-col min-h-0">
                    <div className="flex border-b border-white/5">
                        {[['outline', 'Outline', 'AlignLeft'], ['cast', 'Cast', 'Users'], ['images', 'Images', 'Image']].map(([id, label, icon]) => (
                            <button key={id} onClick={() => setLeftTab(id)} className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[10px] font-black uppercase tracking-widest ${leftTab === id ? 'text-primary border-b-2 border-primary' : 'text-neutral-500 hover:text-neutral-300'}`}>
                                <Icon name={icon} size={12} />{label}
                            </button>
                        ))}
                    </div>
                    <div className="flex-1 min-h-0">
                        {leftTab === 'outline' && (
                            <OutlinePanel
                                doc={doc}
                                selection={selection}
                                sourceInfo={sourceInfo}
                                onSelect={selectFromList}
                                onReorder={(from, to) => onDoc(d => ({ ...d, blocks: moveBlock(d.blocks, from, to) }))}
                                onToggleHidden={(id) => onDoc(d => ({ ...d, blocks: d.blocks.map(b => (b.id === id ? { ...b, hidden: !b.hidden } : b)) }))}
                                onToggleTypeVisible={(type) => onDoc(d => ({ ...d, styles: { ...d.styles, [type]: { ...d.styles[type], visible: d.styles[type]?.visible === false } } }))}
                                onAddBlock={addBlock}
                                onDeleteBlock={deleteBlock}
                                onSync={() => replace(d => syncFromSource(d, { announce: true }))}
                            />
                        )}
                        {leftTab === 'cast' && (
                            <CastPanel
                                doc={doc}
                                characters={globalCharacters}
                                locations={globalLocations}
                                onCreateCharacter={createLibraryCharacter}
                                onUpdateCharacter={updateLibraryCharacter}
                                onCreateLocation={createLibraryLocation}
                                onUpdateLocation={updateLibraryLocation}
                                onSwapRoles={(a, b) => applyRoleSwap('character', a, b)}
                                onSwapLocations={(a, b) => applyRoleSwap('location', a, b)}
                            />
                        )}
                        {leftTab === 'images' && (
                            <ImagesPanel
                                doc={doc}
                                assetUrl={assetUrl}
                                selection={selection}
                                onSelect={selectFromList}
                                onAddFiles={(files) => addFiles(files, currentPage)}
                                projectImages={projectImages}
                                onAddProjectImage={(src) => placeImage(src, { page: currentPage })}
                                onInsertShotFrames={doc.source?.kind === 'shots' ? async () => { const next = await insertShotFrames(docRef.current); if (next !== docRef.current) commit(next); } : null}
                                currentPageLabel={currentPageLabel}
                            />
                        )}
                    </div>
                </div>

                <PageCanvas
                    doc={doc}
                    layout={layout}
                    scale={scale}
                    assetUrl={assetUrl}
                    selection={selection}
                    editingBlockId={editingBlockId}
                    scrollTarget={scrollTarget}
                    onSelect={(sel) => { if (editingBlockId) stopEdit(); setSelection(sel); }}
                    onStartEdit={startEdit}
                    onEditText={editText}
                    onStopEdit={stopEdit}
                    onImageChange={changeImage}
                    onImageChangeEnd={() => {}}
                    onDropFiles={(files, page, x, y) => addFiles(files, page, x, y)}
                    onDropImageData={(data, page, x, y) => placeImage(data, { page, x, y })}
                    onPageFocus={(page) => setCurrentPage(page.kind === 'title' ? -1 : page.contentIndex)}
                    onBlockContextMenu={openBlockMenu}
                    onReorderBlocks={reorderBlocks}
                >
                    <StudioGuide />
                </PageCanvas>
                {blockMenu && docRef.current?.blocks.some(b => b.id === blockMenu.blockId) && (
                    <BlockMenu
                        x={blockMenu.x}
                        y={blockMenu.y}
                        block={docRef.current.blocks.find(b => b.id === blockMenu.blockId)}
                        targets={AI_TARGETS}
                        templates={blockMenu.templates}
                        canReadReply={!!(browserApi && browserApi.readLastReply)}
                        onAction={handleBlockAction}
                        onClose={closeBlockMenu}
                    />
                )}
                {emojiPicker && (
                    <EmojiPicker
                        x={emojiPicker.x}
                        y={emojiPicker.y}
                        onPick={(emoji) => insertEmojiIntoBlock(emojiPicker.blockId, emoji)}
                        onClose={() => setEmojiPicker(null)}
                    />
                )}

                <div className="w-[300px] shrink-0 border-l border-white/10 bg-[#0f1218] flex flex-col min-h-0">
                    <Inspector
                        doc={doc}
                        selection={selection}
                        onDoc={onDoc}
                        onApplyPreset={(id) => onDoc(d => applyPreset(d, id))}
                        contentPageCount={contentPages}
                        stats={stats}
                        looks={looks}
                        onSaveLook={saveLook}
                        onApplyLook={(look) => onDoc(d => applyLook(d, look))}
                        onDeleteLook={(id) => persistLooks(looks.filter(l => l.id !== id))}
                        onCreditFooter={() => onDoc(d => withCreditFooter(d))}
                        defaultAuthor={defaultAuthor}
                        onDefaultAuthor={changeDefaultAuthor}
                        scriptStyles={scriptStyles}
                        logoUrl={doc.brand?.logo?.assetId ? assetUrl(doc.brand.logo.assetId) : ''}
                        onApplyBrandTemplate={(id) => onDoc((d) => applyBrandTemplate(d, id))}
                        onPatchBrand={(patch) => onDoc((d) => patchBrand(d, patch))}
                        onUploadBrandLogo={uploadBrandLogo}
                        onEditText={editText}
                        onUnlink={(id) => onDoc(d => ({ ...d, blocks: d.blocks.map(b => (b.id === id ? { ...b, sourceRef: null, readOnly: false, missing: false } : b)) }))}
                        describeRef={(ref) => (ref.kind === 'pro' ? 'this line of the Pro Script' : ref.field === 'prompt' ? "this shot's prompt override" : ref.field === 'subject' ? "this shot's action" : 'this element')}
                        onImage={changeImage}
                        onDeleteImage={deleteImage}
                        onDuplicateImage={duplicateImage}
                        onReplaceImage={replaceImage}
                        onArrange={arrangeImage}
                    />
                </div>
            </div>
        </div>
    );
}
