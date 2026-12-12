import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiCall, expandTelegram } from './api.js';
import { DEFAULT_COPY, DEFAULT_FEATURES, DEFAULT_LAYOUT, DEFAULT_THEME, DEFAULT_TOUR } from './defaults.js';

const AppCtx = createContext(null);

function applyTheme(theme) {
  const root = document.documentElement;
  const t = { ...DEFAULT_THEME, ...theme };
  root.style.setProperty('--bg', t.bg);
  root.style.setProperty('--accent-gold', t.accentGold);
  root.style.setProperty('--accent-magenta', t.accentMagenta);
  root.style.setProperty('--accent-cyan', t.accentCyan);
  root.style.setProperty('--accent-orange', t.accentOrange);
  root.style.setProperty('--text', t.text);
  root.style.setProperty('--text-muted', t.textMuted);
  root.style.setProperty('--outline', t.outline);
  root.style.setProperty('--glass-fill', t.glassFill);
  root.style.setProperty('--glass-border', t.glassBorder);
  root.style.setProperty('--blur', `${t.blurPx || 24}px`);
  root.style.setProperty('--radius', `${t.radiusPx || 22}px`);
  root.style.setProperty('--brand-gradient', t.gradient);
}

export function AppProvider({ children }) {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);
  const [theme, setTheme] = useState(DEFAULT_THEME);
  const [features, setFeatures] = useState(DEFAULT_FEATURES);
  const [layout, setLayout] = useState(DEFAULT_LAYOUT);
  const [copy, setCopy] = useState(DEFAULT_COPY);
  const [player, setPlayer] = useState({
    skipSeconds: 10,
    autoplayMuted: false,
    showChapters: true,
    brandedChrome: true,
  });
  const [tourSteps, setTourSteps] = useState(DEFAULT_TOUR);
  const [error, setError] = useState(null);

  const refreshConfig = useCallback(async () => {
    const cfg = await apiCall('getAppConfig');
    setUser(cfg.user);
    setTheme(cfg.theme || DEFAULT_THEME);
    setFeatures(cfg.features || DEFAULT_FEATURES);
    setLayout(cfg.layout || DEFAULT_LAYOUT);
    setCopy(cfg.copy || DEFAULT_COPY);
    setPlayer(cfg.player || {});
    setTourSteps(cfg.tourSteps?.length ? cfg.tourSteps : DEFAULT_TOUR);
    applyTheme(cfg.theme);
    return cfg;
  }, []);

  useEffect(() => {
    expandTelegram();
    let cancelled = false;
    (async () => {
      try {
        await refreshConfig();
      } catch (e) {
        if (!cancelled) setError(e.message || 'Ошибка загрузки');
      } finally {
        if (!cancelled) {
          setTimeout(() => setBooting(false), 1200);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshConfig]);

  const value = useMemo(
    () => ({
      booting,
      user,
      setUser,
      theme,
      features,
      layout,
      copy,
      player,
      tourSteps,
      error,
      refreshConfig,
    }),
    [booting, user, theme, features, layout, copy, player, tourSteps, error, refreshConfig],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  return useContext(AppCtx);
}
