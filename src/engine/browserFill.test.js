/** @jest-environment jsdom */
const { fillPromptInPage, buildFillScript } = require('../../electron/fill-prompt.js');

const run = (text, mode = 'replace', submit = false) => fillPromptInPage(text, mode, submit, { strictVisibility: false });

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('fillPromptInPage', () => {
  test('fills a prompt textarea and fires input so React-style listeners see it', async () => {
    document.body.innerHTML = '<textarea id="prompt-textarea"></textarea>';
    const seen = [];
    document.getElementById('prompt-textarea').addEventListener('input', (e) => seen.push(e.target.value));
    const res = await run('A lone detective in the rain');
    expect(res.ok).toBe(true);
    expect(document.getElementById('prompt-textarea').value).toBe('A lone detective in the rain');
    expect(seen).toEqual(['A lone detective in the rain']);
  });

  test('replace overwrites and append adds a new line', async () => {
    document.body.innerHTML = '<textarea placeholder="Describe your video"></textarea>';
    const box = document.querySelector('textarea');
    box.value = 'old text';
    await run('new text', 'replace');
    expect(box.value).toBe('new text');
    await run('second', 'append');
    expect(box.value).toBe('new text\nsecond');
  });

  test('append into an empty box does not add a leading newline', async () => {
    document.body.innerHTML = '<textarea placeholder="prompt"></textarea>';
    await run('hello', 'append');
    expect(document.querySelector('textarea').value).toBe('hello');
  });

  test('prefers the focused field over the heuristics', async () => {
    document.body.innerHTML = '<textarea placeholder="prompt" id="a"></textarea><textarea id="b"></textarea>';
    document.getElementById('b').focus();
    await run('pick b');
    expect(document.getElementById('b').value).toBe('pick b');
    expect(document.getElementById('a').value).toBe('');
  });

  test('skips password, search and disabled fields', async () => {
    document.body.innerHTML = '<input type="password" id="pw"><input type="text" placeholder="Search" id="s"><textarea disabled id="d"></textarea>';
    const res = await run('secret');
    expect(res).toEqual({ ok: false, reason: 'no-input' });
    expect(document.getElementById('pw').value).toBe('');
    expect(document.getElementById('s').value).toBe('');
  });

  test('fills a contenteditable editor (fallback path without execCommand)', async () => {
    document.body.innerHTML = '<div contenteditable="true" role="textbox" id="ed">draft</div>';
    const ed = document.getElementById('ed');
    const res = await run('rewritten', 'replace');
    expect(res.ok).toBe(true);
    expect(res.method).toBe('editable');
    expect(ed.textContent).toBe('rewritten');
  });

  test('submit clicks the enabled send button', async () => {
    document.body.innerHTML = '<form><textarea placeholder="prompt"></textarea><button type="button" data-testid="send-button" id="send">Send</button></form>';
    let clicked = 0;
    document.getElementById('send').addEventListener('click', () => { clicked += 1; });
    const res = await run('go', 'replace', true);
    expect(res).toMatchObject({ ok: true, submitted: true });
    expect(clicked).toBe(1);
  });

  test('does not submit unless asked', async () => {
    document.body.innerHTML = '<form><textarea placeholder="prompt"></textarea><button type="button" data-testid="send-button" id="send">Send</button></form>';
    let clicked = 0;
    document.getElementById('send').addEventListener('click', () => { clicked += 1; });
    const res = await run('go');
    expect(res.submitted).toBe(false);
    expect(clicked).toBe(0);
  });

  test('submit falls back to Enter when there is no button', async () => {
    document.body.innerHTML = '<textarea placeholder="prompt" id="t"></textarea>';
    const keys = [];
    document.getElementById('t').addEventListener('keydown', (e) => keys.push(e.key));
    await run('go', 'replace', true);
    expect(keys).toEqual(['Enter']);
  });

  test('reports no-input on pages without a text box', async () => {
    document.body.innerHTML = '<p>nothing here</p>';
    expect(await run('x')).toEqual({ ok: false, reason: 'no-input' });
  });
});

describe('buildFillScript', () => {
  test('embeds the text safely as JSON', () => {
    const script = buildFillScript({ text: 'quote " and \n newline </script>', mode: 'append', submit: true });
    expect(script).toContain(JSON.stringify('quote " and \n newline </script>'));
    expect(script).toContain('"append"');
    expect(script.trim().endsWith('{ strictVisibility: true })')).toBe(true);
  });
  test('unknown modes become replace', () => {
    expect(buildFillScript({ text: 'x', mode: 'weird' })).toContain('"replace"');
  });
});
