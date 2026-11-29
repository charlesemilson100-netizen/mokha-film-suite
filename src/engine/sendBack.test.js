import { LAST_SITE_KEY, SENDBACK_MODE_KEY, SENDBACK_SUBMIT_KEY, describeSendResult, loadLastSite, loadSendBackPrefs, matchSite, rememberSite, saveSendBackPrefs } from './sendBack';

const SITES = [
  { id: 'higgs', label: 'Higgsfield', url: 'https://higgsfield.ai/' },
  { id: 'gpt', label: 'ChatGPT', url: 'https://chatgpt.com/' }
];
const makeStorage = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
};

describe('send-back prefs', () => {
  test('defaults to replace without auto-submit', () => {
    expect(loadSendBackPrefs(makeStorage())).toEqual({ mode: 'replace', submit: false });
  });
  test('round-trips append and submit', () => {
    const storage = makeStorage();
    saveSendBackPrefs({ mode: 'append', submit: true }, storage);
    expect(storage.data[SENDBACK_MODE_KEY]).toBe('append');
    expect(storage.data[SENDBACK_SUBMIT_KEY]).toBe('on');
    expect(loadSendBackPrefs(storage)).toEqual({ mode: 'append', submit: true });
  });
  test('garbage values fall back to safe defaults', () => {
    expect(loadSendBackPrefs(makeStorage({ [SENDBACK_MODE_KEY]: 'zzz', [SENDBACK_SUBMIT_KEY]: 'maybe' }))).toEqual({ mode: 'replace', submit: false });
  });
});

describe('last-used AI site', () => {
  test('matchSite matches by host and ignores unknown hosts', () => {
    expect(matchSite('https://www.chatgpt.com/c/123', SITES).id).toBe('gpt');
    expect(matchSite('https://example.com', SITES)).toBeNull();
  });
  test('remembers only known sites and reloads them', () => {
    const storage = makeStorage();
    expect(rememberSite('https://example.com', SITES, storage)).toBeNull();
    expect(storage.data[LAST_SITE_KEY]).toBeUndefined();
    rememberSite('https://chatgpt.com/c/abc', SITES, storage);
    expect(loadLastSite(SITES, storage).id).toBe('gpt');
  });
  test('falls back to the first site', () => {
    expect(loadLastSite(SITES, makeStorage()).id).toBe('higgs');
  });
});

describe('describeSendResult', () => {
  test('success, submitted, clipboard fallback and empty', () => {
    expect(describeSendResult({ success: true }, 'ChatGPT')).toEqual({ type: 'success', message: 'Prompt filled into ChatGPT ✓' });
    expect(describeSendResult({ success: true, submitted: true }, 'ChatGPT').message).toMatch(/submitted/);
    const fallback = describeSendResult({ success: false, copied: true, error: 'no-input' }, 'Gemini');
    expect(fallback.type).toBe('info');
    expect(fallback.message).toMatch(/Ctrl\+V/);
    expect(describeSendResult({ success: false, copied: false }).type).toBe('error');
  });
});
