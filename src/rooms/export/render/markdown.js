import { inlineImagesAfter, visibleBlocks } from './common';

const escapeMd = (text) => String(text).replace(/([\\`*_[\]#<>])/g, '\\$1');

/**
 * @param imageSrc async (image) => url or data URL for inline images; omit to skip images
 */
export async function renderMarkdown(doc, { imageSrc } = {}) {
    const out = [];
    const tp = doc.titlePage || {};
    if (tp.show) {
        out.push(`# ${escapeMd(tp.title || doc.title)}`, '');
        if (tp.credit || tp.author) out.push(`*${escapeMd([tp.credit, tp.author].filter(Boolean).join(' '))}*`, '');
        if (tp.draft) out.push(escapeMd(tp.draft), '');
        String(tp.contact || '').split('\n').filter(Boolean).forEach(c => out.push(`${escapeMd(c)}  `));
        out.push('', '---', '');
    }

    const images = inlineImagesAfter(doc);
    const addImages = async (key) => {
        if (!imageSrc) return;
        for (const img of images.get(key) || []) {
            const src = await imageSrc(img);
            if (src) out.push(`![${escapeMd(img.caption || 'image')}](${src})`, '');
            if (img.caption) out.push(`*${escapeMd(img.caption)}*`, '');
        }
    };

    await addImages('__start__');
    const blocks = visibleBlocks(doc);
    for (let i = 0; i < blocks.length; i++) {
        const { block, text } = blocks[i];
        const t = text.trim();
        switch (block.type) {
            case 'pageBreak': out.push('---', ''); break;
            case 'title': out.push(`# ${escapeMd(t)}`, ''); break;
            case 'section': out.push(`## ${escapeMd(t)}`, ''); break;
            case 'sceneHeading': out.push(`### ${escapeMd(t)}`, ''); break;
            case 'shotMeta': out.push(`#### ${escapeMd(t)}`, ''); break;
            case 'shotPrompt': out.push('```text', text.replace(/```/g, "'''"), '```', ''); break;
            case 'character': {
                const next = blocks[i + 1];
                if (next && next.block.type === 'parenthetical') {
                    out.push(`**${escapeMd(t)}** *${escapeMd(next.text.trim())}*  `);
                    i++;
                } else {
                    out.push(`**${escapeMd(t)}**  `);
                }
                break;
            }
            case 'parenthetical': out.push(`*${escapeMd(t)}*  `); break;
            case 'dialogue': out.push(...text.split('\n').map(l => `> ${escapeMd(l)}`), ''); break;
            case 'transition': out.push(`<p align="right"><b>${escapeMd(t)}</b></p>`, ''); break;
            case 'note': out.push(...text.split('\n').map((l, n) => `> ${n === 0 ? '**Note:** ' : ''}${escapeMd(l)}`), ''); break;
            default: out.push(escapeMd(text), '');
        }
        await addImages(block.id);
    }
    return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}
