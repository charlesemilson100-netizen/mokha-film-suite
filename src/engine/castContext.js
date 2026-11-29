export const CAST_PLACEMENT_KEY = 'mokha_cast_placement';
export const CAST_MARKER = 'CAST (keep these descriptions consistent):';
export const LOCATION_MARKER = 'LOCATIONS:';
export const MIN_NAME_LENGTH = 2;

const PLACEMENTS = ['append', 'prepend', 'off'];

const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);

export function loadCastPrefs(storage = store()) {
  const saved = storage ? storage.getItem(CAST_PLACEMENT_KEY) : null;
  return { placement: PLACEMENTS.includes(saved) ? saved : 'append' };
}

export function saveCastPrefs(prefs, storage = store()) {
  if (!storage) return;
  storage.setItem(CAST_PLACEMENT_KEY, PLACEMENTS.includes(prefs.placement) ? prefs.placement : 'append');
}

const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function mentionsName(text, name) {
  const clean = String(name || '').trim();
  const haystack = String(text || '');
  if (clean.length < MIN_NAME_LENGTH || !haystack) return false;
  const spaced = escapeRegExp(clean).replace(/\s+/g, '\\s+');
  const squashed = escapeRegExp(clean.replace(/\s+/g, ''));
  const word = new RegExp(`(?<![\\p{L}\\p{N}_])${spaced}(?![\\p{L}\\p{N}_])`, 'iu');
  const tag = new RegExp(`@${squashed}(?![\\p{L}\\p{N}_])`, 'iu');
  return word.test(haystack) || tag.test(haystack);
}

const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim();

export function itemKey(type, id) {
  return `${type}:${id}`;
}

const isCovered = (text, description) => {
  const needle = clean(description).toLowerCase();
  return needle.length >= 8 && clean(text).toLowerCase().includes(needle);
};

export function resolveCast(promptText, { characters = [], locations = [] } = {}) {
  const text = String(promptText || '');
  const items = [];
  characters.forEach((char) => {
    if (!char || !clean(char.name)) return;
    const mentioned = mentionsName(text, char.name);
    if (mentioned || char.alwaysSend) {
      items.push({ key: itemKey('character', char.id || char.name), type: 'character', id: char.id, name: clean(char.name), reason: mentioned ? 'mentioned' : 'always', covered: isCovered(text, char.appearance) });
    }
  });
  locations.forEach((loc) => {
    if (!loc || !clean(loc.name)) return;
    const mentioned = mentionsName(text, loc.name);
    if (mentioned || loc.alwaysSend) {
      items.push({ key: itemKey('location', loc.id || loc.name), type: 'location', id: loc.id, name: clean(loc.name), reason: mentioned ? 'mentioned' : 'always', covered: isCovered(text, loc.description) });
    }
  });
  return items;
}

export function buildCastBlock(items, { characters = [], locations = [] } = {}, excludedKeys = []) {
  const skip = new Set(excludedKeys);
  const chosen = (items || []).filter((item) => !skip.has(item.key) && !item.covered);
  const charLines = [];
  const locLines = [];
  chosen.forEach((item) => {
    if (item.type === 'character') {
      const char = characters.find((c) => (c.id || c.name) === (item.id || item.name)) || {};
      const role = clean(char.role);
      const look = clean(char.appearance);
      charLines.push(`- ${item.name}${role ? ` (${role})` : ''}${look ? `: ${look}` : ''}`);
    } else {
      const loc = locations.find((l) => (l.id || l.name) === (item.id || item.name)) || {};
      const desc = clean(loc.description);
      locLines.push(`- ${item.name}${desc ? `: ${desc}` : ''}`);
    }
  });
  const parts = [];
  if (charLines.length) parts.push(`${CAST_MARKER}\n${charLines.join('\n')}`);
  if (locLines.length) parts.push(`${LOCATION_MARKER}\n${locLines.join('\n')}`);
  return parts.join('\n\n');
}

export function applyCast(promptText, block, placement = 'append') {
  const text = String(promptText || '').trim();
  if (!block || placement === 'off' || text.includes(CAST_MARKER) || text.includes(LOCATION_MARKER)) return text;
  return placement === 'prepend' ? `${block}\n\n${text}` : `${text}\n\n${block}`;
}

export function estimateTokens(text) {
  return Math.ceil(String(text || '').length / 4);
}
