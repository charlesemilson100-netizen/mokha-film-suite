import { REFINE_ACTIONS, buildRefineRequest, cleanReply, getRefineAction, waitForStableReply } from './refine';

describe('buildRefineRequest', () => {
  test('wraps the prompt and asks for only the revised prompt', () => {
    const out = buildRefineRequest('shorten', 'A hero runs through rain');
    expect(out).toContain('"""\nA hero runs through rain\n"""');
    expect(out).toMatch(/TASK: Shorten/);
    expect(out).toMatch(/Return ONLY the revised prompt/);
  });
  test('includes the cast block when given', () => {
    const out = buildRefineRequest('clarity', 'Mira fights', { castBlock: 'CAST (keep these descriptions consistent):\n- Mira: red coat' });
    expect(out).toContain('- Mira: red coat');
  });
  test('Match cast needs a cast, custom needs an instruction', () => {
    expect(buildRefineRequest('cast', 'x prompt')).toBeNull();
    expect(buildRefineRequest('cast', 'x prompt', { castBlock: 'CAST:\n- A' })).toContain('cast notes');
    expect(buildRefineRequest('custom', 'x prompt')).toBeNull();
    expect(buildRefineRequest('custom', 'x prompt', { custom: 'Make it funny' })).toContain('TASK: Make it funny');
  });
  test('empty prompt or unknown action returns null', () => {
    expect(buildRefineRequest('shorten', '   ')).toBeNull();
    expect(buildRefineRequest('nope', 'text')).toBeNull();
  });
  test('actions are unique and resolvable', () => {
    expect(new Set(REFINE_ACTIONS.map((a) => a.id)).size).toBe(REFINE_ACTIONS.length);
    expect(getRefineAction('camera').label).toMatch(/camera/i);
  });
});

describe('cleanReply', () => {
  test('strips lead-in, trailing offer and quotes', () => {
    expect(cleanReply('Sure! Here is the revised prompt:\n\n"A hero runs through neon rain."\n\nLet me know if you want more.')).toBe('A hero runs through neon rain.');
  });
  test('unwraps a code fence', () => {
    expect(cleanReply('```\nA calm lake at dawn\n```')).toBe('A calm lake at dawn');
  });
  test('keeps internal quotes and plain text untouched', () => {
    expect(cleanReply('She says "run" and leaves.')).toBe('She says "run" and leaves.');
    expect(cleanReply('')).toBe('');
  });
});

describe('continuity handoff', () => {
  test('Continue from last shot needs a previous shot and includes it', () => {
    expect(buildRefineRequest('continue', 'Mira opens the door')).toBeNull();
    const out = buildRefineRequest('continue', 'Mira opens the door', { previous: 'Mira runs down the alley in a red coat' });
    expect(out).toContain('PREVIOUS SHOT:');
    expect(out).toContain('Mira runs down the alley in a red coat');
    expect(out).toMatch(/TASK: Rewrite PROMPT as the very next shot/);
  });
  test('previous shot is added for any action when given', () => {
    expect(buildRefineRequest('shorten', 'x prompt', { previous: 'old' })).toContain('PREVIOUS SHOT:');
  });
});

describe('waitForStableReply', () => {
  const sleep = () => Promise.resolve();
  const reader = (seq) => { let i = 0; return async () => seq[Math.min(i++, seq.length - 1)]; };
  const ok = (text, extra = {}) => ({ success: true, text, source: 'assistant', generating: false, ...extra });

  test('returns once the same new reply is read twice', async () => {
    const out = await waitForStableReply(reader([ok('old'), ok('part', { generating: true }), ok('final'), ok('final')]), { beforeText: 'old', sleep });
    expect(out).toBe('final');
  });
  test('ignores selections and the previous reply, times out with null', async () => {
    const out = await waitForStableReply(reader([ok('old'), ok('picked', { source: 'selection' })]), { beforeText: 'old', timeoutMs: 20, intervalMs: 5, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
    expect(out).toBeNull();
  });
  test('stops when cancelled', async () => {
    let active = true;
    const out = await waitForStableReply(async () => { active = false; return ok('x'); }, { sleep, isActive: () => active });
    expect(out).toBeNull();
  });
});
