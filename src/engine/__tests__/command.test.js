import { CommandEngine } from '../command';
import { AssistantEngine } from '../assistant';

const makeActions = () => {
  const calls = [];
  const rec = name => (...args) => { calls.push([name, ...args]); };
  const actions = {
    scenes: [{ id: 1, name: 'S1', shots: [{ id: 'a', selections: {} }] }],
    activeSceneId: 1,
    subject: 'a hero',
    selections: { lighting: 'noir' },
    shots: [{ id: 'a', selections: { lighting: 'noir' } }],
    videoPlatform: 'Runway',
    chainMode: true,
    SEQUENCE_TEMPLATES: [{ id: 'chase', name: 'Chase', shots: [1, 2, 3] }],
    buildChainShot1: () => ({ id: 'shot1' }),
    calls
  };
  ['setChainMode', 'setChainBase', 'handleChainAddShot', 'loadSequenceTemplate', 'setShotifyMode',
    'setContinuityLocks', 'updateActiveShots', 'toggleShotLock', 'colorTagShot', 'setFrFind', 'setFrReplace',
    'setFrScope', 'setShowChainModal', 'setShowRhythm', 'setShowGenreDNA', 'setShowFindReplace', 'setShowSettings',
    'setShowSequenceTemplates', 'setShowContinuityLock'].forEach(n => { actions[n] = rec(n); });
  return actions;
};

describe('CommandEngine.execute feature commands', () => {
  const run = (cmd, actions = makeActions()) => ({ result: CommandEngine.execute(cmd, actions), actions });

  test('chain activate opens panel and enables chain mode', () => {
    const { result, actions } = run({ type: 'CHAIN_ACTIVATE', payload: {} });
    expect(result).toMatch(/Chain Mode activated/);
    expect(actions.calls.map(c => c[0])).toEqual(['setChainMode', 'setShowChainModal']);
  });

  test('chain add passes the typed action straight to the handler', () => {
    const { actions } = run({ type: 'CHAIN_ADD', payload: { action: 'draws a gun' } });
    expect(actions.calls).toContainEqual(['handleChainAddShot', 'draws a gun']);
  });

  test('shotify, lock, unlock, find/replace and panel commands run without ReferenceErrors', () => {
    expect(run({ type: 'SHOTIFY_ON', payload: {} }).result).toMatch(/Runway/);
    expect(run({ type: 'LOCK_PARAM', payload: { param: 'lighting' } }).result).toMatch(/locked/);
    expect(run({ type: 'UNLOCK_ALL', payload: {} }).result).toMatch(/cleared/);
    expect(run({ type: 'LOCK_SHOT', payload: { index: 1 } }).result).toMatch(/Shot 1/);
    expect(run({ type: 'COLOR_TAG_SHOT', payload: { index: 1, color: 'red' } }).result).toMatch(/tagged/);
    const fr = run({ type: 'FIND_REPLACE', payload: { find: 'a', replace: 'b', scope: 'scene' } });
    expect(fr.result).toMatch(/Find & Replace/);
    expect(fr.actions.calls.map(c => c[0])).toContain('setShowFindReplace');
    expect(run({ type: 'LOAD_SEQUENCE', payload: { templateName: 'chase' } }).result).toMatch(/3 shots/);
    ['OPEN_CHAIN', 'OPEN_RHYTHM', 'OPEN_GENRE_DNA', 'OPEN_FIND_REPLACE', 'OPEN_PERFORMANCE', 'OPEN_SEQUENCES', 'OPEN_CONTINUITY']
      .forEach(type => expect(() => run({ type, payload: {} })).not.toThrow());
    expect(run({ type: 'CHAIN_START_SEQUENCE', payload: {} }).result).toMatch(/Shot 1 created/);
  });
});

describe('AssistantEngine prompt library search', () => {
  test('answers a library-style query without throwing', () => {
    const reply = AssistantEngine.ask('epic drone reveal canyon', {});
    expect(reply).toHaveProperty('text');
  });
});
