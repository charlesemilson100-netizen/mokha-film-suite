/** @jest-environment jsdom */
const { readResultInPage, buildReadScript } = require('../../electron/read-result.js');

const read = () => readResultInPage({ strictVisibility: false });

beforeEach(() => {
  document.body.innerHTML = '';
  window.getSelection().removeAllRanges();
});

describe('readResultInPage', () => {
  test('returns the last assistant message', () => {
    document.body.innerHTML = '<div data-message-author-role="user">my prompt</div><div data-message-author-role="assistant">first</div><div data-message-author-role="assistant">final answer</div>';
    const res = read();
    expect(res).toMatchObject({ ok: true, text: 'final answer', source: 'assistant', generating: false });
  });

  test('prefers a user selection over the assistant message', () => {
    document.body.innerHTML = '<div data-message-author-role="assistant"><p id="p">pick this part</p> and more</div>';
    const range = document.createRange();
    range.selectNodeContents(document.getElementById('p'));
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    expect(read()).toMatchObject({ text: 'pick this part', source: 'selection' });
  });

  test('falls back to the last long text block', () => {
    document.body.innerHTML = '<article>short</article><article>This block is definitely longer than forty characters in total.</article>';
    expect(read()).toMatchObject({ ok: true, source: 'block', text: 'This block is definitely longer than forty characters in total.' });
  });

  test('reports generating while a stop button is present', () => {
    document.body.innerHTML = '<div data-message-author-role="assistant">partial</div><button data-testid="stop-button">Stop</button>';
    expect(read().generating).toBe(true);
  });

  test('reports not ok on pages without any reply', () => {
    document.body.innerHTML = '<p>hi</p>';
    expect(read()).toMatchObject({ ok: false, text: '', source: 'none' });
  });
});

describe('buildReadScript', () => {
  test('produces an immediately-invoked function expression', () => {
    const script = buildReadScript();
    expect(script.startsWith('(function readResultInPage')).toBe(true);
    expect(script.trim().endsWith('({ strictVisibility: true })')).toBe(true);
  });
});
