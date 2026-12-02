import { visibleBlocks } from './common';

// https://fountain.io/syntax — the plain-text screenplay format read by
// Final Draft, Highland, Fade In, WriterSolo and Slugline.

const SCENE_RE = /^(INT|EXT|EST|INT\.?\/EXT|INT\/EXT|I\/E)[.\s]/i;

function forceAction(text) {
    const t = text.trim();
    if (!t) return text;
    const isAllCaps = /[A-Z]/.test(t) && t === t.toUpperCase() && !t.includes('\n');
    if (SCENE_RE.test(t) || isAllCaps || /^[.!@~>#=[]/.test(t)) return `!${text}`;
    return text;
}

function titlePage(doc) {
    const tp = doc.titlePage || {};
    if (!tp.show) return '';
    const lines = [];
    lines.push(`Title: ${tp.title || doc.title}`);
    if (tp.credit) lines.push(`Credit: ${tp.credit}`);
    if (tp.author) lines.push(`Author: ${tp.author}`);
    if (tp.draft) lines.push(`Draft date: ${tp.draft}`);
    const contact = String(tp.contact || '').split('\n').filter(Boolean);
    if (contact.length) {
        lines.push('Contact:');
        contact.forEach(c => lines.push(`    ${c}`));
    }
    return `${lines.join('\n')}\n\n`;
}

export function renderFountain(doc) {
    const parts = [];
    let prevType = null;
    const push = (text, { tight = false } = {}) => {
        if (parts.length && !tight) parts.push('');
        parts.push(text);
    };

    visibleBlocks(doc).forEach(({ block }) => {
        const raw = String(block.text ?? '');
        const text = raw.replace(/\r/g, '');
        switch (block.type) {
            case 'pageBreak':
                push('===');
                break;
            case 'title':
                push(`> ${text.trim().toUpperCase()} <`);
                break;
            case 'section':
                push(`# ${text.trim()}`);
                break;
            case 'sceneHeading': {
                const t = text.trim().toUpperCase();
                push(SCENE_RE.test(t) ? t : `.${t}`);
                break;
            }
            case 'character': {
                const t = text.trim().toUpperCase();
                push(/[A-Z]/.test(t) ? t : `@${t}`);
                break;
            }
            case 'parenthetical': {
                const t = text.trim();
                push(t.startsWith('(') ? t : `(${t})`, { tight: ['character', 'dialogue', 'parenthetical'].includes(prevType) });
                break;
            }
            case 'dialogue':
                push(text, { tight: ['character', 'parenthetical'].includes(prevType) });
                break;
            case 'transition': {
                const t = text.trim().toUpperCase();
                push(/TO:$/.test(t) ? t : `> ${t}`);
                break;
            }
            case 'note':
                push(`[[${text}]]`);
                break;
            case 'shotMeta':
            case 'shotPrompt':
                push(`[[${text}]]`);
                break;
            default:
                push(forceAction(text));
        }
        prevType = block.type;
    });

    return `${titlePage(doc)}${parts.join('\n')}\n`;
}
