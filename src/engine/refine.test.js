import { REFINE_ACTIONS, buildRefineRequest, cleanReply, getRefineAction } from './refine';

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
