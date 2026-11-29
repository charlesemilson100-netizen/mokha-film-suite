import { loadAssistPrefs, pickSecondSite, saveAssistPrefs } from './assistPrefs';
import { matchSite } from './sendBack';

const sites = [
  { id: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/' },
  { id: 'gemini', label: 'Gemini', url: 'https://gemini.google.com/' }
];
const makeStorage = (data = {}) => ({ getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; } });

describe('assist prefs', () => {
  test('defaults: reply toast on, no second site', () => {
    expect(loadAssistPrefs(sites, makeStorage())).toEqual({ replyToast: true, secondSite: '' });
  });
  test('round-trips and drops unknown second sites', () => {
    const storage = makeStorage();
    saveAssistPrefs({ replyToast: false, secondSite: 'https://gemini.google.com/' }, storage);
    expect(loadAssistPrefs(sites, storage)).toEqual({ replyToast: false, secondSite: 'https://gemini.google.com/' });
    saveAssistPrefs({ replyToast: true, secondSite: 'https://nope.example/' }, storage);
    expect(loadAssistPrefs(sites, storage).secondSite).toBe('');
  });
  test('second site is skipped when the current tab is already on it', () => {
    expect(pickSecondSite(sites, 'https://gemini.google.com/', 'https://chatgpt.com/c/1', matchSite).id).toBe('gemini');
    expect(pickSecondSite(sites, 'https://gemini.google.com/', 'https://gemini.google.com/app', matchSite)).toBeNull();
    expect(pickSecondSite(sites, '', 'https://chatgpt.com/', matchSite)).toBeNull();
  });
});
