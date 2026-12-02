// Decide where Studio Browser text lands in Export Studio:
// the selected linked/story block when possible, otherwise a note.

export function resolveBrowserInsert({ text, mode = 'replace', blocks = [], selection = null }) {
    const value = String(text || '').trim();
    if (!value) return { type: 'none' };

    if (mode === 'note') return { type: 'note', text: value };

    const blockId = selection && selection.kind === 'block' ? selection.id : null;
    const block = blockId ? blocks.find((b) => b.id === blockId) : null;
    const editable = !!(block && !block.readOnly && block.type !== 'pageBreak');

    if (mode === 'below') {
        if (block) return { type: 'below', blockId: block.id, text: value };
        return { type: 'note', text: value };
    }

    if (editable) {
        if (mode === 'append') {
            const prior = String(block.text || '').trim();
            return { type: 'replace', blockId: block.id, text: prior ? `${prior}\n${value}` : value };
        }
        return { type: 'replace', blockId: block.id, text: value };
    }

    return { type: 'note', text: value };
}
