import {
  MAX_RECENT_LINKS,
  MAX_TABS,
  PINS_KEY,
  addPin,
  addRecentLink,
  findTabForUrl,
  formatLinkAge,
  hostOf,
  isPinned,
  loadPins,
  normalizeMemory,
  normalizePins,
  removePin,
  sameSite,
  sameTabs,
  savePins,
  snapshotTabs,
  withRecentLink,
  withTabs
} from './browserTabs';

const SITES = [
  { id: 'a', label: 'Alpha', url: 'https://alpha.example/' },
  { id: 'b', label: 'Beta', url: 'https://www.beta.example/app' }
];

const makeStorage = (initial = {}) => {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    data
  };
};

describe('hosts', () => {
  test('hostOf strips www and lowercases', () => {
    expect(hostOf('https://WWW.Beta.Example/app')).toBe('beta.example');
    expect(hostOf('nonsense')).toBe('');
  });
  test('sameSite compares hosts', () => {
    expect(sameSite('https://beta.example/x', 'https://www.beta.example/y')).toBe(true);
    expect(sameSite('https://a.example', 'https://b.example')).toBe(false);
    expect(sameSite('x', 'x')).toBe(false);
  });
  test('findTabForUrl finds the tab for the same site', () => {
    const tabs = [{ id: 't1', url: 'https://alpha.example/chat' }, { id: 't2', url: 'https://beta.example/' }];
    expect(findTabForUrl(tabs, 'https://www.beta.example/other').id).toBe('t2');
    expect(findTabForUrl(tabs, 'https://gamma.example')).toBeNull();
  });
});

describe('pins', () => {
  test('seeds from sites when nothing is stored', () => {
    const pins = loadPins(SITES, makeStorage());
    expect(pins.map((p) => p.id)).toEqual(['a', 'b']);
  });
  test('persists and reloads', () => {
    const storage = makeStorage();
    const pins = addPin(loadPins(SITES, storage), { url: 'https://new.example/page', title: 'New Page - Studio' });
    savePins(pins, storage);
    const reloaded = loadPins(SITES, storage);
    expect(reloaded).toHaveLength(3);
    expect(reloaded[2].label).toBe('New Page');
  });
  test('ignores corrupt storage', () => {
    expect(loadPins(SITES, makeStorage({ [PINS_KEY]: '{oops' })).map((p) => p.id)).toEqual(['a', 'b']);
    expect(normalizePins([{ id: 'x', url: 'javascript:alert(1)' }, null, { id: 'ok', url: 'https://ok.example' }], SITES)).toHaveLength(1);
  });
  test('addPin ignores duplicates and non-http urls', () => {
    const pins = loadPins(SITES, makeStorage());
    expect(addPin(pins, { url: 'https://alpha.example' })).toBe(pins);
    expect(addPin(pins, { url: 'file:///etc/passwd' })).toBe(pins);
    expect(isPinned(pins, 'https://alpha.example')).toBe(true);
  });
  test('removePin drops by id', () => {
    expect(removePin(loadPins(SITES, makeStorage()), 'a').map((p) => p.id)).toEqual(['b']);
  });
});

describe('project memory', () => {
  const state = {
    activeId: 't2',
    tabs: [
      { id: 't1', url: 'https://alpha.example/', title: 'Alpha' },
      { id: 't2', url: 'https://beta.example/', title: 'Beta' },
      { id: 't3', url: 'about:blank', title: '' }
    ]
  };
  test('snapshotTabs keeps http tabs and the active index', () => {
    const snap = snapshotTabs(state);
    expect(snap.tabs.map((t) => t.url)).toEqual(['https://alpha.example/', 'https://beta.example/']);
    expect(snap.activeIndex).toBe(1);
  });
  test('snapshotTabs caps at MAX_TABS', () => {
    const many = { activeId: 'x', tabs: Array.from({ length: 12 }, (_, i) => ({ id: `t${i}`, url: `https://s${i}.example` })) };
    expect(snapshotTabs(many).tabs).toHaveLength(MAX_TABS);
  });
  test('normalizeMemory sanitises junk', () => {
    expect(normalizeMemory(null)).toEqual({ tabs: [], activeIndex: 0, recentLinks: [] });
    const mem = normalizeMemory({ tabs: [{ url: 'https://ok.example' }, { url: 'javascript:1' }], activeIndex: 9, recentLinks: [{ url: 'ftp://x' }] });
    expect(mem.tabs).toHaveLength(1);
    expect(mem.activeIndex).toBe(0);
    expect(mem.recentLinks).toHaveLength(0);
  });
  test('sameTabs compares urls, titles and active index', () => {
    const a = snapshotTabs(state);
    expect(sameTabs(a, { ...a })).toBe(true);
    expect(sameTabs(a, { ...a, activeIndex: 0 })).toBe(false);
    expect(sameTabs(a, null)).toBe(false);
  });
  test('recent links dedupe, order newest first, and cap', () => {
    let links = [];
    links = addRecentLink(links, { url: 'https://a.example', title: 'A', ts: 1 });
    links = addRecentLink(links, { url: 'https://b.example', title: 'B', ts: 2 });
    links = addRecentLink(links, { url: 'https://a.example', title: 'A2', ts: 3 });
    expect(links.map((l) => l.title)).toEqual(['A2', 'B']);
    for (let i = 0; i < MAX_RECENT_LINKS + 5; i += 1) links = addRecentLink(links, { url: `https://s${i}.example`, ts: i });
    expect(links).toHaveLength(MAX_RECENT_LINKS);
    expect(addRecentLink(links, { url: 'javascript:1' })).toBe(links);
  });
  test('withTabs and withRecentLink keep the other half', () => {
    const base = withRecentLink({}, { url: 'https://a.example', title: 'A', ts: 5 });
    const merged = withTabs(base, snapshotTabs(state));
    expect(merged.recentLinks).toHaveLength(1);
    expect(merged.tabs).toHaveLength(2);
  });
  test('formatLinkAge', () => {
    const now = 10 * 3600 * 1000;
    expect(formatLinkAge(now - 30000, now)).toBe('just now');
    expect(formatLinkAge(now - 5 * 60000, now)).toBe('5m ago');
    expect(formatLinkAge(now - 3 * 3600000, now)).toBe('3h ago');
    expect(formatLinkAge(0, now)).toBe('');
  });
});
