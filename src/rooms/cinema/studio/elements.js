import { createPersistedStore } from './persisted';
import { kindFromMime } from '../../../core/cinema/media';
import { slugHandle, uniqueHandle } from './mentions';

export const ELEMENTS_KEY = 'mokha_cinema_elements';

export const ELEMENT_TYPES = [
    { id: 'character', label: 'Character', plural: 'Characters', icon: 'Users', accepts: ['image', 'video', 'audio'], hint: 'Face and outfit pictures keep the same person across shots.' },
    { id: 'location', label: 'Location', plural: 'Locations', icon: 'MapPin', accepts: ['image', 'video'], hint: 'Pictures of the place so every shot is set in the same spot.' },
    { id: 'prop', label: 'Prop', plural: 'Props', icon: 'Layers', accepts: ['image'], hint: 'An object that must look the same every time.' },
    { id: 'style', label: 'Style', plural: 'Styles', icon: 'Sparkles', accepts: ['image', 'video'], hint: 'A look to copy: colors, mood, lighting.' },
    { id: 'voice', label: 'Voice', plural: 'Voices', icon: 'Mic', accepts: ['audio'], hint: 'A voice sample or a description of how someone sounds.' },
    { id: 'image', label: 'Image', plural: 'Images', icon: 'Image', accepts: ['image'], hint: 'Any reference picture.' },
    { id: 'video', label: 'Video', plural: 'Videos', icon: 'Video', accepts: ['video'], hint: 'A reference clip for motion or camera work.' },
    { id: 'audio', label: 'Audio', plural: 'Audio', icon: 'Music', accepts: ['audio'], hint: 'Music or sound to guide the mood.' }
];

export const elementType = (id) => ELEMENT_TYPES.find((t) => t.id === id) || ELEMENT_TYPES[0];

const newId = () => `el_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function normalizeElements(list) {
    if (!Array.isArray(list)) return [];
    const taken = [];
    return list
        .filter((el) => el && typeof el.id === 'string' && el.name)
        .map((el) => {
            const handle = el.handle && !taken.includes(el.handle.toLowerCase()) ? el.handle : uniqueHandle(el.name, taken);
            taken.push(handle.toLowerCase());
            return {
                id: el.id,
                type: ELEMENT_TYPES.some((t) => t.id === el.type) ? el.type : 'image',
                name: String(el.name),
                handle,
                description: el.description || '',
                files: Array.isArray(el.files) ? el.files.filter((f) => f && f.assetId) : [],
                url: el.url || '',
                source: el.source || 'manual',
                libraryId: el.libraryId || null
            };
        });
}

export const elementStore = createPersistedStore(ELEMENTS_KEY, { fallback: () => [], normalize: (v) => normalizeElements(v === undefined ? [] : v) });

export function makeElement(elements, { type = 'character', name, handle = '', description = '', files = [], url = '', source = 'manual', libraryId = null }) {
    const cleanName = String(name || '').trim() || elementType(type).label;
    return {
        id: newId(),
        type,
        name: cleanName,
        handle: uniqueHandle(handle ? slugHandle(handle) : cleanName, elements.map((e) => e.handle)),
        description,
        files,
        url,
        source,
        libraryId
    };
}

export function addElement(input) {
    let created;
    elementStore.set((current) => {
        created = makeElement(current, input);
        return [...current, created];
    });
    return created;
}

export function updateElement(id, patch) {
    elementStore.set((current) => current.map((el) => {
        if (el.id !== id) return el;
        const next = { ...el, ...patch };
        if (patch.handle !== undefined) {
            const others = current.filter((o) => o.id !== id).map((o) => o.handle);
            next.handle = uniqueHandle(slugHandle(patch.handle), others);
        }
        return next;
    }));
}

export function removeElement(id) {
    elementStore.set((current) => current.filter((el) => el.id !== id));
}

export const fileFromAsset = ({ assetId, mime, name }) => ({ assetId, mime, name: name || assetId, kind: kindFromMime(mime) });

const joinText = (parts) => parts.map((p) => String(p || '').trim()).filter(Boolean).join('. ');

export const characterDescription = (c) => joinText([c.role, c.appearance]);
export const locationDescription = (l) => String(l.description || '').trim();
export const voiceDescription = (v) => joinText([
    v.description,
    [v.age, v.accent && `${v.accent} accent`, v.genre, v.language].filter(Boolean).join(', '),
    v.fx && `Effect: ${v.fx}`
]);

// Mirrors the project libraries (characters, locations, voices) into elements.
// Files and handles the user added to a mirrored element are kept.
export function syncFromLibraries(elements, { characters = [], locations = [], voices = [] } = {}) {
    const wanted = [
        ...characters.map((c) => ({ type: 'character', libraryId: `character:${c.id}`, name: c.name, description: characterDescription(c) })),
        ...locations.map((l) => ({ type: 'location', libraryId: `location:${l.id}`, name: l.name, description: locationDescription(l) })),
        ...voices.map((v) => ({ type: 'voice', libraryId: `voice:${v.id}`, name: v.name, description: voiceDescription(v) }))
    ].filter((w) => w.name && String(w.name).trim());

    const byLibrary = new Map(elements.filter((e) => e.libraryId).map((e) => [e.libraryId, e]));
    const seen = new Set();
    let changed = false;
    const next = [...elements];

    wanted.forEach((w) => {
        seen.add(w.libraryId);
        const existing = byLibrary.get(w.libraryId);
        if (existing) {
            if (existing.name !== w.name || existing.description !== w.description) {
                const index = next.findIndex((e) => e.id === existing.id);
                next[index] = { ...existing, name: w.name, description: w.description };
                changed = true;
            }
        } else {
            next.push(makeElement(next, { ...w, source: 'library' }));
            changed = true;
        }
    });

    const kept = next.filter((e) => {
        if (!e.libraryId || seen.has(e.libraryId)) return true;
        const orphan = e.files.length === 0 && !e.url;
        if (orphan) changed = true;
        return !orphan;
    });
    return changed ? kept : elements;
}

export const elementsOfType = (elements, type) => elements.filter((e) => e.type === type);
