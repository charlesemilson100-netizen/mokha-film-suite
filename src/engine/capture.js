export const CAPTURE_TARGETS = [
  { id: 'prompt', label: 'Prompt Library', hint: 'Reusable prompt' },
  { id: 'character', label: 'Character', hint: 'New character description' },
  { id: 'location', label: 'Location', hint: 'New location description' },
  { id: 'note', label: 'Scene note', hint: 'New shot in the active scene' }
];

const MAX_TITLE = 60;
const MAX_TEXT = 8000;

function clean(text) {
  return String(text || '').replace(/\r\n/g, '\n').trim();
}

export function deriveTitle(text, pageTitle) {
  const firstLine = clean(text).split('\n').find((line) => line.trim()) || '';
  const base = (firstLine || clean(pageTitle) || 'Captured note').replace(/\s+/g, ' ').trim();
  return base.length > MAX_TITLE ? `${base.slice(0, MAX_TITLE - 1).trimEnd()}…` : base;
}

export function composeCaptureText({ text, imageUrl }) {
  const body = clean(text).slice(0, MAX_TEXT);
  const image = String(imageUrl || '').trim();
  if (image && body) return `${body}\nReference image: ${image}`;
  if (image) return `Reference image: ${image}`;
  return body;
}

export function withSource(text, url) {
  const source = String(url || '').trim();
  if (!source) return text;
  return text ? `${text}\n\nSource: ${source}` : `Source: ${source}`;
}

export function canCapture({ text, imageUrl }) {
  return !!(clean(text) || String(imageUrl || '').trim());
}

export function buildCaptureItem(target, { text, title, url, imageUrl, now = Date.now(), rand = Math.random() } = {}) {
  if (!canCapture({ text, imageUrl })) return null;
  const body = composeCaptureText({ text, imageUrl });
  const name = clean(title) ? clean(title).slice(0, MAX_TITLE) : deriveTitle(text, String(imageUrl || '').trim() ? 'Reference image' : '');
  const sourceUrl = String(url || '').trim();
  const suffix = Math.floor(rand * 1e6).toString(36);
  switch (target) {
    case 'prompt':
      return {
        id: `c_prompt_${now}_${suffix}`,
        title: name,
        cat: 'Captured',
        text: body,
        models: ['Any'],
        prec: { Any: 'High' },
        isCustom: true,
        sourceUrl,
        capturedAt: now
      };
    case 'character':
      return {
        id: `char_${now}_${suffix}`,
        name,
        role: 'Captured',
        appearance: withSource(body, sourceUrl),
        sourceUrl
      };
    case 'location':
      return {
        id: `loc_${now}_${suffix}`,
        name,
        description: withSource(body, sourceUrl),
        sourceUrl
      };
    case 'note':
      return {
        id: `shot_${now}_${suffix}`,
        subject: withSource(body, sourceUrl),
        selections: {},
        sfx: '',
        bgm: '',
        dialogues: [],
        mode: 'video',
        tags: ['captured'],
        status: 'Planning',
        sourceUrl
      };
    default:
      return null;
  }
}

export function captureLabel(target) {
  const found = CAPTURE_TARGETS.find((t) => t.id === target);
  return found ? found.label : 'Library';
}
