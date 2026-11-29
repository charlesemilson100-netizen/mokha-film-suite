import { DOCK_MIN_CONTENT, clampFrame, dockRatioFor, dockWidthPx, normalizeDockSide } from './dockLayout';

describe('dockWidthPx', () => {
    test('is zero when closed or full (full stays an overlay)', () => {
        expect(dockWidthPx({ open: false, mode: 'half', ratio: 0.5, winWidth: 1600 })).toBe(0);
        expect(dockWidthPx({ open: true, mode: 'full', ratio: 0.96, winWidth: 1600 })).toBe(0);
    });

    test('half is half the window and custom follows the ratio', () => {
        expect(dockWidthPx({ open: true, mode: 'half', ratio: 0.3, winWidth: 1600 })).toBe(800);
        expect(dockWidthPx({ open: true, mode: 'custom', ratio: 0.4, winWidth: 1600 })).toBe(640);
    });

    test('always leaves room for the app content', () => {
        const width = dockWidthPx({ open: true, mode: 'half', ratio: 0.5, winWidth: 900 });
        expect(900 - width).toBeGreaterThanOrEqual(DOCK_MIN_CONTENT);
    });
});

describe('dockRatioFor', () => {
    test('clamps custom ratios', () => {
        expect(dockRatioFor('custom', 0.99)).toBe(0.7);
        expect(dockRatioFor('custom', 0.05)).toBe(0.28);
        expect(dockRatioFor('custom', 'nope')).toBe(0.5);
        expect(dockRatioFor('full', 0.4)).toBe(0.96);
    });
});

describe('normalizeDockSide', () => {
    test('only accepts left, everything else is right', () => {
        expect(normalizeDockSide('left')).toBe('left');
        expect(normalizeDockSide('right')).toBe('right');
        expect(normalizeDockSide(null)).toBe('right');
        expect(normalizeDockSide('top')).toBe('right');
    });
});

describe('clampFrame', () => {
    test('keeps a wide frame inside the free area', () => {
        const frame = clampFrame({ x: 40, y: 24, w: 1180, h: 760 }, { w: 800, h: 700 });
        expect(frame.w).toBe(784);
        expect(frame.x + frame.w).toBeLessThanOrEqual(800 - 8);
        expect(frame.y + frame.h).toBeLessThanOrEqual(700 - 8);
    });

    test('pulls a frame back when it was dragged off screen', () => {
        const frame = clampFrame({ x: 2000, y: -50, w: 400, h: 300 }, { w: 1000, h: 800 });
        expect(frame.x).toBe(592);
        expect(frame.y).toBe(8);
    });

    test('leaves a frame that already fits untouched', () => {
        expect(clampFrame({ x: 50, y: 40, w: 500, h: 400 }, { w: 1200, h: 800 })).toEqual({ x: 50, y: 40, w: 500, h: 400 });
    });
});
