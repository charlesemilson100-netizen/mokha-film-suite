import { MAX_VERSIONS_PER_SHOT, PROMPT_VERSIONS_KEY, addVersion, getVersions, loadVersions, saveVersions, versionKey } from './promptVersions';

const makeStorage = (data = {}) => ({ getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; } });

describe('prompt versions', () => {
  test('keys separate shots and the draft', () => {
    expect(versionKey('p1', 's1', 2)).toBe('p1:s1:2');
    expect(versionKey('p1', 's1', -1)).toBe('p1:s1:draft');
  });
  test('newest first, ignores empty and consecutive duplicates', () => {
    let map = {};
    map = addVersion(map, 'k', 'one', 'Before AI', 1);
    map = addVersion(map, 'k', '  ', 'x', 2);
    map = addVersion(map, 'k', 'two', 'AI reply', 3);
    map = addVersion(map, 'k', 'two', 'AI reply', 4);
    expect(getVersions(map, 'k').map((v) => v.text)).toEqual(['two', 'one']);
    expect(getVersions(map, 'missing')).toEqual([]);
  });
  test('caps the history per shot', () => {
    let map = {};
    for (let i = 0; i < MAX_VERSIONS_PER_SHOT + 5; i += 1) map = addVersion(map, 'k', `v${i}`, 'x', i);
    expect(getVersions(map, 'k')).toHaveLength(MAX_VERSIONS_PER_SHOT);
    expect(getVersions(map, 'k')[0].text).toBe(`v${MAX_VERSIONS_PER_SHOT + 4}`);
  });
  test('round-trips storage and survives junk', () => {
    const storage = makeStorage();
    saveVersions(addVersion({}, 'k', 'hello', 'x', 1), storage);
    expect(getVersions(loadVersions(storage), 'k')[0].text).toBe('hello');
    expect(loadVersions(makeStorage({ [PROMPT_VERSIONS_KEY]: '{oops' }))).toEqual({});
    expect(loadVersions(makeStorage({ [PROMPT_VERSIONS_KEY]: '[1]' }))).toEqual({});
  });
});
