import { normalizeRequest } from '../../../core/cinema/capabilities';
import { isHttpUrl } from '../../../core/cinema/media';
import { cameraPhrase } from './camera';
import { elementType } from './elements';
import { findMentions } from './mentions';

export const LONG_PROMPT_CHARS = 2500;

const KIND_NOUN = { image: 'Image', video: 'Video', audio: 'Audio' };

const uniqueBy = (list, key) => {
    const seen = new Set();
    return list.filter((item) => {
        const k = key(item);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
};

// Every file or link of a tagged element, as a reference a provider can take.
export function referencesFor(element) {
    const refs = [];
    element.files.forEach((file) => {
        refs.push({
            kind: file.kind,
            mime: file.mime,
            assetId: file.assetId,
            name: element.name,
            fileName: file.name,
            elementId: element.id,
            elementType: element.type
        });
    });
    if (isHttpUrl(element.url)) {
        const kind = elementType(element.type).accepts[0];
        refs.push({ kind, url: element.url, name: element.name, elementId: element.id, elementType: element.type });
    }
    return refs;
}

const dialogueLines = (dialogues) => (dialogues || [])
    .filter((d) => d && d.text && String(d.text).trim())
    .map((d) => {
        const who = d.character ? String(d.character).trim() : 'Narrator';
        const mood = d.mood ? ` (${String(d.mood).toLowerCase()})` : '';
        return `${who}${mood}: "${String(d.text).trim()}"`;
    });

export function compileStudioPrompt({ text, elements = [], settings, model, dialogues = [] }) {
    const warnings = [];
    const source = String(text || '').trim();
    const mentions = findMentions(source, elements);

    mentions.filter((m) => !m.element).forEach((m) => {
        warnings.push(`${m.token} is not one of your elements, so it is sent as plain text.`);
    });

    const mentioned = uniqueBy(mentions.filter((m) => m.element).map((m) => m.element), (el) => el.id);

    let body = source;
    [...mentions].reverse().forEach((m) => {
        if (m.element) body = `${body.slice(0, m.start)}${m.element.name}${body.slice(m.end)}`;
    });

    if (!source) warnings.push('Write a prompt first.');

    const allRefs = mentioned.flatMap(referencesFor).filter((ref) => {
        if (ref.kind !== 'video' || ref.url) return true;
        warnings.push(`${ref.name}: video files cannot be uploaded to providers. Add a public link to the video in the element, otherwise it is left out.`);
        return false;
    });
    const audioWanted = settings.audio !== false;
    const dialogue = dialogueLines(dialogues);

    const baseRequest = {
        prompt: '',
        negativePrompt: settings.negativePrompt || '',
        duration: settings.duration,
        ratio: settings.ratio,
        resolution: settings.resolution,
        seed: settings.seed === '' ? null : settings.seed,
        audio: audioWanted,
        quality: settings.quality || '',
        startFrame: settings.startFrame || null,
        endFrame: settings.endFrame || null,
        references: allRefs
    };
    const first = normalizeRequest(model, baseRequest);
    const kept = first.request.references;
    const notes = [...first.notes];

    const lines = [body];

    if (settings.includeLibrary !== false) {
        const describe = (type, title) => {
            const items = mentioned.filter((el) => el.type === type && el.description);
            if (!items.length) return;
            lines.push(`${title}:\n${items.map((el) => `- ${el.name}: ${el.description}`).join('\n')}`);
        };
        describe('character', 'Characters');
        describe('location', 'Location');
        describe('prop', 'Props');
        describe('style', 'Style');
        describe('voice', 'Voices');
        mentioned.filter((el) => ['image', 'video', 'audio'].includes(el.type) && el.description).forEach((el) => {
            lines.push(`${el.name}: ${el.description}`);
        });
    }

    const camera = cameraPhrase(settings.camera);
    if (camera) lines.push(`${camera}.`);

    const modelHasAudio = !model || model.audio !== 'none';
    if (audioWanted && modelHasAudio) {
        const sound = [
            settings.ambience && `Ambience: ${settings.ambience.trim()}`,
            settings.music && `Music: ${settings.music.trim()}`,
            settings.soundEffects && `Sound effects: ${settings.soundEffects.trim()}`
        ].filter(Boolean);
        if (sound.length) lines.push(`${sound.join('. ')}.`);
        if (dialogue.length && settings.dialogueMode !== 'none') lines.push(`Dialogue:\n${dialogue.join('\n')}`);
    } else if (dialogue.length && settings.dialogueMode !== 'none') {
        warnings.push('This clip has dialogue but audio is off or unsupported, so the lines were not sent.');
    }

    if (kept.length) {
        const counters = { image: 0, video: 0, audio: 0 };
        const mapped = kept.map((ref) => {
            counters[ref.kind] += 1;
            const label = elementType(ref.elementType).label.toLowerCase();
            return { ...ref, index: counters[ref.kind], line: `${KIND_NOUN[ref.kind]} ${counters[ref.kind]} = ${ref.name} (${label})` };
        });
        lines.push(`References: ${mapped.map((m) => m.line).join('; ')}. Keep every referenced subject and place looking exactly like its reference.`);
        kept.splice(0, kept.length, ...mapped);
    }

    if (settings.startFrame) lines.push('The clip starts from the given first frame.');
    if (settings.endFrame) lines.push('The clip ends on the given last frame.');

    const prompt = lines.filter(Boolean).join('\n\n');
    if (prompt.length > LONG_PROMPT_CHARS) warnings.push(`The prompt is long (${prompt.length} characters). Some models cut long prompts.`);

    mentioned.forEach((el) => {
        if (!el.description && el.files.length === 0 && !isHttpUrl(el.url)) {
            warnings.push(`${el.name} has no description or files yet, add some for a more accurate result.`);
        }
    });

    return {
        prompt,
        references: kept,
        mentioned,
        warnings,
        notes,
        request: { ...baseRequest, prompt, references: kept }
    };
}
