import { DIRECTOR_PROFILE_KEY, USER_NAME_KEY } from './memory';

export { USER_NAME_KEY };
export const USER_NAME_SKIPPED_KEY = 'mokha_user_name_skipped';
export const VISIT_COUNT_KEY = 'mokha_visit_count';
export const LAST_VISIT_KEY = 'mokha_last_visit';
export const GREETING_TIPS_KEY = 'mokha_greeting_tips';

export const MAX_NAME_LENGTH = 40;

const DAY_MS = 24 * 60 * 60 * 1000;

const readStorage = (key) => {
    try { return localStorage.getItem(key); } catch { return null; }
};

const writeStorage = (key, value) => {
    try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
};

export const sanitizeName = (raw) => {
    return String(raw == null ? '' : raw)
        .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_NAME_LENGTH)
        .trim();
};

const readDirectorProfileName = () => {
    try {
        const profile = JSON.parse(readStorage(DIRECTOR_PROFILE_KEY) || 'null');
        return profile && profile.name ? sanitizeName(profile.name) : '';
    } catch {
        return '';
    }
};

// The name set at first launch wins; older installs fall back to the name the
// Director Brain interview already collected, and it is promoted so both agree.
export const loadUserName = () => {
    const stored = sanitizeName(readStorage(USER_NAME_KEY));
    if (stored) return stored;
    const migrated = readDirectorProfileName();
    if (migrated) writeStorage(USER_NAME_KEY, migrated);
    return migrated;
};

export const saveUserName = (raw) => {
    const name = sanitizeName(raw);
    if (!name) {
        try { localStorage.removeItem(USER_NAME_KEY); } catch { /* ignore */ }
        return '';
    }
    writeStorage(USER_NAME_KEY, name);
    try { localStorage.removeItem(USER_NAME_SKIPPED_KEY); } catch { /* ignore */ }
    try {
        const profile = JSON.parse(readStorage(DIRECTOR_PROFILE_KEY) || 'null');
        if (profile && typeof profile === 'object') {
            writeStorage(DIRECTOR_PROFILE_KEY, JSON.stringify({ ...profile, name }));
        }
    } catch { /* ignore a corrupt profile */ }
    return name;
};

export const isNameSkipped = () => readStorage(USER_NAME_SKIPPED_KEY) === '1';
export const markNameSkipped = () => writeStorage(USER_NAME_SKIPPED_KEY, '1');

export const loadGreetingTips = () => readStorage(GREETING_TIPS_KEY) !== 'off';
export const saveGreetingTips = (enabled) => writeStorage(GREETING_TIPS_KEY, enabled ? 'on' : 'off');

let sessionVisit = null;

// Counts one visit per app launch. Repeated calls in the same page load return
// the same result so re-renders and effect re-runs never inflate the count.
export const recordVisit = (now = Date.now()) => {
    if (sessionVisit) return sessionVisit;
    const previousCount = parseInt(readStorage(VISIT_COUNT_KEY) || '0', 10) || 0;
    const previousVisit = parseInt(readStorage(LAST_VISIT_KEY) || '0', 10) || 0;
    const visitCount = previousCount + 1;
    writeStorage(VISIT_COUNT_KEY, String(visitCount));
    writeStorage(LAST_VISIT_KEY, String(now));
    sessionVisit = { visitCount, previousVisit, isFirstVisit: visitCount === 1 };
    return sessionVisit;
};

export const resetSessionVisitForTests = () => { sessionVisit = null; };

export const getGreetingOpener = (date = new Date()) => {
    const hour = date.getHours();
    if (hour >= 5 && hour < 12) return 'Good morning';
    if (hour >= 12 && hour < 18) return 'Good afternoon';
    if (hour >= 18 && hour < 23) return 'Good evening';
    return 'Burning the midnight oil';
};

export const describeTimeSince = (previousVisit, now = Date.now()) => {
    if (!previousVisit) return '';
    const days = Math.floor((now - previousVisit) / DAY_MS);
    if (days <= 0) return 'earlier today';
    if (days === 1) return 'yesterday';
    if (days < 14) return `${days} days ago`;
    if (days < 60) return `${Math.round(days / 7)} weeks ago`;
    return 'a while ago';
};

const GENERIC_TIPS = [
    'Right-click any shot or scene for director styles, colour tags and move or duplicate actions.',
    'Press Ctrl+K to open the Command Palette and jump anywhere without leaving the keyboard.',
    'Use @Name inside a shot description to pull in a saved character automatically.',
    'Open the Studio Browser beside the editor to bring ideas from ChatGPT or Higgsfield straight into your prompt.',
    'Save your best shot setups as presets so every new shot starts from your own style.',
];

const dayOfYear = (date) => {
    const start = new Date(date.getFullYear(), 0, 0);
    return Math.floor((date - start) / DAY_MS);
};

const withName = (name, text) => (name ? `${text}, ${name}` : text);

// context: { projectName, shotCount, emptySceneName, fightDrafts }
export const pickTip = (name, context = {}, date = new Date()) => {
    const { projectName, shotCount = 0, emptySceneName, fightDrafts = 0 } = context;
    if (shotCount === 0) {
        return `${withName(name, 'Start with one shot')}: pick a preset, describe the action and the prompt builds itself.`;
    }
    if (emptySceneName) {
        return `${withName(name, `"${emptySceneName}" has no shots yet`)}. Add one to keep the sequence moving.`;
    }
    if (fightDrafts > 0) {
        const plural = fightDrafts === 1 ? 'draft is' : 'drafts are';
        return `${fightDrafts} Fight Club ${plural} waiting${name ? `, ${name}` : ''}. Open Fight Club to finish ${fightDrafts === 1 ? 'it' : 'them'}.`;
    }
    if (shotCount >= 10 && projectName) {
        return `${shotCount} shots in "${projectName}"${name ? `, ${name}` : ''}. Try exporting the full scene script.`;
    }
    return GENERIC_TIPS[dayOfYear(date) % GENERIC_TIPS.length];
};

export const buildGreeting = ({ name, visit, context, tipsEnabled = true, now = new Date() } = {}) => {
    const safeName = sanitizeName(name);
    const isFirst = !visit || visit.isFirstVisit;
    const title = isFirst
        ? (safeName ? `Welcome, ${safeName}` : 'Welcome to MOKHA FILM Suite')
        : `${getGreetingOpener(now)}${safeName ? `, ${safeName}` : ''}`;
    const since = !isFirst && visit ? describeTimeSince(visit.previousVisit, now.getTime()) : '';
    const subtitle = isFirst
        ? 'Your studio is ready. Let us make something cinematic.'
        : `Welcome back${since ? ` - your last visit was ${since}` : ''}.`;
    const tip = tipsEnabled ? pickTip(safeName, context, now) : '';
    return { title, subtitle, tip };
};

export const summarizeProjectContext = (projects, activeProjectId, fightDrafts = 0) => {
    const list = Array.isArray(projects) ? projects : [];
    const project = list.find((p) => p && p.id === activeProjectId) || list[0] || null;
    const scenes = project && Array.isArray(project.scenes) ? project.scenes : [];
    const shotCount = list.reduce((total, p) => (
        total + (Array.isArray(p && p.scenes)
            ? p.scenes.reduce((sum, scene) => sum + (Array.isArray(scene && scene.shots) ? scene.shots.length : 0), 0)
            : 0)
    ), 0);
    const emptyScene = scenes.find((scene) => scene && (!Array.isArray(scene.shots) || scene.shots.length === 0));
    return {
        projectName: project ? project.name : '',
        shotCount,
        emptySceneName: shotCount > 0 && emptyScene ? emptyScene.name : '',
        fightDrafts,
    };
};

export const countFightDrafts = () => {
    try {
        const raw = JSON.parse(readStorage('mokha_fight_projects') || '[]');
        return Array.isArray(raw) ? raw.length : 0;
    } catch {
        return 0;
    }
};
