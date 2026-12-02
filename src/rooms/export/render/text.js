import { contentBox } from '../model';
import { approxMeasure, wrapText } from '../layout';
import { visibleBlocks } from './common';

// Plain text at 10 characters per inch, so a screenplay keeps its industry
// column positions (dialogue at 2.5", character cue at 3.7") in any editor.
const MM_PER_COL = 2.54;
const MONO = { fontFamily: 'Courier', fontSize: 12 };

const cols = (mm) => Math.max(0, Math.round(mm / MM_PER_COL));
const blankLines = (pt) => Math.round((pt || 0) / 12);

function center(text, width) {
    const pad = Math.max(0, Math.floor((width - text.length) / 2));
    return ' '.repeat(pad) + text;
}

export function renderText(doc) {
    const box = contentBox(doc.page);
    const pageCols = Math.min(120, cols(box.width));
    const out = [];
    let pendingBlank = 0;

    if (doc.titlePage?.show) {
        const tp = doc.titlePage;
        out.push('', '', '', '');
        if (tp.title || doc.title) out.push(center(String(tp.title || doc.title).toUpperCase(), pageCols), '');
        if (tp.credit) out.push(center(tp.credit, pageCols));
        if (tp.author) out.push(center(tp.author, pageCols));
        if (tp.contact || tp.draft) out.push('', '', '');
        String(tp.contact || '').split('\n').filter(Boolean).forEach(l => out.push(l));
        if (tp.draft) out.push(tp.draft);
        out.push('\f');
    }

    visibleBlocks(doc).forEach(({ block, style, text }, index) => {
        if (block.type === 'pageBreak') {
            out.push('\f');
            pendingBlank = 0;
            return;
        }
        const before = index === 0 ? 0 : blankLines(style.spaceBefore);
        const blanks = Math.max(pendingBlank, before);
        for (let i = 0; i < blanks; i++) out.push('');
        const indent = cols(style.indentLeft);
        const width = Math.max(10, pageCols - indent - cols(style.indentRight));
        const lines = wrapText(text, width * MM_PER_COL + 0.01, MONO, approxMeasure);
        lines.forEach(line => {
            if (style.align === 'right') out.push(' '.repeat(Math.max(0, indent + width - line.length)) + line);
            else if (style.align === 'center') out.push(' '.repeat(indent + Math.max(0, Math.floor((width - line.length) / 2))) + line);
            else out.push(' '.repeat(indent) + line);
        });
        pendingBlank = blankLines(style.spaceAfter);
    });

    return `${out.join('\n').replace(/\n\f\n?/g, '\n\f\n').replace(/[ \t]+$/gm, '').trimEnd()}\n`;
}
