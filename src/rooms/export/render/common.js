import { isBlockVisible, resolveStyle } from '../model';
import { displayText } from '../layout';
import { loadScriptStyles } from '../../../core/scriptStyles';

/** Blocks that appear in the output, with their resolved style and display text. */
export function visibleBlocks(doc, scriptStyles = null) {
    const styles = scriptStyles || (doc && doc.scriptStyles) || loadScriptStyles();
    const beside = styles && styles.parentheticalPlacement === 'beside';
    const out = [];
    const blocks = doc.blocks || [];
    for (let i = 0; i < blocks.length; i += 1) {
        const block = blocks[i];
        if (block.type === 'pageBreak') {
            if (!block.hidden) out.push({ block, style: null, text: '' });
            continue;
        }
        if (!isBlockVisible(doc, block)) continue;

        if (beside && block.type === 'character') {
            let j = i + 1;
            while (j < blocks.length && blocks[j].type === 'parenthetical' && (blocks[j].hidden || !isBlockVisible(doc, blocks[j]))) j += 1;
            const next = j < blocks.length ? blocks[j] : null;
            if (next && next.type === 'parenthetical' && isBlockVisible(doc, next)) {
                const cueStyle = resolveStyle(doc, block, styles);
                const parenStyle = resolveStyle(doc, next, styles);
                const cue = displayText(block, cueStyle);
                const paren = displayText(next, parenStyle);
                const text = `${cue}${cue && paren ? '  ' : ''}${paren}`;
                if (text.trim() || !block.sourceRef) out.push({ block, style: cueStyle, text, mergedParentheticalId: next.id });
                i = j;
                continue;
            }
        }
        if (beside && block.type === 'parenthetical') {
            const prev = out.length ? out[out.length - 1] : null;
            if (prev && prev.mergedParentheticalId === block.id) continue;
        }

        const style = resolveStyle(doc, block, styles);
        const text = displayText(block, style);
        if (!text.trim() && (block.sourceRef || block.type === 'parenthetical')) continue;
        out.push({ block, style, text });
    }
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
