import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../ui/Icon';
import { CAPTURE_TARGETS, canCapture } from '../../engine/capture';
import { REFINE_ACTIONS, buildRefineRequest, cleanReply, waitForStableReply } from '../../engine/refine';
import { loadAssistPrefs, pickSecondSite, saveAssistPrefs } from '../../engine/assistPrefs';
import { applyCast, buildCastBlock, estimateTokens, loadCastPrefs, resolveCast, saveCastPrefs } from '../../engine/castContext';
import { describeSendResult, loadSendBackPrefs, matchSite, rememberSite, saveSendBackPrefs } from '../../engine/sendBack';
import {
  MAX_TABS,
  addPin,
  findTabForUrl,
  formatLinkAge,
  isHttpUrl,
  isPinned,
  loadPins,
  normalizeMemory,
  removePin,
  sameSite,
  sameTabs,
  savePins,
  snapshotTabs,
  withRecentLink,
  withTabs
} from '../../engine/browserTabs';

const RESULT_SOURCE_LABEL = {
  selection: 'your selection',
  assistant: 'the latest AI reply',
  block: 'the last text block on the page',
  clipboard: 'your clipboard'
};

export const STUDIO_BROWSER_SITES = [
  { id: 'higgsfield', label: 'Higgsfield', url: 'https://higgsfield.ai/' },
  { id: 'imagineart', label: 'ImagineArt', url: 'https://www.imagine.art/' },
  { id: 'midjourney', label: 'Midjourney', url: 'https://www.midjourney.com/app' },
  { id: 'runway', label: 'Runway', url: 'https://app.runwayml.com/' },
  { id: 'kling', label: 'Kling', url: 'https://klingai.com/' },
  { id: 'luma', label: 'Luma', url: 'https://lumalabs.ai/dream-machine' },
  { id: 'leonardo', label: 'Leonardo', url: 'https://app.leonardo.ai/' },
  { id: 'chatgpt', label: 'ChatGPT', url: 'https://chatgpt.com/' },
  { id: 'gemini', label: 'Gemini', url: 'https://gemini.google.com/' }
];

const DEFAULT_HOME = STUDIO_BROWSER_SITES[0].url;

// Which project's tabs the native browser currently holds. Lives outside the
// component so closing and reopening the panel does not reload the tabs.
let loadedProjectId = null;

function getBrowserApi() {
  return window.electronAPI && window.electronAPI.browser ? window.electronAPI.browser : null;
}

function isAbortError(err) {
  const msg = String((err && err.message) || err || '');
  return msg.includes('ERR_ABORTED') || msg.includes('(-3)');
}

export function StudioBrowser({
  getPromptText,
  seedUrl,
  seedNonce,
  seedReuse = true,
  seedFill = '',
  seedRefine = '',
  characters = [],
  locations = [],
  getRefineSource,
  getPreviousShot,
  onApplyResult,
  projectId,
  memory,
  onMemoryChange,
  onCapture,
  seedPrompt,
  onClose,
  onToast,
  panelMode = 'half',
  dockSide = 'right',
  onDockSideChange,
  smartPaste,
  onPanelModeChange,
  onSendToEditor,
  suspended = false
}) {
  const api = getBrowserApi();
  const viewportRef = useRef(null);
  const bootedRef = useRef(false);
  const [urlDraft, setUrlDraft] = useState(seedUrl || DEFAULT_HOME);
  const [tabs, setTabs] = useState([]);
  const [activeTabId, setActiveTabId] = useState(null);
  const [pins, setPins] = useState(() => loadPins(STUDIO_BROWSER_SITES));
  const [showLinks, setShowLinks] = useState(false);
  const [capture, setCapture] = useState(null);
  const [sendPrefs, setSendPrefs] = useState(() => loadSendBackPrefs());
  const [assistPrefs, setAssistPrefs] = useState(() => loadAssistPrefs(STUDIO_BROWSER_SITES));
  const assistPrefsRef = useRef(assistPrefs);
  assistPrefsRef.current = assistPrefs;
  const watchTokenRef = useRef(0);
  const [castPrefs, setCastPrefs] = useState(() => loadCastPrefs());
  const [castExcluded, setCastExcluded] = useState([]);
  const [result, setResult] = useState(null);
  const [pulling, setPulling] = useState(false);
  const [waitingReply, setWaitingReply] = useState(false);
  const [customRefine, setCustomRefine] = useState(null);
  const waitTokenRef = useRef(0);
  const castRef = useRef(null);
  const watchReplyRef = useRef(null);
  const openCaptureRef = useRef(null);
  const projectIdRef = useRef(projectId);
  const memoryRef = useRef(memory);
  const onMemoryChangeRef = useRef(onMemoryChange);
  const savingRef = useRef(false);
  const lastSavedRef = useRef(null);
  const seenUrlsRef = useRef(new Set());
  projectIdRef.current = projectId;
  memoryRef.current = memory;
  onMemoryChangeRef.current = onMemoryChange;
  const [title, setTitle] = useState('Studio Browser');
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [lastPrompt, setLastPrompt] = useState(seedPrompt || '');

  const notify = useCallback((message, type = 'success', options) => {
    if (typeof onToast === 'function') onToast(message, type, options);
  }, [onToast]);

  const sendPrefsRef = useRef(sendPrefs);
  sendPrefsRef.current = sendPrefs;
  castRef.current = { characters, locations, excluded: castExcluded, placement: castPrefs.placement };

  const composeOutgoing = (text) => {
    const cast = castRef.current;
    if (!cast || cast.placement === 'off') return { text, attached: [] };
    const items = resolveCast(text, cast).filter((item) => !cast.excluded.includes(item.key));
    const block = buildCastBlock(items, cast, cast.excluded);
    return { text: applyCast(text, block, cast.placement), attached: block ? items : [] };
  };

  const updateCastPrefs = (patch) => {
    const next = { ...castPrefs, ...patch };
    setCastPrefs(next);
    saveCastPrefs(next);
  };
  const toggleCastItem = (key) => {
    setCastExcluded((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const updateSendPrefs = (patch) => {
    const next = { ...sendPrefs, ...patch };
    setSendPrefs(next);
    saveSendBackPrefs(next);
  };

  const waitForActivePage = useCallback(async () => {
    if (!api) return;
    for (let i = 0; i < 40; i += 1) {
      const state = await api.getState();
      if (state && !state.isLoading) break;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }, [api]);

  const sendPromptNow = useCallback(async (text, { retries = 0, raw = false, forceSubmit = false, forceMode = null, quiet = false } = {}) => {
    if (!api) return null;
    const prefs = sendPrefsRef.current;
    const composed = raw ? { text, attached: [] } : composeOutgoing(text);
    let result = null;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      result = await api.pastePrompt({ text: composed.text, mode: forceMode || prefs.mode, submit: forceSubmit || prefs.submit });
      if (result && (result.success || result.error !== 'no-input')) break;
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
    const state = await api.getState();
    const site = state ? matchSite(state.url, STUDIO_BROWSER_SITES) : null;
    const info = describeSendResult(result, site ? site.label : 'the page');
    const castNote = composed.attached.length && result && result.success ? ` (with cast: ${composed.attached.map((item) => item.name).join(', ')})` : '';
    if (!quiet || !(result && result.success)) notify(info.message + castNote, info.type === 'info' ? 'success' : info.type);
    if (!raw && result && result.success && typeof watchReplyRef.current === 'function') watchReplyRef.current();
    return result;
  }, [api, notify]);

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const pullResult = useCallback(async () => {
    if (!api || typeof api.readResult !== 'function') {
      notify('Pull result needs the desktop app', 'error');
      return null;
    }
    setPulling(true);
    try {
      const read = await api.readResult();
      let text = String((read && read.text) || '');
      let source = (read && read.source) || 'none';
      if (text && source !== 'selection') text = cleanReply(text);
      if (!text) {
        try {
          text = String((await navigator.clipboard.readText()) || '').trim();
        } catch (_) {
          text = '';
        }
        if (text) {
          source = 'clipboard';
          notify('No reply found on the page — using your clipboard instead', 'info');
        }
      }
      if (!text) {
        notify('No reply found. Select the text on the page (or copy it), then click Pull result', 'error');
        return null;
      }
      const found = { text, source, generating: !!(read && read.generating) };
      setResult(found);
      if (found.generating) notify('The site is still writing — pull again when it finishes', 'warning');
      return found;
    } finally {
      setPulling(false);
    }
  }, [api, notify]);

  const castBlockFor = (text) => {
    const cast = castRef.current;
    const items = resolveCast(text, cast).filter((item) => !cast.excluded.includes(item.key));
    return buildCastBlock(items, cast, cast.excluded);
  };

  const runRefine = useCallback(async (actionId, customText = '') => {
    if (!api || typeof api.readResult !== 'function') {
      notify('AI refine needs the desktop app', 'error');
      return;
    }
    const source = String((typeof getRefineSource === 'function' ? getRefineSource() : '') || '').trim();
    if (!source) {
      notify('Write or build a prompt in the editor first', 'error');
      return;
    }
    const castBlock = castBlockFor(source);
    const previous = typeof getPreviousShot === 'function' ? String(getPreviousShot() || '') : '';
    const request = buildRefineRequest(actionId, source, { castBlock, custom: customText, previous });
    if (!request) {
      notify(actionId === 'continue' ? 'There is no previous shot to continue from yet' : actionId === 'cast' ? 'No characters or locations are mentioned in this prompt — mention one with @ first' : 'Type an instruction first', 'error');
      return;
    }
    const token = ++waitTokenRef.current;
    watchTokenRef.current += 1;
    setResult(null);
    setWaitingReply(true);
    try {
      const beforeRead = await api.readResult().catch(() => null);
      const beforeText = beforeRead && beforeRead.source !== 'selection' ? String(beforeRead.text || '') : '';
      const sent = await sendPromptNow(request, { raw: true, forceSubmit: true, forceMode: 'replace', retries: 3, quiet: true });
      if (!sent || !sent.success) return;
      notify('Refine request sent — waiting for the reply…', 'info');
      const reply = await waitForStableReply(() => api.readResult(), {
        beforeText,
        isActive: () => token === waitTokenRef.current
      });
      if (token !== waitTokenRef.current) return;
      if (reply) {
        setResult({ text: cleanReply(reply), source: 'assistant', generating: false });
        notify('Reply ready — review it below', 'success');
        return;
      }
      notify('Still waiting on the site — click Pull result when the reply is done', 'warning');
    } finally {
      if (token === waitTokenRef.current) setWaitingReply(false);
    }
  }, [api, notify, getRefineSource, getPreviousShot, sendPromptNow]);

  const watchReply = useCallback(async () => {
    if (!api || typeof api.readResult !== 'function' || !assistPrefsRef.current.replyToast) return;
    const token = ++watchTokenRef.current;
    const before = await api.readResult().catch(() => null);
    const beforeText = before && before.source !== 'selection' ? String(before.text || '') : '';
    const reply = await waitForStableReply(() => api.readResult(), {
      beforeText,
      intervalMs: 2000,
      timeoutMs: 120000,
      isActive: () => token === watchTokenRef.current && assistPrefsRef.current.replyToast
    });
    if (!reply || token !== watchTokenRef.current) return;
    notify('The AI finished replying', 'success', {
      action: { label: 'Pull result', onClick: () => { pullResult(); } }
    });
  }, [api, notify, pullResult]);
  watchReplyRef.current = watchReply;

  const updateAssistPrefs = (patch) => {
    const next = { ...assistPrefs, ...patch };
    setAssistPrefs(next);
    saveAssistPrefs(next);
    if (patch.replyToast === false) watchTokenRef.current += 1;
  };

  const stopWaiting = () => {
    waitTokenRef.current += 1;
    setWaitingReply(false);
  };

  const applyResult = (mode) => {
    if (!result || typeof onApplyResult !== 'function') return;
    if (onApplyResult(result.text, mode)) setResult(null);
  };

  const saveResultToLibrary = () => {
    if (!result || typeof onCapture !== 'function') return;
    const ok = onCapture('prompt', { text: result.text, title: '', url: currentUrl });
    if (ok) setResult(null);
  };

  const readPrompt = useCallback(() => {
    const fromProp = typeof getPromptText === 'function' ? getPromptText() : '';
    return String(fromProp || lastPrompt || '').trim();
  }, [getPromptText, lastPrompt]);

  const reportBounds = useCallback(async () => {
    if (!api || !viewportRef.current) return null;
    const rect = viewportRef.current.getBoundingClientRect();
    const bounds = {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.round(rect.width),
      height: Math.round(rect.height)
    };
    await api.setBounds(bounds);
    return bounds;
  }, [api]);

  const applyState = useCallback((state) => {
    if (!state) return;
    if (typeof state.url === 'string' && state.url) setUrlDraft(state.url);
    if (typeof state.title === 'string' && state.title) setTitle(state.title);
    setCanGoBack(!!state.canGoBack);
    setCanGoForward(!!state.canGoForward);
    setIsLoading(!!state.isLoading);
    if (Array.isArray(state.tabs)) setTabs(state.tabs);
    setActiveTabId(state.activeId || null);
    if (state.url) rememberSite(state.url, STUDIO_BROWSER_SITES);
  }, []);

  const persistFromState = useCallback((state) => {
    const save = onMemoryChangeRef.current;
    if (!savingRef.current || typeof save !== 'function' || !state) return;
    const pid = projectIdRef.current;
    const snap = snapshotTabs(state);
    if (snap.tabs.length > 0 && !sameTabs(snap, lastSavedRef.current)) {
      lastSavedRef.current = snap;
      save(pid, (prev) => withTabs(prev, snap));
    }
    (state.tabs || []).forEach((tab) => {
      if (tab.isLoading || !isHttpUrl(tab.url) || !tab.title || seenUrlsRef.current.has(tab.url)) return;
      seenUrlsRef.current.add(tab.url);
      save(pid, (prev) => withRecentLink(prev, { url: tab.url, title: tab.title }));
    });
  }, []);

  const syncProjectTabs = useCallback(async () => {
    if (!api) return;
    if (loadedProjectId === projectIdRef.current) {
      applyState(await api.getState());
      savingRef.current = true;
      return;
    }
    savingRef.current = false;
    const mem = normalizeMemory(memoryRef.current);
    const result = await api.restoreTabs({ tabs: mem.tabs, activeIndex: mem.activeIndex });
    loadedProjectId = projectIdRef.current;
    seenUrlsRef.current = new Set(mem.tabs.map((tab) => tab.url));
    lastSavedRef.current = { tabs: mem.tabs, activeIndex: mem.activeIndex };
    if (result && result.state) applyState(result.state);
    savingRef.current = true;
  }, [api, applyState]);

  const openUrlSmart = useCallback(async (url, { reuse = true } = {}) => {
    if (!api || !url) return;
    const state = await api.getState();
    const existing = reuse ? findTabForUrl(state.tabs, url) : null;
    if (existing) {
      if (existing.id !== state.activeId) await api.activateTab(existing.id);
      return;
    }
    const result = await api.newTab(url);
    if (!result || !result.success) {
      notify((result && result.error) || 'Could not open a new tab', 'error');
      await api.navigate(url);
    }
  }, [api, notify]);

  const sendToBoth = useCallback(async () => {
    const text = readPrompt();
    if (!text) {
      notify('No prompt to send — build one in the editor first', 'error');
      return;
    }
    const state = await api.getState();
    const second = pickSecondSite(STUDIO_BROWSER_SITES, assistPrefsRef.current.secondSite, state && state.url, matchSite);
    if (!second) {
      notify('Pick a second site that is different from this tab', 'error');
      return;
    }
    setLastPrompt(text);
    const first = await sendPromptNow(text);
    if (!first || !first.success) return;
    await openUrlSmart(second.url, { reuse: true });
    await waitForActivePage();
    await sendPromptNow(text, { retries: 8 });
    notify(`Sent to both — switch tabs to compare the replies`, 'success');
  }, [api, notify, readPrompt, sendPromptNow, openUrlSmart, waitForActivePage]);


  useEffect(() => {
    if (seedPrompt) setLastPrompt(seedPrompt);
  }, [seedPrompt]);

  // When the panel mode changes, re-sync BrowserView bounds after layout.
  useEffect(() => {
    const t = setTimeout(() => { reportBounds(); }, 80);
    return () => clearTimeout(t);
  }, [panelMode, dockSide, reportBounds]);

  // Hide native BrowserView while HTML overlays are open (BrowserView paints above DOM).
  useEffect(() => {
    if (!api || !bootedRef.current) return undefined;
    if (suspended) {
      api.hide().catch(() => {});
      return undefined;
    }
    let cancelled = false;
    (async () => {
      const bounds = await reportBounds();
      if (cancelled) return;
      await api.show(bounds || undefined);
    })().catch(() => {});
    return () => { cancelled = true; };
  }, [suspended, api, reportBounds]);

  // Open the seed URL (in a tab) when the app asks while the panel stays mounted.
  useEffect(() => {
    if (!api || !seedUrl || !bootedRef.current) return;
    (async () => {
      await openUrlSmart(seedUrl, { reuse: seedReuse });
      await reportBounds();
      if (seedFill) {
        await waitForActivePage();
        await sendPromptNow(seedFill, { retries: 8 });
      }
      if (seedRefine) {
        await waitForActivePage();
        await runRefine(seedRefine);
      }
    })().catch((err) => {
      if (!isAbortError(err)) notify('Navigation failed', 'error');
    });
  }, [seedNonce]);

  // Swap in the new project's saved tabs when the active project changes.
  useEffect(() => {
    if (!api || !bootedRef.current || loadedProjectId === projectId) return;
    syncProjectTabs().then(() => reportBounds()).catch(() => {});
  }, [projectId]);

  // Mount once: show BrowserView, navigate to the seed URL, subscribe to state.
  useEffect(() => {
    if (!api) return undefined;
    let cancelled = false;
    let unsubscribe = () => {};

    const boot = async () => {
      if (bootedRef.current) {
        await reportBounds();
        return;
      }
      bootedRef.current = true;
      await syncProjectTabs();
      if (cancelled) return;
      const bounds = await reportBounds();
      if (cancelled) return;
      await api.show(bounds || undefined);
      if (seedUrl) await openUrlSmart(seedUrl, { reuse: seedReuse });
      if (cancelled) return;
      if (seedUrl && seedFill) {
        await waitForActivePage();
        if (cancelled) return;
        await sendPromptNow(seedFill, { retries: 8 });
      }
      if (seedUrl && seedRefine) {
        await waitForActivePage();
        if (cancelled) return;
        await runRefine(seedRefine);
      }
      if (cancelled) return;
      try {
        const state = await api.getState();
        if (!cancelled) applyState(state);
      } catch (_) {
        /* ignore */
      }
    };

    boot().catch((err) => {
      if (cancelled || isAbortError(err)) return;
      console.error('Studio Browser failed to open', err);
      notify('Could not open Studio Browser', 'error');
    });

    unsubscribe = api.onState((state) => {
      if (cancelled) return;
      applyState(state);
      persistFromState(state);
    });

    let unsubscribeCapture = () => {};
    if (typeof api.onCaptureRequest === 'function') {
      unsubscribeCapture = api.onCaptureRequest((payload) => {
        if (!cancelled && openCaptureRef.current) openCaptureRef.current(payload || {});
      });
    }

    const onResize = () => { reportBounds(); };
    window.addEventListener('resize', onResize);

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined' && viewportRef.current) {
      resizeObserver = new ResizeObserver(() => { reportBounds(); });
      resizeObserver.observe(viewportRef.current);
    }

    const t = setTimeout(() => { reportBounds(); }, 120);

    return () => {
      cancelled = true;
      clearTimeout(t);
      window.removeEventListener('resize', onResize);
      if (resizeObserver) resizeObserver.disconnect();
      unsubscribe();
      unsubscribeCapture();
      savingRef.current = false;
      bootedRef.current = false;
      api.hide().catch(() => {});
    };
  }, [api]);

  const handleNavigateSubmit = async (event) => {
    event.preventDefault();
    if (!api) return;
    try {
      await api.navigate(urlDraft);
      await reportBounds();
    } catch (err) {
      if (!isAbortError(err)) notify('Navigation failed', 'error');
    }
  };

  const openSite = async (site) => {
    if (!api) return;
    setUrlDraft(site.url);
    try {
      await openUrlSmart(site.url, { reuse: true });
      await reportBounds();
    } catch (err) {
      if (!isAbortError(err)) notify('Could not open that site', 'error');
    }
  };

  const handleNewTab = async () => {
    if (!api) return;
    const result = await api.newTab(DEFAULT_HOME);
    if (!result || !result.success) notify((result && result.error) || 'Tab limit reached', 'error');
    else await reportBounds();
  };

  const handleCloseTab = (event, id) => {
    event.stopPropagation();
    if (api) api.closeTab(id);
  };

  const activeTab = tabs.find((tab) => tab.id === activeTabId) || null;
  const currentUrl = (activeTab && activeTab.url) || '';
  const castSource = [readPrompt(), typeof getRefineSource === 'function' ? getRefineSource() : ''].filter(Boolean).join('\n');
  const castItems = resolveCast(castSource, { characters, locations });
  const castTokens = estimateTokens(buildCastBlock(castItems, { characters, locations }, castExcluded));
  const currentlyPinned = isPinned(pins, currentUrl);
  const activePinId = (pins.find((pin) => sameSite(pin.url, currentUrl)) || {}).id || null;
  const recentLinks = normalizeMemory(memory).recentLinks;

  const openCapture = async (prefill) => {
    let text = prefill && typeof prefill.text === 'string' ? prefill.text : '';
    if (!prefill && api && typeof api.getSelection === 'function') {
      try {
        const result = await api.getSelection();
        text = String((result && result.text) || '').trim();
      } catch (_) {
        text = '';
      }
    }
    setShowLinks(false);
    setCapture({
      text,
      imageUrl: (prefill && prefill.imageUrl) || '',
      title: (prefill && prefill.pageTitle) || (activeTab && activeTab.title) || '',
      url: (prefill && prefill.pageUrl) || currentUrl
    });
  };
  openCaptureRef.current = openCapture;

  const submitCapture = (target) => {
    if (!capture || typeof onCapture !== 'function') return;
    const ok = onCapture(target, capture);
    if (ok) setCapture(null);
  };

  const updatePins = (next) => {
    setPins(next);
    savePins(next);
  };

  const togglePinCurrent = () => {
    if (!isHttpUrl(currentUrl)) return;
    if (currentlyPinned) {
      const match = pins.find((pin) => isPinned([pin], currentUrl));
      if (match) updatePins(removePin(pins, match.id));
    } else {
      updatePins(addPin(pins, { url: currentUrl, title: (activeTab && activeTab.title) || '' }));
    }
  };

  const clearRecentLinks = () => {
    if (typeof onMemoryChange === 'function') onMemoryChange(projectId, (prev) => ({ ...normalizeMemory(prev), recentLinks: [] }));
  };

  const handlePastePrompt = async () => {
    const text = readPrompt();
    if (!text) {
      notify('No prompt to paste — copy one from the editor first', 'error');
      return;
    }
    setLastPrompt(text);
    if (!api) {
      try {
        await navigator.clipboard.writeText(text);
        notify('Prompt copied — paste with Ctrl+V in Studio Browser (desktop app)', 'success');
      } catch {
        notify('Could not copy prompt', 'error');
      }
      return;
    }
    await sendPromptNow(text);
  };

  const shortcutRef = useRef({});
  shortcutRef.current = { pull: pullResult, paste: () => (assistPrefs.secondSite ? sendToBoth() : handlePastePrompt()) };
  useEffect(() => {
    const onWindowPull = () => shortcutRef.current.pull();
    window.addEventListener('mokha:pull-result', onWindowPull);
    const unsubs = [];
    if (api && typeof api.onPullShortcut === 'function') unsubs.push(api.onPullShortcut(() => shortcutRef.current.pull()));
    if (api && typeof api.onPasteShortcut === 'function') unsubs.push(api.onPasteShortcut(() => shortcutRef.current.paste()));
    return () => {
      window.removeEventListener('mokha:pull-result', onWindowPull);
      unsubs.forEach((off) => { if (typeof off === 'function') off(); });
    };
  }, [api]);


  const handleCopyPrompt = async () => {
    const text = readPrompt();
    if (!text) {
      notify('No prompt available', 'error');
      return;
    }
    setLastPrompt(text);
    try {
      await navigator.clipboard.writeText(text);
      notify('Prompt copied ✓', 'success');
    } catch {
      notify('Could not copy prompt', 'error');
    }
  };

  const handleSendToEditor = async () => {
    if (typeof onSendToEditor !== 'function') return;
    let text = '';
    if (api && typeof api.getSelection === 'function') {
      try {
        const result = await api.getSelection();
        text = String((result && result.text) || '').trim();
      } catch (_) {
        text = '';
      }
    }
    if (!text) {
      try {
        text = String(await navigator.clipboard.readText() || '').trim();
      } catch {
        text = '';
      }
    }
    if (!text) {
      notify('Select text on the page (or copy it), then click Send to Editor', 'error');
      return;
    }
    onSendToEditor(text);
    notify('Sent selection to editor ✓', 'success');
  };

  const setMode = (mode) => {
    if (typeof onPanelModeChange === 'function') onPanelModeChange(mode);
  };

  if (!api) {
    return (
      <div className="flex flex-col h-full w-full bg-panel-light dark:bg-panel-dark border border-border-light dark:border-border-dark rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border-light dark:border-border-dark">
          <div className="flex items-center gap-2">
            <Icon name="Globe" size={18} className="text-primary" />
            <h2 className="text-sm font-bold">Studio Browser</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-input-light dark:hover:bg-input-dark text-textMuted-light dark:text-textMuted-dark">
            <Icon name="X" size={16} />
          </button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
          <Icon name="Monitor" size={40} className="text-primary" />
          <p className="text-sm text-textMuted-light dark:text-textMuted-dark max-w-md">
            Studio Browser runs inside the MOKHA FILM Suite desktop app so links never leave the app.
          </p>
          <p className="text-xs text-textMuted-light dark:text-textMuted-dark">
            Open the installed desktop app (or run <span className="font-mono">npm run electron-dev</span>) to use the embedded browser.
          </p>
          <div className="flex flex-wrap gap-2 justify-center mt-2">
            {STUDIO_BROWSER_SITES.map((site) => (
              <span
                key={site.id}
                className="text-[10px] font-bold px-3 py-1.5 rounded-full border border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark"
              >
                {site.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-smartpaste-ignore="true" className="flex flex-col h-full w-full min-h-0 bg-panel-light dark:bg-panel-dark border border-border-light dark:border-border-dark rounded-xl overflow-hidden shadow-sm">
      <div className="shrink-0 border-b border-border-light dark:border-border-dark bg-input-light/60 dark:bg-input-dark/40">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2">
          <div className="flex items-center gap-1 shrink-0">
            <button type="button" disabled={!canGoBack} onClick={() => api.back()} className="p-2 rounded-lg border border-border-light dark:border-border-dark disabled:opacity-30 hover:text-primary transition-colors" title="Back">
              <Icon name="ArrowLeft" size={14} />
            </button>
            <button type="button" disabled={!canGoForward} onClick={() => api.forward()} className="p-2 rounded-lg border border-border-light dark:border-border-dark disabled:opacity-30 hover:text-primary transition-colors" title="Forward">
              <Icon name="ArrowRight" size={14} />
            </button>
            <button type="button" onClick={() => api.reload()} className="p-2 rounded-lg border border-border-light dark:border-border-dark hover:text-primary transition-colors" title="Reload">
              <Icon name="RefreshCw" size={14} className={isLoading ? 'animate-spin' : ''} />
            </button>
            <button type="button" onClick={() => api.home()} className="p-2 rounded-lg border border-border-light dark:border-border-dark hover:text-primary transition-colors" title="Home">
              <Icon name="Home" size={14} />
            </button>
          </div>

          <form onSubmit={handleNavigateSubmit} className="flex-1 flex items-center gap-2 min-w-[180px]">
            <div className="flex-1 flex items-center gap-2 bg-base-light dark:bg-base-dark border border-border-light dark:border-border-dark rounded-lg px-3 py-1.5 min-w-0">
              <Icon name="Globe" size={14} className="text-textMuted-light dark:text-textMuted-dark shrink-0" />
              <input
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                className="bg-transparent outline-none text-xs font-mono text-textMain-light dark:text-textMain-dark w-full min-w-0"
                placeholder="https://..."
                spellCheck={false}
              />
            </div>
            <button type="submit" className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-white hover:bg-primaryHover transition-colors">
              Go
            </button>
          </form>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setMode('half')}
              className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${panelMode === 'half' || panelMode === 'custom' ? 'bg-primary/15 text-primary border-primary/40' : 'border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark'}`}
              title="Half panel"
            >
              <span className="inline-flex items-center gap-1"><Icon name="Columns" size={12} />Half</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('full')}
              className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${panelMode === 'full' ? 'bg-primary/15 text-primary border-primary/40' : 'border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark'}`}
              title="Full panel"
            >
              <span className="inline-flex items-center gap-1"><Icon name="Maximize" size={12} />Full</span>
            </button>
            {typeof onDockSideChange === 'function' && (
              <button
                type="button"
                data-testid="dock-side-toggle"
                disabled={panelMode === 'full'}
                onClick={() => onDockSideChange(dockSide === 'left' ? 'right' : 'left')}
                className="px-2 py-1.5 rounded-lg text-[10px] font-bold border border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark hover:text-primary hover:border-primary/40 disabled:opacity-30 transition-colors"
                title={dockSide === 'left' ? 'Dock browser on the right' : 'Dock browser on the left'}
              >
                <span className="inline-flex items-center gap-1"><Icon name={dockSide === 'left' ? 'ArrowRight' : 'ArrowLeft'} size={12} />{dockSide === 'left' ? 'Right' : 'Left'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {smartPaste && (
              <button type="button" data-testid="send-to-field" onClick={() => smartPaste.sendToField()} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors" title="Send selected/copied text into the field you were typing in (Ctrl+Shift+V)">
                <span className="inline-flex items-center gap-1"><Icon name="Send" size={12} />Send to field</span>
              </button>
            )}
            {typeof onCapture === 'function' && (
              <button type="button" data-testid="capture-open" onClick={() => openCapture()} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 hover:bg-amber-500/25 transition-colors" title="Save the selection or page into your Library, Characters, Locations or Scenes">
                <span className="inline-flex items-center gap-1"><Icon name="Camera" size={12} />Capture</span>
              </button>
            )}
            <button type="button" onClick={handleSendToEditor} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-500/15 text-cyan-500 border border-cyan-500/30 hover:bg-cyan-500/25 transition-colors" title="Send selected/copied text to the editor">
              <span className="inline-flex items-center gap-1"><Icon name="Send" size={12} />Send to Editor</span>
            </button>
            <button type="button" onClick={handleCopyPrompt} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-border-light dark:border-border-dark hover:border-primary/40 transition-colors" title="Copy current prompt">
              Copy
            </button>
            <button type="button" onClick={handlePastePrompt} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-accent/15 text-accent border border-accent/30 hover:bg-accent/25 transition-colors" title="Paste prompt into the focused field on the page (Ctrl+Shift+P)">
              Paste Prompt
            </button>
            {assistPrefs.secondSite && (
              <button type="button" data-testid="send-both" onClick={sendToBoth} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-violet-500/15 text-violet-400 border border-violet-500/30 hover:bg-violet-500/25 transition-colors" title="Send the prompt here and to your second site, then compare the replies">
                Send to both
              </button>
            )}
            <button type="button" onClick={onClose} className="p-2 rounded-lg border border-border-light dark:border-border-dark hover:text-red-400 transition-colors" title="Close Studio Browser">
              <Icon name="X" size={14} />
            </button>
          </div>
        </div>

        <div className="flex items-end gap-1 px-3 pb-1 overflow-x-auto custom-scrollbar" data-testid="tab-strip">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              data-testid="browser-tab"
              data-active={tab.id === activeTabId ? 'true' : 'false'}
              onClick={() => { if (tab.id !== activeTabId) api.activateTab(tab.id); }}
              title={tab.url}
              className={`group shrink-0 flex items-center gap-1.5 max-w-[190px] pl-2.5 pr-1 py-1 rounded-lg border text-[10px] font-bold cursor-pointer transition-colors ${
                tab.id === activeTabId
                  ? 'bg-primary/15 text-primary border-primary/40'
                  : 'border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark hover:border-primary/40'
              }`}
            >
              {tab.isLoading && <Icon name="RefreshCw" size={10} className="animate-spin shrink-0" />}
              <span className="truncate">{tab.title || tab.url}</span>
              <button
                type="button"
                data-testid="tab-close"
                onClick={(e) => handleCloseTab(e, tab.id)}
                className="shrink-0 p-0.5 rounded hover:bg-red-500/20 hover:text-red-400"
                title="Close tab"
              >
                <Icon name="X" size={10} />
              </button>
            </div>
          ))}
          <button
            type="button"
            data-testid="tab-new"
            disabled={tabs.length >= MAX_TABS}
            onClick={handleNewTab}
            className="shrink-0 p-1.5 rounded-lg border border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark hover:text-primary hover:border-primary/40 disabled:opacity-30 transition-colors"
            title={tabs.length >= MAX_TABS ? `Up to ${MAX_TABS} tabs` : 'New tab'}
          >
            <Icon name="Plus" size={11} />
          </button>
        </div>

        <div className="flex items-center gap-2 px-3 pb-2 overflow-x-auto custom-scrollbar" data-testid="pins-row">
          <span className="text-[9px] font-black uppercase tracking-widest text-textMuted-light dark:text-textMuted-dark shrink-0">
            Pinned
          </span>
          {pins.map((pin) => (
            <span
              key={pin.id}
              data-testid="pin-chip"
              className={`group shrink-0 inline-flex items-center rounded-full border text-[10px] font-bold transition-colors ${
                activePinId === pin.id
                  ? 'bg-primary/15 text-primary border-primary/40'
                  : 'border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark hover:border-primary/40 hover:text-primary'
              }`}
            >
              <button type="button" onClick={() => openSite(pin)} className="pl-2.5 pr-1.5 py-1" title={pin.url}>
                {pin.label}
              </button>
              <button
                type="button"
                data-testid="pin-remove"
                onClick={() => updatePins(removePin(pins, pin.id))}
                className="hidden group-hover:inline-flex pr-1.5 hover:text-red-400"
                title="Unpin"
              >
                <Icon name="X" size={9} />
              </button>
            </span>
          ))}
          <button
            type="button"
            data-testid="pin-toggle"
            disabled={!isHttpUrl(currentUrl)}
            onClick={togglePinCurrent}
            className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] font-bold transition-colors disabled:opacity-30 ${currentlyPinned ? 'border-primary/40 text-primary bg-primary/10' : 'border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark hover:text-primary hover:border-primary/40'}`}
            title={currentlyPinned ? 'Unpin this page' : 'Pin this page'}
          >
            <Icon name="Pin" size={10} />{currentlyPinned ? 'Pinned' : 'Pin page'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 px-3 pb-2" data-testid="ai-row">
          <span className="text-[9px] font-black uppercase tracking-widest text-textMuted-light dark:text-textMuted-dark shrink-0">
            AI assist
          </span>
          <button
            type="button"
            data-testid="pull-result"
            onClick={pullResult}
            disabled={pulling}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-500 text-[10px] font-bold hover:bg-emerald-500/20 transition-colors disabled:opacity-50"
            title="Bring the AI's latest reply (or your selection) back into the editor (Ctrl+Shift+L)"
          >
            <Icon name="Sparkles" size={10} />{pulling ? 'Reading…' : 'Pull result'}
          </button>
          {REFINE_ACTIONS.map((action) => (
            <button
              key={action.id}
              type="button"
              data-testid="refine-chip"
              data-action={action.id}
              disabled={waitingReply}
              onClick={() => (action.custom ? setCustomRefine((v) => (v === null ? '' : null)) : runRefine(action.id))}
              className="shrink-0 px-2.5 py-1 rounded-full border border-cyan-500/30 text-cyan-500 text-[10px] font-bold hover:bg-cyan-500/10 transition-colors disabled:opacity-40"
              title={action.custom ? 'Write your own instruction for the AI' : action.instruction}
            >
              {action.label}
            </button>
          ))}
          {waitingReply && (
            <span data-testid="refine-waiting" className="shrink-0 inline-flex items-center gap-1.5 text-[10px] font-bold text-amber-500">
              <Icon name="RefreshCw" size={10} className="animate-spin" />Waiting for the reply…
              <button type="button" onClick={stopWaiting} className="underline hover:text-amber-400">Stop</button>
            </span>
          )}
        </div>

        {customRefine !== null && (
          <div className="px-3 pb-2" data-testid="custom-refine-row">
            <div className="flex items-center gap-2">
              <input
                data-testid="custom-refine-input"
                autoFocus
                value={customRefine}
                onChange={(e) => setCustomRefine(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && customRefine.trim()) { runRefine('custom', customRefine); setCustomRefine(null); }
                  if (e.key === 'Escape') setCustomRefine(null);
                }}
                placeholder="e.g. Make it feel like a 1970s thriller"
                className="flex-1 min-w-0 bg-base-light dark:bg-base-dark border border-border-light dark:border-border-dark rounded-lg px-2 py-1 text-xs outline-none focus:border-cyan-500"
              />
              <button type="button" data-testid="custom-refine-run" disabled={!customRefine.trim()} onClick={() => { runRefine('custom', customRefine); setCustomRefine(null); }} className="px-2.5 py-1 rounded-lg text-xs font-bold bg-cyan-500/15 text-cyan-500 border border-cyan-500/30 disabled:opacity-40">Refine</button>
              <button type="button" onClick={() => setCustomRefine(null)} className="p-1 text-textMuted-light dark:text-textMuted-dark hover:text-red-400" title="Cancel"><Icon name="X" size={12} /></button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 px-3 pb-2" data-testid="cast-row">
          <span className="text-[9px] font-black uppercase tracking-widest text-textMuted-light dark:text-textMuted-dark shrink-0" title="Characters and locations sent along with your prompt so the AI keeps them consistent">
            Cast
          </span>
          {castItems.length === 0 ? (
            <span className="shrink-0 text-[10px] text-textMuted-light dark:text-textMuted-dark">None mentioned — use @ in the editor</span>
          ) : (
            castItems.map((item) => {
              const off = castExcluded.includes(item.key) || castPrefs.placement === 'off';
              return (
                <button
                  key={item.key}
                  type="button"
                  data-testid="cast-chip"
                  data-active={off ? 'false' : 'true'}
                  onClick={() => toggleCastItem(item.key)}
                  className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold transition-colors ${off ? 'border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark line-through opacity-60' : item.type === 'location' ? 'border-amber-500/40 text-amber-500 bg-amber-500/10' : 'border-violet-500/40 text-violet-400 bg-violet-500/10'}`}
                  title={`${item.covered ? 'Already described in the prompt' : item.reason === 'always' ? 'Always sent' : 'Mentioned in the prompt'} — click to ${off ? 'include' : 'leave out'}`}
                >
                  {item.name}{item.covered ? ' ✓' : ''}
                </button>
              );
            })
          )}
          {castItems.length > 0 && castPrefs.placement !== 'off' && (
            <span data-testid="cast-tokens" className="shrink-0 text-[10px] font-mono text-textMuted-light dark:text-textMuted-dark">~{castTokens} tokens</span>
          )}
          <select
            data-testid="cast-placement"
            value={castPrefs.placement}
            onChange={(e) => updateCastPrefs({ placement: e.target.value })}
            className="shrink-0 bg-base-light dark:bg-base-dark border border-border-light dark:border-border-dark rounded-full px-2 py-0.5 text-[10px] font-bold outline-none"
            title="Where the cast notes go when you send a prompt"
          >
            <option value="append">Cast after prompt</option>
            <option value="prepend">Cast before prompt</option>
            <option value="off">Don't send cast</option>
          </select>
        </div>

        {result && (
          <div className="px-3 pb-2" data-testid="result-card">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                  From {RESULT_SOURCE_LABEL[result.source] || 'the page'}{result.generating ? ' (still writing)' : ''}
                </span>
                <button type="button" onClick={() => setResult(null)} className="p-1 text-textMuted-light dark:text-textMuted-dark hover:text-red-400" title="Dismiss"><Icon name="X" size={12} /></button>
              </div>
              <textarea
                data-testid="result-text"
                value={result.text}
                onChange={(e) => setResult((prev) => ({ ...prev, text: e.target.value }))}
                rows={4}
                className="w-full bg-base-light dark:bg-base-dark border border-border-light dark:border-border-dark rounded-lg px-2 py-1.5 text-xs outline-none resize-y custom-scrollbar focus:border-emerald-500"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" data-testid="result-replace" onClick={() => applyResult('replace')} className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/20 text-emerald-500 border border-emerald-500/40 hover:bg-emerald-500/30 transition-colors">Replace shot prompt</button>
                <button type="button" data-testid="result-insert" onClick={() => applyResult('insert')} className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-border-light dark:border-border-dark hover:border-emerald-500/40 hover:text-emerald-500 transition-colors">Insert below</button>
                <button type="button" data-testid="result-save" onClick={saveResultToLibrary} className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-border-light dark:border-border-dark hover:border-amber-500/40 hover:text-amber-500 transition-colors">Save to Prompt Library</button>
              </div>
            </div>
          </div>
        )}

        <div className="px-3 pb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-[10px] text-textMuted-light dark:text-textMuted-dark truncate min-w-0 flex-1">
            {isLoading ? 'Loading…' : title}
          </p>
          <button
            type="button"
            data-testid="links-toggle"
            onClick={() => setShowLinks((v) => !v)}
            className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold transition-colors ${showLinks ? 'bg-primary/15 text-primary border-primary/40' : 'border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark hover:text-primary hover:border-primary/40'}`}
            title="Links you opened in this project"
          >
            <Icon name="Link" size={10} />Project links{recentLinks.length ? ` (${recentLinks.length})` : ''}
          </button>
          <div className="flex items-center gap-2 shrink-0" data-testid="sendback-prefs">
            <select
              data-testid="sendback-mode"
              value={sendPrefs.mode}
              onChange={(e) => updateSendPrefs({ mode: e.target.value })}
              className="bg-base-light dark:bg-base-dark border border-border-light dark:border-border-dark rounded-full px-2 py-0.5 text-[10px] font-bold outline-none"
              title="How prompts sent to the page are written into its prompt box"
            >
              <option value="replace">Replace text</option>
              <option value="append">Append text</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-[10px] font-bold text-textMuted-light dark:text-textMuted-dark cursor-pointer select-none" title="Press the site's send button after filling the prompt (off by default)">
              <input type="checkbox" data-testid="sendback-submit" checked={sendPrefs.submit} onChange={(e) => updateSendPrefs({ submit: e.target.checked })} className="accent-cyan-500" />
              Auto-submit
            </label>
            <label className="inline-flex items-center gap-1.5 text-[10px] font-bold text-textMuted-light dark:text-textMuted-dark cursor-pointer select-none" title="Show a toast with a Pull button when the AI finishes replying">
              <input type="checkbox" data-testid="reply-toast" checked={assistPrefs.replyToast} onChange={(e) => updateAssistPrefs({ replyToast: e.target.checked })} className="accent-cyan-500" />
              Reply toast
            </label>
            <select
              data-testid="second-site"
              value={assistPrefs.secondSite}
              onChange={(e) => updateAssistPrefs({ secondSite: e.target.value })}
              className="bg-base-light dark:bg-base-dark border border-border-light dark:border-border-dark rounded-full px-2 py-0.5 text-[10px] font-bold outline-none"
              title="Also send the prompt to a second AI site so you can compare replies"
            >
              <option value="">One site</option>
              {STUDIO_BROWSER_SITES.filter((site) => site.url && !/higgsfield/i.test(site.url)).map((site) => (
                <option key={site.id} value={site.url}>+ {site.label}</option>
              ))}
            </select>
          </div>
          {smartPaste ? (
            <div className="flex items-center gap-2 shrink-0" data-testid="smart-paste-bar">
              <span
                data-testid="smart-paste-target"
                className={`inline-flex items-center gap-1 max-w-[220px] truncate text-[10px] font-bold px-2 py-0.5 rounded-full border ${smartPaste.hasTarget ? 'border-emerald-500/40 text-emerald-500 bg-emerald-500/10' : 'border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark'}`}
                title="Text you copy in the browser goes into this field"
              >
                <Icon name="Send" size={10} />
                <span className="truncate">Target: {smartPaste.targetLabel}</span>
              </span>
              <label className="inline-flex items-center gap-1.5 text-[10px] font-bold text-textMuted-light dark:text-textMuted-dark cursor-pointer select-none" title="When on, anything you copy in the browser is pasted into the target field automatically (with Undo)">
                <input
                  type="checkbox"
                  data-testid="smart-paste-auto"
                  checked={!!smartPaste.auto}
                  onChange={(e) => smartPaste.setAuto(e.target.checked)}
                  className="accent-emerald-500"
                />
                Auto-paste
              </label>
            </div>
          ) : (
            <p className="text-[9px] text-textMuted-light dark:text-textMuted-dark shrink-0">
              Select text → Send to Editor · or Paste Prompt into the site
            </p>
          )}
        </div>

        {capture && (
          <div className="px-3 pb-2" data-testid="capture-panel">
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2 space-y-1.5">
              <div className="flex items-center gap-2">
                <input
                  data-testid="capture-title"
                  value={capture.title}
                  onChange={(e) => setCapture({ ...capture, title: e.target.value })}
                  placeholder="Title"
                  className="flex-1 min-w-0 bg-base-light dark:bg-base-dark border border-border-light dark:border-border-dark rounded px-2 py-1 text-[11px] outline-none focus:border-amber-500"
                />
                <button type="button" onClick={() => setCapture(null)} className="shrink-0 p-1 rounded hover:text-red-400" title="Cancel capture">
                  <Icon name="X" size={12} />
                </button>
              </div>
              <textarea
                data-testid="capture-text"
                value={capture.text}
                onChange={(e) => setCapture({ ...capture, text: e.target.value })}
                rows={3}
                placeholder="Select text on the page first, or type a note here"
                className="w-full resize-none bg-base-light dark:bg-base-dark border border-border-light dark:border-border-dark rounded px-2 py-1 text-[11px] outline-none focus:border-amber-500 custom-scrollbar"
              />
              {capture.imageUrl && (
                <p className="text-[10px] text-textMuted-light dark:text-textMuted-dark truncate" title={capture.imageUrl} data-testid="capture-image">
                  Image: {capture.imageUrl}
                </p>
              )}
              <p className="text-[10px] text-textMuted-light dark:text-textMuted-dark truncate" title={capture.url}>
                Source: {capture.url || 'unknown'}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {CAPTURE_TARGETS.map((target) => (
                  <button
                    key={target.id}
                    type="button"
                    data-testid={`capture-to-${target.id}`}
                    disabled={!canCapture(capture)}
                    onClick={() => submitCapture(target.id)}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold border border-amber-500/30 text-amber-500 hover:bg-amber-500/15 disabled:opacity-30 transition-colors"
                    title={target.hint}
                  >
                    {target.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {showLinks && (
          <div className="px-3 pb-2" data-testid="links-panel">
            <div className="max-h-[120px] overflow-y-auto custom-scrollbar rounded-lg border border-border-light dark:border-border-dark bg-base-light dark:bg-base-dark">
              {recentLinks.length === 0 ? (
                <p className="p-2 text-[10px] text-textMuted-light dark:text-textMuted-dark">Pages you visit in this project will be remembered here.</p>
              ) : recentLinks.map((link) => (
                <button
                  key={link.url}
                  type="button"
                  data-testid="project-link"
                  onClick={() => openUrlSmart(link.url, { reuse: false }).then(() => reportBounds())}
                  className="w-full flex items-center justify-between gap-2 px-2 py-1 text-left text-[10px] hover:bg-primary/10"
                  title={link.url}
                >
                  <span className="truncate font-bold">{link.title || link.url}</span>
                  <span className="shrink-0 text-textMuted-light dark:text-textMuted-dark">{formatLinkAge(link.ts)}</span>
                </button>
              ))}
            </div>
            {recentLinks.length > 0 && (
              <button type="button" onClick={clearRecentLinks} className="mt-1 text-[9px] font-bold text-textMuted-light dark:text-textMuted-dark hover:text-red-400">
                Clear list
              </button>
            )}
          </div>
        )}
      </div>

      <div
        ref={viewportRef}
        className="flex-1 min-h-0 bg-[#0b0b0f] relative"
        aria-label="Embedded browser viewport"
      >
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40">
          <div className="text-center">
            <Icon name="Globe" size={28} className="mx-auto mb-2 text-primary" />
            <p className="text-[10px] font-mono text-textMuted-dark">Embedding site…</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default StudioBrowser;
