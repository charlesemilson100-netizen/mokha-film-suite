export const PINS_KEY = 'mokha_browser_pins';
export const MAX_TABS = 8;
export const MAX_RECENT_LINKS = 30;
export const MAX_PINS = 24;

export function isHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

export function sameSite(a, b) {
  const ha = hostOf(a);
  return !!ha && ha === hostOf(b);
}

export function findTabForUrl(tabs, url) {
  if (!Array.isArray(tabs)) return null;
  return tabs.find((tab) => tab && sameSite(tab.url, url)) || null;
}

export function pinsFromSites(sites) {
  return (sites || []).map((site) => ({ id: site.id, label: site.label, url: site.url }));
}

function normalizePin(raw) {
  if (!raw || typeof raw !== 'object' || !isHttpUrl(raw.url)) return null;
  const url = String(raw.url).trim();
  const label = String(raw.label || hostOf(url) || url).trim().slice(0, 40);
  return { id: String(raw.id || `pin_${hostOf(url)}`), label, url };
}

export function normalizePins(raw, sites) {
  if (!Array.isArray(raw)) return pinsFromSites(sites);
  const seen = new Set();
  const pins = [];
  raw.forEach((item) => {
    const pin = normalizePin(item);
    if (pin && !seen.has(pin.id)) {
      seen.add(pin.id);
      pins.push(pin);
    }
  });
  return pins.slice(0, MAX_PINS);
}

export function loadPins(sites, storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  if (!storage) return pinsFromSites(sites);
  try {
    const raw = storage.getItem(PINS_KEY);
    if (!raw) return pinsFromSites(sites);
    return normalizePins(JSON.parse(raw), sites);
  } catch {
    return pinsFromSites(sites);
  }
}

export function savePins(pins, storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
  if (!storage) return;
  try {
    storage.setItem(PINS_KEY, JSON.stringify(pins));
  } catch {
    /* quota or privacy mode */
  }
}

export function isPinned(pins, url) {
  return (pins || []).some((pin) => stripTrailingSlash(pin.url) === stripTrailingSlash(url));
}

function stripTrailingSlash(url) {
  return String(url || '').replace(/\/+$/, '');
}

export function addPin(pins, { url, title } = {}) {
  if (!isHttpUrl(url) || isPinned(pins, url) || (pins || []).length >= MAX_PINS) return pins;
  const label = String(title || '').trim().split(/\s[-|–—]\s/)[0].slice(0, 24) || hostOf(url);
  return [...pins, { id: `pin_${Date.now().toString(36)}`, label, url }];
}

export function removePin(pins, id) {
  return (pins || []).filter((pin) => pin.id !== id);
}

export function snapshotTabs(state) {
  const tabs = Array.isArray(state && state.tabs) ? state.tabs : [];
  const kept = [];
  let activeIndex = 0;
  tabs.forEach((tab) => {
    if (!tab || !isHttpUrl(tab.url)) return;
    if (tab.id === state.activeId) activeIndex = kept.length;
    kept.push({ url: tab.url, title: String(tab.title || '').slice(0, 120) });
  });
  return { tabs: kept.slice(0, MAX_TABS), activeIndex: Math.min(activeIndex, Math.max(0, kept.length - 1)) };
}

export function addRecentLink(links, { url, title, ts } = {}) {
  if (!isHttpUrl(url)) return links || [];
  const entry = { url, title: String(title || hostOf(url)).slice(0, 120), ts: ts || Date.now() };
  const rest = (links || []).filter((link) => link.url !== url);
  return [entry, ...rest].slice(0, MAX_RECENT_LINKS);
}

export function normalizeMemory(raw) {
  const empty = { tabs: [], activeIndex: 0, recentLinks: [] };
  if (!raw || typeof raw !== 'object') return empty;
  const tabs = (Array.isArray(raw.tabs) ? raw.tabs : [])
    .filter((tab) => tab && isHttpUrl(tab.url))
    .slice(0, MAX_TABS)
    .map((tab) => ({ url: tab.url, title: String(tab.title || '').slice(0, 120) }));
  const activeIndex = Math.min(Math.max(0, Number(raw.activeIndex) || 0), Math.max(0, tabs.length - 1));
  const recentLinks = (Array.isArray(raw.recentLinks) ? raw.recentLinks : [])
    .filter((link) => link && isHttpUrl(link.url))
    .slice(0, MAX_RECENT_LINKS)
    .map((link) => ({ url: link.url, title: String(link.title || '').slice(0, 120), ts: Number(link.ts) || 0 }));
  return { tabs, activeIndex, recentLinks };
}

export function sameTabs(a, b) {
  const ta = (a && a.tabs) || [];
  const tb = (b && b.tabs) || [];
  if (ta.length !== tb.length) return false;
  if ((a && a.activeIndex) !== (b && b.activeIndex)) return false;
  return ta.every((tab, i) => tab.url === tb[i].url && (tab.title || '') === (tb[i].title || ''));
}

export function withTabs(memory, snapshot) {
  const current = normalizeMemory(memory);
  return { ...current, tabs: snapshot.tabs, activeIndex: snapshot.activeIndex };
}

export function withRecentLink(memory, link) {
  const current = normalizeMemory(memory);
  return { ...current, recentLinks: addRecentLink(current.recentLinks, link) };
}

export function formatLinkAge(ts, now = Date.now()) {
  const diff = Math.max(0, now - (Number(ts) || 0));
  const minutes = Math.floor(diff / 60000);
  if (!ts) return '';
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
