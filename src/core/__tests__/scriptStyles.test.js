/**
 * @jest-environment jsdom
 */
import {
    characterColorMap,
    colorForCharacter,
    colorForLocation,
    colorForType,
    defaultScriptStyles,
    loadScriptStyles,
    normalizeScriptStyles,
    paletteColorForName,
    resetScriptStylesCache,
    SCRIPT_STYLES_KEY,
    setCharacterColor,
    setHighlightEnabled,
    setLocationColor,
    setParentheticalPlacement,
    setTypeColor,
} from '../scriptStyles';

describe('scriptStyles', () => {
    beforeEach(() => {
        localStorage.clear();
        resetScriptStylesCache();
    });

    test('normalize fills defaults and uppercases names', () => {
        const styles = normalizeScriptStyles({
            highlightEnabled: false,
            parentheticalPlacement: 'beside',
            typeColors: { character: '#ff0000' },
            characters: { Maya: '#00ff00' },
            locations: { 'int. lab': '#0000ff' },
        });
        expect(styles.highlightEnabled).toBe(false);
        expect(styles.parentheticalPlacement).toBe('beside');
        expect(styles.typeColors.character).toBe('#ff0000');
        expect(styles.characters.MAYA.color).toBe('#00ff00');
        expect(styles.locations['INT. LAB'].color).toBe('#0000ff');
    });

    test('persists and reads named / type colors', () => {
        setTypeColor('action', '#111111');
        setCharacterColor('Jean', '#f43f5e');
        setLocationColor('Rooftop', '#3b82f6');
        resetScriptStylesCache();
        const styles = loadScriptStyles();
        expect(styles.typeColors.action).toBe('#111111');
        expect(colorForCharacter('jean', styles)).toBe('#f43f5e');
        expect(colorForLocation('ROOFTOP', styles)).toBe('#3b82f6');
        expect(colorForType('action', styles)).toBe('#111111');
        expect(JSON.parse(localStorage.getItem(SCRIPT_STYLES_KEY)).characters.JEAN.color).toBe('#f43f5e');
    });

    test('highlight toggle blanks resolved colours', () => {
        setCharacterColor('A', '#abcdef');
        setHighlightEnabled(false);
        expect(colorForCharacter('A')).toBe('');
        setHighlightEnabled(true);
        expect(colorForCharacter('A')).toBe('#abcdef');
    });

    test('parenthetical placement and palette map are stable', () => {
        setParentheticalPlacement('beside');
        expect(loadScriptStyles().parentheticalPlacement).toBe('beside');
        expect(paletteColorForName('MAYA')).toBe(paletteColorForName('maya'));
        const map = characterColorMap(['Maya', 'Jean']);
        expect(map.MAYA).toBeTruthy();
        expect(map.JEAN).toBeTruthy();
        expect(defaultScriptStyles().highlightEnabled).toBe(true);
    });
});
