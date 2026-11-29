import {
    computeInsertion,
    getFieldLabel,
    insertIntoField,
    isEditableTarget,
    isTargetUsable,
    loadSmartPasteAuto,
    saveSmartPasteAuto,
    undoInsertion,
} from './smartPaste';

const mount = (html) => {
    document.body.innerHTML = html;
    return document.body.firstElementChild;
};

beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '';
});

describe('computeInsertion', () => {
    test('inserts at the caret without replacing the selection', () => {
        const result = computeInsertion('hello world', 5, 5, ' big');
        expect(result).toEqual({ value: 'hello big world', caret: 9, inserted: ' big' });
        const selected = computeInsertion('hello world', 0, 5, 'X');
        expect(selected.value).toBe('helloX world');
    });

    test('appends on a new line when the caret is unknown or at the end', () => {
        expect(computeInsertion('first', null, null, 'second').value).toBe('first\nsecond');
        expect(computeInsertion('first', 5, 5, 'second').value).toBe('first\nsecond');
        expect(computeInsertion('first\n', 6, 6, 'second').value).toBe('first\nsecond');
    });

    test('fills an empty field without a leading break', () => {
        expect(computeInsertion('', 0, 0, 'text')).toEqual({ value: 'text', caret: 4, inserted: 'text' });
    });

    test('ignores empty text and caps very long text', () => {
        expect(computeInsertion('abc', 1, 1, '').inserted).toBe('');
        expect(computeInsertion('', 0, 0, 'x'.repeat(30000)).value).toHaveLength(20000);
    });
});

describe('isEditableTarget', () => {
    test('accepts text fields and rejects password, disabled, read-only and ignored ones', () => {
        const root = mount(`<div>
            <textarea id="a"></textarea>
            <input id="b" type="text" />
            <input id="c" type="password" />
            <input id="d" type="checkbox" />
            <textarea id="e" disabled></textarea>
            <textarea id="f" readonly></textarea>
            <div data-smartpaste-ignore="true"><input id="g" type="text" /></div>
            <input id="h" />
        </div>`);
        const get = (id) => root.querySelector(`#${id}`);
        expect(isEditableTarget(get('a'))).toBe(true);
        expect(isEditableTarget(get('b'))).toBe(true);
        expect(isEditableTarget(get('h'))).toBe(true);
        expect(isEditableTarget(get('c'))).toBe(false);
        expect(isEditableTarget(get('d'))).toBe(false);
        expect(isEditableTarget(get('e'))).toBe(false);
        expect(isEditableTarget(get('f'))).toBe(false);
        expect(isEditableTarget(get('g'))).toBe(false);
        expect(isEditableTarget(null)).toBe(false);
    });
});

describe('getFieldLabel', () => {
    test('prefers explicit label, aria-label, label element, placeholder, then name', () => {
        const root = mount(`<div>
            <textarea id="a" data-smartpaste-label="Shot subject" aria-label="ignored"></textarea>
            <textarea id="b" aria-label="Scene notes"></textarea>
            <label for="c">Dialogue line</label><input id="c" />
            <input id="d" placeholder="Search prompts" />
            <input id="e" name="projectName" />
            <textarea data-k="f"></textarea>
            <input data-k="g" />
        </div>`);
        const get = (id) => root.querySelector(`#${id}, [data-k="${id}"]`);
        expect(getFieldLabel(get('a'))).toBe('Shot subject');
        expect(getFieldLabel(get('b'))).toBe('Scene notes');
        expect(getFieldLabel(get('c'))).toBe('Dialogue line');
        expect(getFieldLabel(get('d'))).toBe('Search prompts');
        expect(getFieldLabel(get('e'))).toBe('Project Name');
        expect(getFieldLabel(get('f'))).toBe('Text area');
        expect(getFieldLabel(get('g'))).toBe('Text field');
    });

    test('shortens very long labels', () => {
        const el = mount(`<textarea aria-label="${'word '.repeat(30)}"></textarea>`);
        expect(getFieldLabel(el).length).toBeLessThanOrEqual(42);
    });
});

describe('insertIntoField and undoInsertion', () => {
    test('inserts into a textarea at the caret, fires input and undoes', () => {
        const el = mount('<textarea></textarea>');
        el.value = 'hello world';
        el.setSelectionRange(5, 5);
        const onInput = jest.fn();
        el.addEventListener('input', onInput);

        const record = insertIntoField(el, ' big');
        expect(el.value).toBe('hello big world');
        expect(el.selectionStart).toBe(9);
        expect(onInput).toHaveBeenCalledTimes(1);

        expect(undoInsertion(record)).toBe(true);
        expect(el.value).toBe('hello world');
        expect(onInput).toHaveBeenCalledTimes(2);
    });

    test('does not undo when the user kept typing afterwards', () => {
        const el = mount('<input type="text" />');
        const record = insertIntoField(el, 'pasted');
        el.value = `${el.value} and more`;
        expect(undoInsertion(record)).toBe(false);
        expect(el.value).toBe('pasted and more');
    });

    test('refuses password fields and blank text', () => {
        const pwd = mount('<input type="password" />');
        expect(insertIntoField(pwd, 'secret')).toBeNull();
        const el = mount('<textarea></textarea>');
        expect(insertIntoField(el, '   ')).toBeNull();
        expect(el.value).toBe('');
    });

    test('works with React-style value tracking via the native setter', () => {
        const el = mount('<textarea></textarea>');
        let seen = '';
        el.addEventListener('input', (event) => { seen = event.target.value; });
        insertIntoField(el, 'from browser');
        expect(seen).toBe('from browser');
    });
});

describe('isTargetUsable', () => {
    test('requires a connected, editable element', () => {
        const el = mount('<textarea></textarea>');
        expect(isTargetUsable(el)).toBe(true);
        el.remove();
        expect(isTargetUsable(el)).toBe(false);
        expect(isTargetUsable(null)).toBe(false);
    });
});

describe('auto mode preference', () => {
    test('defaults to on and persists off', () => {
        expect(loadSmartPasteAuto()).toBe(true);
        saveSmartPasteAuto(false);
        expect(loadSmartPasteAuto()).toBe(false);
        saveSmartPasteAuto(true);
        expect(loadSmartPasteAuto()).toBe(true);
    });
});
