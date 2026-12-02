import { createPersistedStore } from './persisted';
import { CAMERA_PRESETS, emptyCamera } from './camera';

export const SETTINGS_KEY = 'mokha_cinema_studio';
export const PRESETS_KEY = 'mokha_cinema_presets';

export const RATIO_CHOICES = [
    { id: '16:9', label: '16:9', hint: 'Widescreen' },
    { id: '9:16', label: '9:16', hint: 'Vertical' },
    { id: '1:1', label: '1:1', hint: 'Square' },
    { id: '4:3', label: '4:3', hint: 'Classic TV' },
    { id: '3:4', label: '3:4', hint: 'Portrait' },
    { id: '21:9', label: '21:9', hint: 'Cinemascope' },
    { id: 'adaptive', label: 'Auto', hint: 'Follows the start frame' }
];

export const defaultSettings = () => ({
    providerId: '',
    modelId: '',
    quality: '',
    ratio: '16:9',
    resolution: '720p',
    duration: 5,
    audio: true,
    seed: '',
    variations: 1,
    negativePrompt: '',
    camera: emptyCamera(),
    startFrame: null,
    endFrame: null,
    ambience: '',
    music: '',
    soundEffects: '',
    dialogueMode: 'spoken',
    autoTag: true,
    includeLibrary: true,
    prompt: '',
    dialogues: [],
    shotKey: ''
});

export function normalizeSettings(value) {
    const base = defaultSettings();
    if (!value || typeof value !== 'object') return base;
    const merged = { ...base, ...value, camera: { ...base.camera, ...(value.camera || {}) } };
    merged.variations = Math.min(4, Math.max(1, Number(merged.variations) || 1));
    merged.duration = Number(merged.duration) || base.duration;
    return merged;
}

export const settingsStore = createPersistedStore(SETTINGS_KEY, { fallback: defaultSettings, normalize: (v) => (v === undefined ? defaultSettings() : normalizeSettings(v)) });

export const patchSettings = (patch) => settingsStore.set((current) => ({ ...current, ...patch }));
export const patchCamera = (patch) => settingsStore.set((current) => ({ ...current, camera: { ...current.camera, ...patch } }));

// Settings that make up a reusable look (frames and element picks are per shot).
export const PRESET_KEYS = ['providerId', 'modelId', 'quality', 'ratio', 'resolution', 'duration', 'audio', 'negativePrompt', 'camera', 'ambience', 'music', 'soundEffects', 'dialogueMode'];

export const BUILT_IN_PRESETS = CAMERA_PRESETS.map((p) => ({
    id: `builtin_${p.id}`,
    name: p.name,
    description: p.description,
    builtIn: true,
    settings: { camera: p.camera, ratio: p.ratio }
}));

export const normalizePresets = (list) => (Array.isArray(list) ? list.filter((p) => p && p.id && p.name && p.settings) : []);
export const presetStore = createPersistedStore(PRESETS_KEY, { fallback: () => [], normalize: (v) => normalizePresets(v === undefined ? [] : v) });

export function snapshotPreset(name, settings) {
    const picked = {};
    PRESET_KEYS.forEach((key) => { picked[key] = settings[key]; });
    return { id: `preset_${Date.now().toString(36)}`, name: String(name || 'My preset').trim() || 'My preset', description: '', settings: picked };
}

export const applyPreset = (settings, preset) => normalizeSettings({
    ...settings,
    ...preset.settings,
    camera: { ...emptyCamera(), ...(preset.settings.camera || {}) }
});
