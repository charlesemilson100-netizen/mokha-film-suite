import { isBlockVisible, resolveStyle } from '../model';
import { displayText } from '../layout';

/** Blocks that appear in the output, with their resolved style and display text. */
export function visibleBlocks(doc) {
    const out = [];
    doc.blocks.forEach(block => {
        if (block.type === 'pageBreak') {
            if (!block.hidden) out.push({ block, style: null, text: '' });
            return;
        }
        if (!isBlockVisible(doc, block)) return;
        const style = resolveStyle(doc, block);
        const text = displayText(block, style);
        if (!text.trim() && (block.sourceRef || block.type === 'parenthetical')) return;
        out.push({ block, style, text });
    });
    return out;
}

export function inlineImagesAfter(doc) {
    const map = new Map();
    (doc.images || []).forEach(img => {
        if (img.anchor !== 'inline') return;
        const key = img.afterBlockId || '__start__';
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(img);
    });
    return map;
}
