import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../ui/Icon';
import { getAiTarget } from '../../core/aiBridge';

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

function getBrowserApi() {
  return window.electronAPI && window.electronAPI.browser ? window.electronAPI.browser : null;
}

function isAbortError(err) {
  const msg = String((err && err.message) || err || '');
  return msg.includes('ERR_ABORTED') || msg.includes('(-3)');
}

export function StudioBrowser({
  getPromptText,
  initialUrl,
  seedPrompt,
  skipInitialNavigate = false,
  seedNonce,
  onClose,
  onToast,
  panelMode = 'half',
  onPanelModeChange,
  onSendToEditor,
  suspended = false
}) {
  const api = getBrowserApi();
  const viewportRef = useRef(null);
  const bootedRef = useRef(false);
  const [urlDraft, setUrlDraft] = useState(initialUrl || DEFAULT_HOME);
  const [title, setTitle] = useState('Studio Browser');
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeSiteId, setActiveSiteId] = useState(null);
  const [aiSiteId, setAiSiteId] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [lastPrompt, setLastPrompt] = useState(seedPrompt || '');

  const notify = useCallback((message, type = 'success') => {
    if (typeof onToast === 'function') onToast(message, type);
  }, [onToast]);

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
    const match = STUDIO_BROWSER_SITES.find((site) => {
      try {
        const host = new URL(site.url).hostname.replace(/^www\./, '');
        return state.url && state.url.includes(host);
      } catch {
        return false;
      }
    });
    setActiveSiteId(match ? match.id : null);
    setAiSiteId(state.aiSite || null);
  }, []);

  useEffect(() => {
    if (seedPrompt) setLastPrompt(seedPrompt);
  }, [seedPrompt]);

  // When the panel mode changes, re-sync BrowserView bounds after layout.
  useEffect(() => {
    const t = setTimeout(() => { reportBounds(); }, 80);
    return () => clearTimeout(t);
  }, [panelMode, reportBounds]);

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

  // Navigate on each new seed request while the panel stays mounted.
  useEffect(() => {
    if (!api || !initialUrl || !bootedRef.current || skipInitialNavigate) return;
    api.navigate(initialUrl).then(() => {
      setUrlDraft(initialUrl);
      return reportBounds();
    }).catch((err) => {
      if (!isAbortError(err)) notify('Navigation failed', 'error');
    });
  }, [initialUrl, seedNonce]);

  // Mount once: show BrowserView, navigate to the seed URL, subscribe to state.
  useEffect(() => {
    if (!api) return undefined;
    let cancelled = false;
    let unsubscribe = () => {};
    const startUrl = initialUrl || DEFAULT_HOME;

    const boot = async () => {
      if (bootedRef.current) {
        await reportBounds();
        return;
      }
      bootedRef.current = true;
      const bounds = await reportBounds();
      if (cancelled) return;
      await api.show(bounds || undefined);
      if (!skipInitialNavigate) {
        try {
          await api.navigate(startUrl);
          if (!cancelled) setUrlDraft(startUrl);
        } catch (err) {
          if (!isAbortError(err)) {
            console.error('Studio Browser navigate failed', err);
            if (!cancelled) notify('Could not open Studio Browser', 'error');
          }
        }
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
      if (!cancelled) applyState(state);
    });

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
    setActiveSiteId(site.id);
    setUrlDraft(site.url);
    try {
      await api.navigate(site.url);
      await reportBounds();
    } catch (err) {
      if (!isAbortError(err)) notify('Could not open that site', 'error');
    }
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
    const result = await api.pastePrompt(text);
    if (result && result.success) {
      notify('Prompt pasted — click the site input first if nothing appeared', 'success');
    } else {
      notify((result && result.error) || 'Paste failed — try Ctrl+V after focusing the prompt box', 'error');
    }
  };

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

  const aiSite = aiSiteId && api && api.sendToAI ? getAiTarget(aiSiteId) : null;

  const handleSendToAI = async () => {
    const text = readPrompt();
    if (!text) {
      notify('No prompt to send — write one in the editor first', 'error');
      return;
    }
    setLastPrompt(text);
    setAiBusy(true);
    try {
      const result = await api.sendToAI({ site: aiSite.id, text, autoSend: true });
      if (result && result.success) notify(result.sent ? `Sent to ${aiSite.label} ✓` : `Pasted into ${aiSite.label} — press Enter to send`, 'success');
      else notify((result && result.error) || `Could not send to ${aiSite.label}`, 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const handleInsertReply = async () => {
    if (typeof onSendToEditor !== 'function') return;
    const result = await api.readLastReply({ site: aiSite.id });
    if (result && result.success && result.text) {
      onSendToEditor(result.text);
      notify(`Inserted the last ${aiSite.label} reply ✓`, 'success');
    } else {
      notify((result && result.error) || 'No reply yet', 'error');
    }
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
    <div className="flex flex-col h-full w-full min-h-0 bg-panel-light dark:bg-panel-dark border border-border-light dark:border-border-dark rounded-xl overflow-hidden shadow-sm">
      <div className="shrink-0 border-b border-border-light dark:border-border-dark bg-input-light/60 dark:bg-input-dark/40">
        <div className="flex items-center gap-2 px-3 py-2">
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

          <form onSubmit={handleNavigateSubmit} className="flex-1 flex items-center gap-2 min-w-0">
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
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {aiSite && (
              <>
                <button type="button" onClick={handleSendToAI} disabled={aiBusy} data-browser-send-ai="true" className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors disabled:opacity-50" title={`Type the editor prompt into ${aiSite.label} and send it`}>
                  <span className="inline-flex items-center gap-1"><Icon name={aiBusy ? 'Timer' : 'Send'} size={12} className={aiBusy ? 'animate-spin' : ''} />Send to {aiSite.label}</span>
                </button>
                <button type="button" onClick={handleInsertReply} data-browser-insert-reply="true" className="px-3 py-1.5 rounded-lg text-xs font-bold border border-border-light dark:border-border-dark hover:border-primary/40 transition-colors" title={`Insert the last ${aiSite.label} reply into the editor`}>
                  <span className="inline-flex items-center gap-1"><Icon name="Download" size={12} />Insert Reply</span>
                </button>
              </>
            )}
            <button type="button" onClick={handleSendToEditor} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-500/15 text-cyan-500 border border-cyan-500/30 hover:bg-cyan-500/25 transition-colors" title="Send selected/copied text to the editor">
              <span className="inline-flex items-center gap-1"><Icon name="Send" size={12} />Send to Editor</span>
            </button>
            <button type="button" onClick={handleCopyPrompt} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-border-light dark:border-border-dark hover:border-primary/40 transition-colors" title="Copy current prompt">
              Copy
            </button>
            <button type="button" onClick={handlePastePrompt} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-accent/15 text-accent border border-accent/30 hover:bg-accent/25 transition-colors" title="Paste prompt into the focused field on the page">
              Paste Prompt
            </button>
            <button type="button" onClick={onClose} className="p-2 rounded-lg border border-border-light dark:border-border-dark hover:text-red-400 transition-colors" title="Close Studio Browser">
              <Icon name="X" size={14} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 px-3 pb-2 overflow-x-auto custom-scrollbar">
          <span className="text-[9px] font-black uppercase tracking-widest text-textMuted-light dark:text-textMuted-dark shrink-0">
            AI Sites
          </span>
          {STUDIO_BROWSER_SITES.map((site) => (
            <button
              key={site.id}
              type="button"
              onClick={() => openSite(site)}
              className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full border transition-colors ${
                activeSiteId === site.id
                  ? 'bg-primary/15 text-primary border-primary/40'
                  : 'border-border-light dark:border-border-dark text-textMuted-light dark:text-textMuted-dark hover:border-primary/40 hover:text-primary'
              }`}
            >
              {site.label}
            </button>
          ))}
        </div>

        <div className="px-3 pb-2 flex items-center justify-between gap-3">
          <p className="text-[10px] text-textMuted-light dark:text-textMuted-dark truncate">
            {isLoading ? 'Loading…' : title}
          </p>
          <p className="text-[9px] text-textMuted-light dark:text-textMuted-dark shrink-0">
            {aiSite ? 'Right-click the page for more: send selection to Editor / Export Studio, insert reply' : 'Select text → Send to Editor · or Paste Prompt into the site · right-click for more'}
          </p>
        </div>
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
