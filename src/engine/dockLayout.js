export const DOCK_MIN_CONTENT = 480;
export const DOCK_MIN_RATIO = 0.28;
export const DOCK_MAX_PUSH_RATIO = 0.7;
export const DOCK_SIDE_KEY = 'mokha_browser_dock_side';

export const normalizeDockSide = (side) => (side === 'left' ? 'left' : 'right');

export const dockRatioFor = (mode, ratio) => {
    if (mode === 'full') return 0.96;
    if (mode === 'half') return 0.5;
    const value = Number(ratio);
    return Number.isFinite(value) ? Math.min(DOCK_MAX_PUSH_RATIO, Math.max(DOCK_MIN_RATIO, value)) : 0.5;
};

export const dockWidthPx = ({ open, mode, ratio, winWidth }) => {
    if (!open || mode === 'full' || !winWidth) return 0;
    const wanted = Math.round(winWidth * dockRatioFor(mode, ratio));
    const room = Math.max(0, winWidth - DOCK_MIN_CONTENT);
    return Math.max(0, Math.min(wanted, room));
};

// Keeps a floating window fully inside the free area next to the docked browser.
export const clampFrame = (frame, area, margin = 8) => {
    const maxW = Math.max(320, area.w - margin * 2);
    const maxH = Math.max(240, area.h - margin * 2);
    const w = Math.min(frame.w, maxW);
    const h = Math.min(frame.h, maxH);
    const x = Math.max(margin, Math.min(frame.x, area.w - w - margin));
    const y = Math.max(margin, Math.min(frame.y, area.h - h - margin));
    return { x, y, w, h };
};
