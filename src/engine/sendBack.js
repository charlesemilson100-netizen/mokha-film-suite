import { hostOf } from './browserTabs';

export const SENDBACK_MODE_KEY = 'mokha_sendback_mode';
export const SENDBACK_SUBMIT_KEY = 'mokha_sendback_submit';
export const LAST_SITE_KEY = 'mokha_browser_last_site';

const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);

export function loadSendBackPrefs(storage = store()) {
  if (!storage) return { mode: 'replace', submit: false };
  return {
    mode: storage.getItem(SENDBACK_MODE_KEY) === 'append' ? 'append' : 'replace',
    submit: storage.getItem(SENDBACK_SUBMIT_KEY) === 'on'
  };
}

export function saveSendBackPrefs(prefs, storage = store()) {
  if (!storage) return;
  storage.setItem(SENDBACK_MODE_KEY, prefs.mode === 'append' ? 'append' : 'replace');
  storage.setItem(SENDBACK_SUBMIT_KEY, prefs.submit ? 'on' : 'off');
}

export function matchSite(url, sites) {
  const host = hostOf(url);
  if (!host) return null;
  return (sites || []).find((site) => hostOf(site.url) === host) || null;
}

export function rememberSite(url, sites, storage = store()) {
  const site = matchSite(url, sites);
  if (site && storage) storage.setItem(LAST_SITE_KEY, site.url);
  return site;
}

export function loadLastSite(sites, storage = store()) {
  const saved = storage ? storage.getItem(LAST_SITE_KEY) : null;
  const site = saved ? matchSite(saved, sites) : null;
  return (site || (sites || [])[0] || { id: 'higgsfield', label: 'Higgsfield', url: 'https://higgsfield.ai/' });
}

export function describeSendResult(result, siteLabel) {
  const where = siteLabel || 'the browser';
  if (result && result.success) {
    return { type: 'success', message: result.submitted ? `Prompt sent to ${where} and submitted ✓` : `Prompt filled into ${where} ✓` };
  }
  if (result && result.copied) {
    return { type: 'info', message: `Prompt copied — click the prompt box in ${where} and press Ctrl+V` };
  }
  return { type: 'error', message: 'Nothing to send — the prompt is empty' };
}
