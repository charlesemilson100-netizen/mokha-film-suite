// Video provider registry for the Cinema Room.
//
// Every provider implements one interface so new AI video APIs plug in without
// touching the UI:
//   {
//     id, label, description, keyUrl,
//     capabilities: { textToVideo, imageToVideo, durations: [..], ratios: [..] },
//     isConfigured(settings) -> boolean,
//     generate(prompt, refs, opts) -> Promise<{ jobId, status }>,
//     poll(jobId) -> Promise<{ jobId, status, url?, error?, progress? }>
//   }
// `refs` are reference images (asset ids or URLs); `opts` carries duration,
// ratio, model and the settings/apiKey to use.

import { VideoBridge } from '../engine/llm';

export const JOB_STATUS = Object.freeze({
    QUEUED: 'queued',
    RUNNING: 'running',
    SUCCEEDED: 'succeeded',
    FAILED: 'failed'
});

export const isFinished = (status) => status === JOB_STATUS.SUCCEEDED || status === JOB_STATUS.FAILED;

const providers = new Map();

export function registerVideoProvider(provider) {
    if (!provider || !provider.id || !provider.label) throw new Error('A video provider needs an id and a label');
    if (typeof provider.generate !== 'function' || typeof provider.poll !== 'function') {
        throw new Error(`Video provider "${provider.id}" must implement generate() and poll()`);
    }
    const normalized = {
        description: '',
        keyUrl: null,
        isConfigured: () => true,
        ...provider,
        capabilities: { textToVideo: true, imageToVideo: false, durations: [5], ratios: ['16:9'], ...(provider.capabilities || {}) }
    };
    providers.set(normalized.id, normalized);
    return normalized;
}

export const unregisterVideoProvider = (id) => providers.delete(id);
export const listVideoProviders = () => Array.from(providers.values());
export const getVideoProvider = (id) => providers.get(id) || null;

// Adapts a "submit and wait for the result" function to generate/poll by
// tracking its promise as a job.
export function fromBlockingGenerator({ id, run, ...rest }) {
    const jobs = new Map();
    let seq = 0;
    return {
        id,
        ...rest,
        async generate(prompt, refs = [], opts = {}) {
            seq += 1;
            const jobId = `${id}-${Date.now().toString(36)}-${seq}`;
            const job = { status: JOB_STATUS.RUNNING, startedAt: Date.now() };
            jobs.set(jobId, job);
            Promise.resolve()
                .then(() => run(prompt, refs, opts))
                .then(
                    (result) => Object.assign(job, { status: JOB_STATUS.SUCCEEDED, url: (result && result.url) || null, providerJobId: (result && result.taskId) || null, finishedAt: Date.now() }),
                    (error) => Object.assign(job, { status: JOB_STATUS.FAILED, error: (error && error.message) || String(error), finishedAt: Date.now() })
                );
            return { jobId, status: job.status };
        },
        async poll(jobId) {
            const job = jobs.get(jobId);
            if (!job) return { jobId, status: JOB_STATUS.FAILED, error: 'Unknown job' };
            return { jobId, ...job };
        }
    };
}

// Polls until the job finishes. `onUpdate` sees every intermediate state.
export async function waitForJob(provider, jobId, { interval = 3000, timeout = 10 * 60 * 1000, onUpdate, sleep } = {}) {
    const wait = sleep || ((ms) => new Promise(resolve => setTimeout(resolve, ms)));
    const deadline = Date.now() + timeout;
    for (;;) {
        const state = await provider.poll(jobId);
        if (onUpdate) onUpdate(state);
        if (isFinished(state.status)) return state;
        if (Date.now() >= deadline) return { jobId, status: JOB_STATUS.FAILED, error: 'Timed out waiting for the video' };
        await wait(interval);
    }
}

// Settings saved by Settings → Video Preview: { provider, apiKey, duration, ratio, keys? }.
export function resolveApiKey(providerId, settings = {}) {
    if (settings.keys && settings.keys[providerId]) return String(settings.keys[providerId]).trim();
    if (settings.provider === providerId && settings.apiKey) return String(settings.apiKey).trim();
    return '';
}

const RUNWAY_RATIOS = { '16:9': '1280:720', '9:16': '720:1280', '1:1': '960:960', '4:3': '1104:832', '21:9': '1584:672' };

const bridgeProvider = ({ id, label, description, keyUrl, call, capabilities, mapOpts = (o) => o }) => registerVideoProvider(fromBlockingGenerator({
    id,
    label,
    description,
    keyUrl,
    capabilities,
    isConfigured: (settings) => !!resolveApiKey(id, settings),
    run: (prompt, _refs, opts = {}) => {
        const apiKey = opts.apiKey || resolveApiKey(id, opts.settings || VideoBridge.loadSettings());
        if (!apiKey) throw new Error(`No ${label} API key — add it in Settings → Video Preview.`);
        return call(prompt, apiKey, mapOpts({ duration: opts.duration, ratio: opts.ratio, model: opts.model }));
    }
}));

bridgeProvider({
    id: 'runway',
    label: 'Runway',
    description: 'Gen-4 Turbo text to video',
    keyUrl: 'https://dev.runwayml.com/',
    capabilities: { durations: [5, 10], ratios: Object.keys(RUNWAY_RATIOS) },
    call: (prompt, key, opts) => VideoBridge.generateRunway(prompt, key, opts),
    mapOpts: (o) => ({ ...o, duration: o.duration || 5, ratio: RUNWAY_RATIOS[o.ratio] || o.ratio || RUNWAY_RATIOS['16:9'] })
});

bridgeProvider({
    id: 'kling',
    label: 'Kling',
    description: 'Kling v1 text to video',
    keyUrl: 'https://klingai.com/',
    capabilities: { durations: [5, 10], ratios: ['16:9', '9:16', '1:1'] },
    call: (prompt, key, opts) => VideoBridge.generateKling(prompt, key, opts),
    mapOpts: (o) => ({ ...o, duration: o.duration || 5, ratio: o.ratio || '16:9' })
});

bridgeProvider({
    id: 'pika',
    label: 'Pika',
    description: 'Pika text to video',
    keyUrl: 'https://pika.art/',
    capabilities: { durations: [3, 5], ratios: ['16:9', '9:16', '1:1'] },
    call: (prompt, key, opts) => VideoBridge.generatePika(prompt, key, opts),
    mapOpts: (o) => ({ ...o, duration: o.duration || 3, ratio: o.ratio || '16:9' })
});
