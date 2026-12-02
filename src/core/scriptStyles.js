// Shared screenplay look rules used by Export Studio, Pro Script, the shot
// editor and Cinema mentions: per-character / location colours, type colours,
// highlight on/off, and parenthetical placement.

import { useEffect, useState } from 'react';

export const SCRIPT_STYLES_KEY = 'mokha_script_styles';

export const SCRIPT_COLOR_PALETTE = [
    '#f43f5e', '#fb7185', '#f97316', '#fbbf24', '#84cc16',
    '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#8b5cf6',
    '#a855f7', '#ec4899', '#e2e8f0', '#94a3b8', '#111827'
];

export const TYPE_COLOR_KEYS = ['character', 'parenthetical', 'action', 'sceneHeading', 'dialogue'];

export const TYPE_COLOR_LABELS = {
    character: 'Character cues',
    parenthetical: 'Parentheticals',
    action: 'Action lines',
    sceneHeading: 'Locations / scene headings',
    dialogue: 'Dialogue'
};

const listeners = new Set();
let cache = null;

const emptyTypeColors = () => ({
    character: '',
    parenthetical: '',
    action: '',
    sceneHeading: '',
    dialogue: ''
});

export const normalizeName = (name) => String(name || '').trim().toUpperCase();

export function defaultScriptStyles() {
    return {
        highlightEnabled: true,
        parentheticalPlacement: 'below', // 'below' | 'beside'
        typeColors: emptyTypeColors(),
        characters: {}, // UPPER_NAME -> { color }
        locations: {}   // UPPER_NAME -> { color }
    };
}

export function normalizeScriptStyles(raw) {
    const base = defaultScriptStyles();
    if (!raw || typeof raw !== 'object') return base;
    const characters = {};
    Object.entries(raw.characters || {}).forEach(([name, value]) => {
        const key = normalizeName(name);
        if (!key) return;
        const color = value && typeof value === 'object' ? value.color : value;
        if (color) characters[key] = { color: String(color) };
    });
    const locations = {};
    Object.entries(raw.locations || {}).forEach(([name, value]) => {
        const key = normalizeName(name);
        if (!key) return;
        const color = value && typeof value === 'object' ? value.color : value;
        if (color) locations[key] = { color: String(color) };
    });
    return {
        highlightEnabled: raw.highlightEnabled !== false,
        parentheticalPlacement: raw.parentheticalPlacement === 'beside' ? 'beside' : 'below',
        typeColors: { ...emptyTypeColors(), ...(raw.typeColors || {}) },
        characters,
        locations
    };
}

function read() {
    if (cache) return cache;
    try {
        cache = normalizeScriptStyles(JSON.parse(localStorage.getItem(SCRIPT_STYLES_KEY) || 'null'));
    } catch (_) {
        cache = defaultScriptStyles();
    }
    return cache;
}

function write(next) {
    cache = normalizeScriptStyles(next);
    try { localStorage.setItem(SCRIPT_STYLES_KEY, JSON.stringify(cache)); } catch (_) { /* ignore */ }
    listeners.forEach((fn) => fn(cache));
    return cache;
}

export const resetScriptStylesCache = () => { cache = null; };
export const loadScriptStyles = () => read();
export const getScriptStylesSnapshot = () => read();
export const subscribeScriptStyles = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
};

export function saveScriptStyles(patch) {
    return write({ ...read(), ...patch });
}

export function setTypeColor(type, color) {
    const current = read();
    return write({
        ...current,
        typeColors: { ...current.typeColors, [type]: color || '' }
    });
}

export function setNamedColor(kind, name, color) {
    const key = normalizeName(name);
    if (!key) return read();
    const current = read();
    const bag = { ...(current[kind] || {}) };
    if (!color) delete bag[key];
    else bag[key] = { color };
    return write({ ...current, [kind]: bag });
}

export function setCharacterColor(name, color) {
    return setNamedColor('characters', name, color);
}

export function setLocationColor(name, color) {
    return setNamedColor('locations', name, color);
}

export function setHighlightEnabled(enabled) {
    return write({ ...read(), highlightEnabled: !!enabled });
}

export function setParentheticalPlacement(placement) {
    return write({
        ...read(),
        parentheticalPlacement: placement === 'beside' ? 'beside' : 'below'
    });
}

export function colorForCharacter(name, styles = read()) {
    if (!styles.highlightEnabled) return '';
    const entry = styles.characters[normalizeName(name)];
    return (entry && entry.color) || styles.typeColors.character || '';
}

export function colorForLocation(name, styles = read()) {
    if (!styles.highlightEnabled) return '';
    const entry = styles.locations[normalizeName(name)];
    return (entry && entry.color) || styles.typeColors.sceneHeading || '';
}

export function colorForType(type, styles = read()) {
    if (!styles.highlightEnabled) return '';
    return (styles.typeColors && styles.typeColors[type]) || '';
}

/** Stable default colour when a character has none assigned yet. */
export function paletteColorForName(name) {
    const key = normalizeName(name);
    if (!key) return SCRIPT_COLOR_PALETTE[0];
    let hash = 0;
    for (let i = 0; i < key.length; i += 1) hash = ((hash << 5) - hash) + key.charCodeAt(i);
    return SCRIPT_COLOR_PALETTE[Math.abs(hash) % (SCRIPT_COLOR_PALETTE.length - 2)];
}

export function ensureCharacterColor(name, styles = read()) {
    const key = normalizeName(name);
    if (!key) return '';
    if (styles.characters[key]?.color) return styles.characters[key].color;
    if (styles.typeColors.character) return styles.typeColors.character;
    return paletteColorForName(key);
}

export function characterColorMap(names, styles = read()) {
    const map = {};
    names.forEach((name) => {
        const key = normalizeName(name);
        if (!key) return;
        map[key] = ensureCharacterColor(key, styles);
    });
    return map;
}

export function useScriptStyles() {
    const [value, setValue] = useState(() => loadScriptStyles());
    useEffect(() => subscribeScriptStyles(setValue), []);
    return value;
}
