export const PROMPT_VERSIONS_KEY = 'mokha_prompt_versions';
export const MAX_VERSIONS_PER_SHOT = 20;
export const MAX_SHOTS_TRACKED = 60;

const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);

export function versionKey(projectId, sceneId, shotIndex) {
  return `${projectId || 'p'}:${sceneId || 's'}:${shotIndex >= 0 ? shotIndex : 'draft'}`;
}

export function loadVersions(storage = store()) {
  if (!storage) return {};
  try {
    const parsed = JSON.parse(storage.getItem(PROMPT_VERSIONS_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

export function saveVersions(map, storage = store()) {
  if (!storage) return;
  try {
    storage.setItem(PROMPT_VERSIONS_KEY, JSON.stringify(map));
  } catch (_) {
    /* storage full */
  }
}

export function addVersion(map, key, text, label, now = Date.now()) {
  const value = String(text || '').trim();
  if (!value) return map;
  const list = Array.isArray(map[key]) ? map[key] : [];
  if (list.length && list[0].text === value) return map;
  const entry = { id: `v${now}_${list.length}`, text: value, label: label || 'Version', at: now };
  const next = { ...map, [key]: [entry, ...list].slice(0, MAX_VERSIONS_PER_SHOT) };
  const keys = Object.keys(next);
  if (keys.length > MAX_SHOTS_TRACKED) {
    keys
      .sort((a, b) => (next[a][0] ? next[a][0].at : 0) - (next[b][0] ? next[b][0].at : 0))
      .slice(0, keys.length - MAX_SHOTS_TRACKED)
      .forEach((old) => { delete next[old]; });
  }
  return next;
}

export function getVersions(map, key) {
  return Array.isArray(map[key]) ? map[key] : [];
}
