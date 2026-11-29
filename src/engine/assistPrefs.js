export const REPLY_TOAST_KEY = 'mokha_reply_toast';
export const SECOND_SITE_KEY = 'mokha_second_site';

const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);

export function loadAssistPrefs(sites = [], storage = store()) {
  if (!storage) return { replyToast: true, secondSite: '' };
  const second = storage.getItem(SECOND_SITE_KEY) || '';
  return {
    replyToast: storage.getItem(REPLY_TOAST_KEY) !== 'off',
    secondSite: sites.some((site) => site.url === second) ? second : ''
  };
}

export function saveAssistPrefs(prefs, storage = store()) {
  if (!storage) return;
  storage.setItem(REPLY_TOAST_KEY, prefs.replyToast ? 'on' : 'off');
  storage.setItem(SECOND_SITE_KEY, prefs.secondSite || '');
}

export function pickSecondSite(sites, secondUrl, currentUrl, matchSite) {
  if (!secondUrl) return null;
  const second = sites.find((site) => site.url === secondUrl);
  if (!second) return null;
  const current = currentUrl && matchSite ? matchSite(currentUrl, sites) : null;
  return current && current.url === second.url ? null : second;
}
