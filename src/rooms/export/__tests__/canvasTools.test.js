import { createBlock, moveBlock } from '../model';
import { SCRIPT_EMOJIS } from '../EmojiPicker';
import { EXPORT_GUIDE_KEY } from '../StudioGuide';

describe('canvas tools helpers', () => {
    test('moveBlock reorders without mutating the original array', () => {
        const a = createBlock('action', 'A');
        const b = createBlock('action', 'B');
        const c = createBlock('action', 'C');
        const blocks = [a, b, c];
        const next = moveBlock(blocks, 0, 2);
        expect(next.map((x) => x.id)).toEqual([b.id, c.id, a.id]);
        expect(blocks.map((x) => x.id)).toEqual([a.id, b.id, c.id]);
    });

    test('emoji catalog includes common script faces and cinema marks', () => {
        expect(SCRIPT_EMOJIS).toContain('😀');
        expect(SCRIPT_EMOJIS).toContain('🎬');
        expect(SCRIPT_EMOJIS.length).toBeGreaterThan(80);
    });

    test('guide dismissal key is stable', () => {
        expect(EXPORT_GUIDE_KEY).toBe('mokha_export_guide_dismissed');
    });
});
