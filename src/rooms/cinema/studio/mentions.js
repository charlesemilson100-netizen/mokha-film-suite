// @mention helpers: "@Mara runs through @NeonAlley" links words in the prompt to elements.

const MENTION_RE = /@([A-Za-z0-9_]+)/g;

export const slugHandle = (name) => {
    const slug = String(name || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Za-z0-9]+/g, ' ')
        .trim()
        .split(' ')
        .filter(Boolean)
        .map((w) => w[0].toUpperCase() + w.slice(1))
        .join('');
    return slug || 'Element';
};

export function uniqueHandle(name, takenHandles) {
    const taken = new Set([...takenHandles].map((h) => h.toLowerCase()));
    const base = slugHandle(name);
    if (!taken.has(base.toLowerCase())) return base;
    let n = 2;
    while (taken.has(`${base}${n}`.toLowerCase())) n += 1;
    return `${base}${n}`;
}

const firstWord = (name) => String(name || '').trim().split(/\s+/)[0] || '';

export function resolveHandle(handle, elements) {
    const wanted = String(handle || '').toLowerCase();
    if (!wanted) return null;
    const exact = elements.find((el) => el.handle.toLowerCase() === wanted);
    if (exact) return exact;
    const byFirst = elements.filter((el) => firstWord(el.name).toLowerCase() === wanted);
    return byFirst.length === 1 ? byFirst[0] : null;
}

export function findMentions(text, elements) {
    const source = String(text || '');
    const found = [];
    let match;
    const re = new RegExp(MENTION_RE.source, 'g');
    while ((match = re.exec(source))) {
        const before = match.index > 0 ? source[match.index - 1] : ' ';
        if (/[A-Za-z0-9_]/.test(before)) continue;
        found.push({ start: match.index, end: match.index + match[0].length, token: match[0], handle: match[1], element: resolveHandle(match[1], elements) });
    }
    return found;
}

// The unfinished @word under the caret, or null.
export function activeMention(text, caret) {
    const source = String(text || '');
    const upTo = source.slice(0, caret);
    const match = /(^|[^A-Za-z0-9_])@([A-Za-z0-9_]*)$/.exec(upTo);
    if (!match) return null;
    const query = match[2];
    return { start: caret - query.length - 1, end: caret, query };
}

export function insertMention(text, mention, handle) {
    const source = String(text || '');
    const after = source.slice(mention.end);
    const tail = after.startsWith(' ') ? after : ` ${after}`;
    return {
        text: `${source.slice(0, mention.start)}@${handle}${tail}`,
        caret: mention.start + handle.length + 2
    };
}

export function filterElements(elements, query) {
    const q = String(query || '').toLowerCase();
    const scored = elements
        .map((el) => {
            const handle = el.handle.toLowerCase();
            const name = el.name.toLowerCase();
            let score = -1;
            if (!q) score = 1;
            else if (handle.startsWith(q) || name.startsWith(q)) score = 3;
            else if (name.split(/\s+/).some((w) => w.startsWith(q))) score = 2;
            else if (handle.includes(q) || name.includes(q)) score = 1;
            return { el, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score || a.el.name.localeCompare(b.el.name));
    return scored.map((x) => x.el);
}

// Turns plain names in a prompt into @mentions ("Mara runs" -> "@Mara runs").
export function autoTag(text, elements) {
    let out = String(text || '');
    const candidates = [...elements]
        .filter((el) => el.name && el.name.trim().length >= 3)
        .sort((a, b) => b.name.length - a.name.length);
    candidates.forEach((el) => {
        const escaped = el.name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`(^|[^@A-Za-z0-9_])(${escaped})(?![A-Za-z0-9_])`, 'gi');
        out = out.replace(re, (_m, lead) => `${lead}@${el.handle}`);
    });
    return out;
}
