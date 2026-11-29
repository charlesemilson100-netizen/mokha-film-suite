import { CAST_MARKER, CAST_PLACEMENT_KEY, applyCast, buildCastBlock, estimateTokens, loadCastPrefs, mentionsName, resolveCast, saveCastPrefs } from './castContext';

const chars = [
  { id: 'c1', name: 'Mira Vale', role: 'Detective', appearance: 'short red hair, green trench coat' },
  { id: 'c2', name: 'Ox', role: 'Sidekick', appearance: 'tall, scarred' },
  { id: 'c3', name: 'Dr. Kane', role: 'Villain', appearance: 'silver mask', alwaysSend: true }
];
const locs = [{ id: 'l1', name: 'Neon Alley', description: 'wet cobblestones, pink signs' }];

describe('mentionsName', () => {
  test('matches whole words, @tags and spaced names case-insensitively', () => {
    expect(mentionsName('mira   vale walks in', 'Mira Vale')).toBe(true);
    expect(mentionsName('then @MiraVale turns', 'Mira Vale')).toBe(true);
    expect(mentionsName('the ox charges', 'Ox')).toBe(true);
  });
  test('does not match inside other words or very short names', () => {
    expect(mentionsName('the box is open', 'Ox')).toBe(false);
    expect(mentionsName('a', 'A')).toBe(false);
  });
});

describe('resolveCast', () => {
  test('picks mentioned and always-send entries', () => {
    const items = resolveCast('@MiraVale chases someone through Neon Alley', { characters: chars, locations: locs });
    expect(items.map((i) => `${i.name}:${i.reason}`)).toEqual(['Mira Vale:mentioned', 'Dr. Kane:always', 'Neon Alley:mentioned']);
  });
  test('returns nothing when nobody is referenced', () => {
    expect(resolveCast('an empty room', { characters: chars.slice(0, 2), locations: locs })).toEqual([]);
  });
});

describe('buildCastBlock and applyCast', () => {
  const items = resolveCast('Mira Vale in Neon Alley', { characters: chars, locations: locs });
  test('builds character and location sections', () => {
    const block = buildCastBlock(items, { characters: chars, locations: locs });
    expect(block).toContain(CAST_MARKER);
    expect(block).toContain('- Mira Vale (Detective): short red hair, green trench coat');
    expect(block).toContain('LOCATIONS:\n- Neon Alley: wet cobblestones, pink signs');
  });
  test('excluded keys are left out', () => {
    const block = buildCastBlock(items, { characters: chars, locations: locs }, ['character:c3', 'location:l1']);
    expect(block).not.toContain('Kane');
    expect(block).not.toContain('Neon Alley');
  });
  test('append, prepend, off and idempotence', () => {
    const block = buildCastBlock(items, { characters: chars, locations: locs });
    expect(applyCast('Prompt', block, 'append').startsWith('Prompt\n\nCAST')).toBe(true);
    expect(applyCast('Prompt', block, 'prepend').endsWith('\n\nPrompt')).toBe(true);
    expect(applyCast('Prompt', block, 'off')).toBe('Prompt');
    const once = applyCast('Prompt', block, 'append');
    expect(applyCast(once, block, 'append')).toBe(once);
    expect(applyCast('Prompt', '', 'append')).toBe('Prompt');
  });
  test('token estimate is roughly four characters per token', () => {
    expect(estimateTokens('12345678')).toBe(2);
  });
});

describe('cast already in the prompt', () => {
  const characters = [{ id: 'c1', name: 'Mira', role: 'Hero', appearance: 'tall woman, silver bob haircut' }];
  test('items whose description is already in the text are marked covered and skipped', () => {
    const text = 'Characters: Mira, tall woman, silver bob haircut. Mira runs.';
    const items = resolveCast(text, { characters });
    expect(items[0].covered).toBe(true);
    expect(buildCastBlock(items, { characters })).toBe('');
  });
  test('items not yet described are kept', () => {
    const items = resolveCast('Mira runs.', { characters });
    expect(items[0].covered).toBe(false);
    expect(buildCastBlock(items, { characters })).toContain('silver bob haircut');
  });
});

describe('cast prefs', () => {
  const makeStorage = (data = {}) => ({ getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; } });
  test('default is append, saved value round-trips, junk falls back', () => {
    expect(loadCastPrefs(makeStorage()).placement).toBe('append');
    const storage = makeStorage();
    saveCastPrefs({ placement: 'prepend' }, storage);
    expect(loadCastPrefs(storage).placement).toBe('prepend');
    expect(loadCastPrefs(makeStorage({ [CAST_PLACEMENT_KEY]: 'zzz' })).placement).toBe('append');
  });
});
