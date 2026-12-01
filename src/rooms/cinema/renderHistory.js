import { JOB_STATUS, isFinished } from '../../core/videoProviders';

export const RENDER_HISTORY_KEY = 'mokha_cinema_renders';
export const MAX_RENDER_HISTORY = 40;
const INTERRUPTED_MESSAGE = 'Interrupted: the app closed before this clip finished.';

// Renders that were still in flight when the app closed are picked up again when
// the provider kept the job on its side (resumable); anything else can never
// finish, so it is marked failed.
export function normalizeRenders(list, now = Date.now()) {
    if (!Array.isArray(list)) return [];
    return list
        .filter(job => job && typeof job.id === 'string')
        .map(job => (isFinished(job.status) || (job.resumable && job.jobId)
            ? job
            : { ...job, status: JOB_STATUS.FAILED, error: job.error || INTERRUPTED_MESSAGE, finishedAt: job.finishedAt || now }))
        .slice(0, MAX_RENDER_HISTORY);
}

export function loadRenders(storage = (typeof localStorage !== 'undefined' ? localStorage : null), now = Date.now()) {
    try {
        return normalizeRenders(JSON.parse(storage.getItem(RENDER_HISTORY_KEY) || '[]'), now);
    } catch (_) {
        return [];
    }
}

export function saveRenders(jobs, storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
    try {
        storage.setItem(RENDER_HISTORY_KEY, JSON.stringify(jobs.slice(0, MAX_RENDER_HISTORY)));
    } catch (_) {
        /* storage full or unavailable: the history is best-effort */
    }
}

// A saved clip plays from the app's asset store so it survives the provider's expiring link.
export function clipSource(job, assetUrl) {
    if (job.assetId && typeof assetUrl === 'function') return assetUrl(job.assetId);
    return job.url || null;
}

// Module-level so a render keeps updating after the Cinema Room is closed.
let renders = null;
const listeners = new Set();

export function getRenders(storage) {
    if (renders === null) renders = loadRenders(storage);
    return renders;
}

export function updateRenders(updater, storage) {
    const next = updater(getRenders(storage)).slice(0, MAX_RENDER_HISTORY);
    renders = next;
    saveRenders(next, storage);
    listeners.forEach(fn => fn(next));
}

export function subscribeRenders(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

export function resetRendersForTests() {
    renders = null;
    listeners.clear();
}
