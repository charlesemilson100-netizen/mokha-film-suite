// Tiny template engine for the Custom API provider.
//   {{name}}        text as is
//   {{name|json}}   JSON encoded (strings get quotes and escapes, numbers stay numbers)
//   {{name|url}}    URL encoded

export function renderTemplate(template, vars = {}) {
    return String(template == null ? '' : template).replace(/\{\{\s*([A-Za-z0-9_]+)\s*(?:\|\s*(json|url)\s*)?\}\}/g, (_match, name, filter) => {
        const value = vars[name];
        if (filter === 'json') return JSON.stringify(value === undefined ? null : value);
        if (filter === 'url') return encodeURIComponent(value === undefined || value === null ? '' : String(value));
        if (value === undefined || value === null) return '';
        return typeof value === 'object' ? JSON.stringify(value) : String(value);
    });
}

export const TEMPLATE_VARIABLES = [
    ['prompt', 'The final prompt text'],
    ['negativePrompt', 'What to avoid'],
    ['model', 'The model name you picked'],
    ['duration', 'Length in seconds'],
    ['ratio', 'Aspect ratio, like 16:9'],
    ['resolution', 'Resolution, like 1080p'],
    ['width', 'Width in pixels for the chosen ratio and resolution'],
    ['height', 'Height in pixels for the chosen ratio and resolution'],
    ['seed', 'Seed number (empty when random)'],
    ['audio', 'true or false: generate sound'],
    ['quality', 'Quality mode'],
    ['apiKey', 'Your API key'],
    ['baseUrl', 'The API address'],
    ['startFrameDataUrl', 'Start frame as a data: URL (null when none)'],
    ['startFrameBase64', 'Start frame as raw base64'],
    ['endFrameDataUrl', 'End frame as a data: URL (null when none)'],
    ['endFrameBase64', 'End frame as raw base64'],
    ['references', 'List of references: kind, mime, name, base64, url'],
    ['referenceImages', 'Just the images from the references, as data: URLs'],
    ['jobId', 'The id returned by the first call (status and result calls only)']
];

export function getPath(source, path) {
    const text = String(path || '').trim();
    if (!text) return undefined;
    return text.split('.').reduce((value, key) => {
        if (value === undefined || value === null) return undefined;
        return Array.isArray(value) && /^\d+$/.test(key) ? value[Number(key)] : value[key];
    }, source);
}

export const splitList = (text) => String(text || '').split(',').map((s) => s.trim()).filter(Boolean);

const RATIO_NUMBERS = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1], '4:3': [4, 3], '3:4': [3, 4], '21:9': [21, 9], '2:3': [2, 3], '3:2': [3, 2] };

export function pixelSize(ratio, resolution) {
    const pair = RATIO_NUMBERS[ratio] || (/^\d+:\d+$/.test(String(ratio)) ? String(ratio).split(':').map(Number) : [16, 9]);
    const shortSide = { '360p': 360, '480p': 480, '720p': 720, '1080p': 1080, '1440p': 1440, '4k': 2160 }[String(resolution || '720p').toLowerCase()] || 720;
    const [w, h] = pair;
    const even = (n) => Math.max(2, Math.round(n / 2) * 2);
    return w >= h
        ? { width: even((shortSide * w) / h), height: shortSide }
        : { width: shortSide, height: even((shortSide * h) / w) };
}
