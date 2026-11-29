import {
    GREETING_TIPS_KEY,
    LAST_VISIT_KEY,
    USER_NAME_KEY,
    VISIT_COUNT_KEY,
    buildGreeting,
    describeTimeSince,
    getGreetingOpener,
    loadGreetingTips,
    loadUserName,
    pickTip,
    recordVisit,
    resetSessionVisitForTests,
    sanitizeName,
    saveGreetingTips,
    saveUserName,
    summarizeProjectContext,
} from './userProfile';

const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
    localStorage.clear();
    resetSessionVisitForTests();
});

describe('sanitizeName', () => {
    test('trims, collapses whitespace and strips markup characters', () => {
        expect(sanitizeName('  Charles   Emilson  ')).toBe('Charles Emilson');
        expect(sanitizeName('<b>Ann</b>')).toBe('b Ann /b');
        expect(sanitizeName(null)).toBe('');
    });

    test('caps the length', () => {
        expect(sanitizeName('x'.repeat(80))).toHaveLength(40);
    });
});

describe('user name storage', () => {
    test('saveUserName persists the cleaned name', () => {
        expect(saveUserName('  Charles ')).toBe('Charles');
        expect(localStorage.getItem(USER_NAME_KEY)).toBe('Charles');
        expect(loadUserName()).toBe('Charles');
    });

    test('loadUserName migrates the name from an existing director profile', () => {
        localStorage.setItem('mokha_director_profile', JSON.stringify({ name: 'Mira', level: 'Advanced' }));
        expect(loadUserName()).toBe('Mira');
        expect(localStorage.getItem(USER_NAME_KEY)).toBe('Mira');
    });

    test('saveUserName keeps an existing director profile in sync', () => {
        localStorage.setItem('mokha_director_profile', JSON.stringify({ name: 'Old', level: 'Advanced' }));
        saveUserName('New');
        expect(JSON.parse(localStorage.getItem('mokha_director_profile'))).toEqual({ name: 'New', level: 'Advanced' });
    });

    test('an empty name clears the stored value', () => {
        saveUserName('Someone');
        expect(saveUserName('   ')).toBe('');
        expect(loadUserName()).toBe('');
    });
});

describe('greeting tips preference', () => {
    test('defaults to on and can be switched off', () => {
        expect(loadGreetingTips()).toBe(true);
        saveGreetingTips(false);
        expect(localStorage.getItem(GREETING_TIPS_KEY)).toBe('off');
        expect(loadGreetingTips()).toBe(false);
    });
});

describe('recordVisit', () => {
    test('counts one visit per launch and remembers the previous visit time', () => {
        localStorage.setItem(VISIT_COUNT_KEY, '2');
        localStorage.setItem(LAST_VISIT_KEY, '1000');
        const first = recordVisit(5000);
        expect(first).toEqual({ visitCount: 3, previousVisit: 1000, isFirstVisit: false });
        expect(recordVisit(9000)).toBe(first);
        expect(localStorage.getItem(VISIT_COUNT_KEY)).toBe('3');
        expect(localStorage.getItem(LAST_VISIT_KEY)).toBe('5000');
    });

    test('flags the very first launch', () => {
        expect(recordVisit(1).isFirstVisit).toBe(true);
    });
});

describe('time helpers', () => {
    test('getGreetingOpener follows the hour', () => {
        expect(getGreetingOpener(new Date(2026, 0, 1, 8))).toBe('Good morning');
        expect(getGreetingOpener(new Date(2026, 0, 1, 14))).toBe('Good afternoon');
        expect(getGreetingOpener(new Date(2026, 0, 1, 20))).toBe('Good evening');
        expect(getGreetingOpener(new Date(2026, 0, 1, 2))).toBe('Burning the midnight oil');
    });

    test('describeTimeSince is human friendly', () => {
        const now = 100 * DAY;
        expect(describeTimeSince(now - 1000, now)).toBe('earlier today');
        expect(describeTimeSince(now - DAY, now)).toBe('yesterday');
        expect(describeTimeSince(now - 4 * DAY, now)).toBe('4 days ago');
        expect(describeTimeSince(now - 21 * DAY, now)).toBe('3 weeks ago');
        expect(describeTimeSince(now - 200 * DAY, now)).toBe('a while ago');
        expect(describeTimeSince(0, now)).toBe('');
    });
});

describe('pickTip', () => {
    test('prioritises an empty workspace, then empty scenes, then fight drafts', () => {
        expect(pickTip('Ann', { shotCount: 0 })).toMatch(/Start with one shot, Ann/);
        expect(pickTip('Ann', { shotCount: 3, emptySceneName: 'Scene 2' })).toMatch(/"Scene 2" has no shots yet, Ann/);
        expect(pickTip('Ann', { shotCount: 3, fightDrafts: 2 })).toMatch(/2 Fight Club drafts are waiting, Ann/);
        expect(pickTip('Ann', { shotCount: 12, projectName: 'Noir' })).toMatch(/12 shots in "Noir", Ann/);
    });

    test('falls back to a rotating generic tip and works without a name', () => {
        const tip = pickTip('', { shotCount: 3 }, new Date(2026, 5, 15));
        expect(typeof tip).toBe('string');
        expect(tip.length).toBeGreaterThan(10);
        expect(pickTip('', { shotCount: 0 })).toMatch(/^Start with one shot:/);
    });
});

describe('buildGreeting', () => {
    const evening = new Date(2026, 0, 10, 20, 0, 0);

    test('first visit welcomes the user by name', () => {
        const greeting = buildGreeting({ name: 'Ann', visit: { isFirstVisit: true }, context: { shotCount: 0 }, now: evening });
        expect(greeting.title).toBe('Welcome, Ann');
        expect(greeting.tip).toMatch(/Ann/);
    });

    test('returning visit uses the time of day and the last visit', () => {
        const greeting = buildGreeting({
            name: 'Ann',
            visit: { isFirstVisit: false, previousVisit: evening.getTime() - 2 * DAY },
            context: { shotCount: 4 },
            now: evening,
        });
        expect(greeting.title).toBe('Good evening, Ann');
        expect(greeting.subtitle).toBe('Welcome back - your last visit was 2 days ago.');
    });

    test('tips can be switched off', () => {
        const greeting = buildGreeting({ name: 'Ann', visit: { isFirstVisit: false }, tipsEnabled: false, now: evening });
        expect(greeting.tip).toBe('');
    });
});

describe('summarizeProjectContext', () => {
    const projects = [
        { id: 'a', name: 'Noir', scenes: [{ name: 'S1', shots: [{}, {}] }, { name: 'S2', shots: [] }] },
        { id: 'b', name: 'Other', scenes: [{ name: 'O1', shots: [{}] }] },
    ];

    test('counts shots across projects and finds an empty scene in the active one', () => {
        expect(summarizeProjectContext(projects, 'a', 1)).toEqual({
            projectName: 'Noir',
            shotCount: 3,
            emptySceneName: 'S2',
            fightDrafts: 1,
        });
    });

    test('does not report an empty scene when there are no shots at all', () => {
        const empty = [{ id: 'a', name: 'New', scenes: [{ name: 'S1', shots: [] }] }];
        expect(summarizeProjectContext(empty, 'a').emptySceneName).toBe('');
    });

    test('tolerates missing data', () => {
        expect(summarizeProjectContext(null, 'x')).toEqual({ projectName: '', shotCount: 0, emptySceneName: '', fightDrafts: 0 });
    });
});
