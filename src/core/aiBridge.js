// Renderer side of the Browser Bridge: which AI chat sites we can send text to
// and the prompt templates that wrap the text before it is sent.

export const AI_TARGETS = [
    { id: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/' },
    { id: 'gemini', label: 'Gemini', url: 'https://gemini.google.com/app' }
];

export const getAiTarget = (id) => AI_TARGETS.find(t => t.id === id) || AI_TARGETS[0];

export const DEFAULT_AI_TEMPLATES = [
    { id: 'improve', label: 'Improve writing', template: 'Improve this screenplay text. Keep the meaning and voice, tighten the language, and reply with the revised text only.\n\n{{text}}' },
    { id: 'expand', label: 'Expand into a scene', template: 'Expand this idea into a short screenplay scene with a scene heading, action lines and dialogue in standard screenplay format.\n\n{{text}}' },
    { id: 'video', label: 'Make video prompt', template: 'Turn this into one cinematic AI video prompt: subject, action, camera, lens, lighting, mood and duration. Reply with the prompt only.\n\n{{text}}' },
    { id: 'translate', label: 'Translate to English', template: 'Translate this into natural English, keeping screenplay formatting intact. Reply with the translation only.\n\n{{text}}' }
];

const TEMPLATES_KEY = 'mokha_ai_templates';
const TARGET_KEY = 'mokha_ai_target';

export function loadAiTemplates() {
    try {
        const saved = JSON.parse(localStorage.getItem(TEMPLATES_KEY) || 'null');
        if (Array.isArray(saved) && saved.every(t => t && t.id && typeof t.template === 'string')) return saved;
    } catch (_) { /* ignore corrupt settings */ }
    return DEFAULT_AI_TEMPLATES.map(t => ({ ...t }));
}

export function saveAiTemplates(templates) {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
}

export const loadPreferredTarget = () => {
    try { return getAiTarget(localStorage.getItem(TARGET_KEY)).id; } catch (_) { return AI_TARGETS[0].id; }
};

export const savePreferredTarget = (id) => {
    try { localStorage.setItem(TARGET_KEY, getAiTarget(id).id); } catch (_) { /* ignore */ }
};

export function applyTemplate(template, text) {
    const body = String(text || '').trim();
    if (!template || !template.template) return body;
    return template.template.includes('{{text}}')
        ? template.template.split('{{text}}').join(body)
        : `${template.template}\n\n${body}`;
}
