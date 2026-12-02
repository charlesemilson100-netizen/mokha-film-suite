import { FILE_FILTERS, safeFileName, saveFile } from '../../../core/fileService';
import { exportPdf } from './pdf';
import { buildDocx, docxBytes, renderImageFrame } from './docx';
import { renderText } from './text';
import { renderFountain } from './fountain';
import { renderMarkdown } from './markdown';

export const EXPORT_FORMATS = [
    { id: 'pdf', label: 'PDF', description: 'Print-ready, exactly as shown on the pages' },
    { id: 'docx', label: 'Word (.docx)', description: 'Editable in Word, Google Docs and Pages' },
    { id: 'fountain', label: 'Fountain (.fountain)', description: 'Screenplay text for Final Draft, Highland, Fade In' },
    { id: 'txt', label: 'Plain text (.txt)', description: 'Monospaced, keeps screenplay columns' },
    { id: 'md', label: 'Markdown (.md)', description: 'Headings, dialogue and prompts for notes apps' },
];

const MIME = {
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    txt: 'text/plain;charset=utf-8',
    fountain: 'text/plain;charset=utf-8',
    md: 'text/markdown;charset=utf-8',
};

export async function exportDocument(format, { doc, layout, store }) {
    const base = safeFileName(doc.title, 'document');
    switch (format) {
        case 'pdf':
            return exportPdf({ doc, layout, store });
        case 'docx': {
            const document = await buildDocx(doc, layout, {
                prepareImage: async (image) => {
                    // A data URL keeps the canvas untainted (asset:// and blob: images are cross-origin).
                    const src = await store.readAssetAsDataUrl(image.assetId);
                    return src ? renderImageFrame(image, src) : null;
                },
            });
            return saveFile({ data: await docxBytes(document), fileName: `${base}.docx`, mime: MIME.docx, filters: FILE_FILTERS.docx });
        }
        case 'fountain':
            return saveFile({ data: renderFountain(doc), fileName: `${base}.fountain`, mime: MIME.fountain, filters: FILE_FILTERS.fountain });
        case 'txt':
            return saveFile({ data: renderText(doc), fileName: `${base}.txt`, mime: MIME.txt, filters: FILE_FILTERS.txt });
        case 'md': {
            const md = await renderMarkdown(doc, { imageSrc: (img) => store.readAssetAsDataUrl(img.assetId).catch(() => '') });
            return saveFile({ data: md, fileName: `${base}.md`, mime: MIME.md, filters: FILE_FILTERS.md });
        }
        default:
            throw new Error(`Unknown export format: ${format}`);
    }
}

export { renderText, renderFountain, renderMarkdown, buildDocx, docxBytes };
