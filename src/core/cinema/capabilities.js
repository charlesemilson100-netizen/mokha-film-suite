// What each video model can really do, and the clean-up applied to a request so a
// provider is never sent something its model would reject.
//
// Model capability shape:
// {
//   id, label, note?,
//   durations: [seconds..], autoDuration?: boolean,
//   ratios: [..], resolutions: [..],
//   audio: 'native' | 'toggle' | 'none',
//   startFrame, endFrame: boolean,
//   maxImages, maxVideos, maxAudios: number,
//   negativePrompt, seed: boolean,
//   qualityModes?: [{ id, label }],
//   constrain?: (request) => { patch?, notes? }
// }

export const DEFAULT_CAPS = Object.freeze({
    durations: [5],
    ratios: ['16:9'],
    resolutions: [],
    audio: 'none',
    startFrame: false,
    endFrame: false,
    maxImages: 0,
    maxVideos: 0,
    maxAudios: 0,
    negativePrompt: false,
    seed: false
});

export const modelCaps = (model) => ({ ...DEFAULT_CAPS, ...(model || {}) });

// Providers written before models existed describe themselves with a single
// capabilities block; present that as one model.
export function providerModels(provider) {
    if (!provider) return [];
    if (Array.isArray(provider.models) && provider.models.length) return provider.models;
    const caps = provider.capabilities || {};
    return [{
        id: 'default',
        label: provider.label,
        durations: caps.durations || [5],
        ratios: caps.ratios || ['16:9'],
        resolutions: [],
        audio: 'none',
        startFrame: !!caps.imageToVideo,
        maxImages: caps.imageToVideo ? 1 : 0
    }];
}

export const findModel = (provider, modelId) => {
    const models = providerModels(provider);
    return models.find((m) => m.id === modelId) || models[0] || null;
};

const nearest = (value, list) => list.reduce((best, item) => (Math.abs(item - value) < Math.abs(best - value) ? item : best), list[0]);

export function normalizeRequest(model, request) {
    const caps = modelCaps(model);
    const notes = [];
    const out = { ...request };

    if (caps.durations.length && !(caps.autoDuration && out.duration === -1)) {
        const wanted = Number(out.duration) || caps.durations[0];
        if (!caps.durations.includes(wanted)) {
            out.duration = nearest(wanted, caps.durations);
            notes.push(`${caps.label || 'This model'} makes ${caps.durations.join(', ')} s clips, so ${wanted} s became ${out.duration} s.`);
        } else {
            out.duration = wanted;
        }
    }

    if (caps.ratios.length && !caps.ratios.includes(out.ratio)) {
        const fallback = caps.ratios[0];
        notes.push(`${out.ratio || 'That ratio'} is not available here, using ${fallback}.`);
        out.ratio = fallback;
    }

    if (caps.resolutions.length) {
        if (!caps.resolutions.includes(out.resolution)) {
            const fallback = caps.resolutions.includes('720p') ? '720p' : caps.resolutions[0];
            if (out.resolution) notes.push(`${out.resolution} is not available here, using ${fallback}.`);
            out.resolution = fallback;
        }
    } else {
        out.resolution = '';
    }

    if (caps.audio === 'none' && out.audio) {
        notes.push('This model makes silent video, so audio is turned off.');
        out.audio = false;
    } else if (caps.audio === 'native') {
        out.audio = true;
    }

    if (!caps.negativePrompt && out.negativePrompt) {
        notes.push('This model has no negative prompt, so it is added to the prompt as "avoid ...".');
        out.prompt = `${out.prompt}\nAvoid: ${out.negativePrompt}.`;
        out.negativePrompt = '';
    }

    if (!caps.seed && out.seed !== null && out.seed !== undefined && out.seed !== '') {
        notes.push('This model ignores the seed.');
        out.seed = null;
    }

    if (!caps.startFrame && out.startFrame) {
        notes.push('This model cannot start from an image, so the start frame is ignored.');
        out.startFrame = null;
    }
    if (!caps.endFrame && out.endFrame) {
        notes.push('This model cannot end on an image, so the end frame is ignored.');
        out.endFrame = null;
    }

    const refs = Array.isArray(out.references) ? out.references : [];
    const limits = { image: caps.maxImages, video: caps.maxVideos, audio: caps.maxAudios };
    const kept = [];
    const counts = { image: 0, video: 0, audio: 0 };
    refs.forEach((ref) => {
        const kind = ref.kind || 'image';
        if (!limits[kind]) {
            notes.push(`This model does not take ${kind} references, so "${ref.name || kind}" is ignored.`);
            return;
        }
        if (counts[kind] >= limits[kind]) {
            notes.push(`Only ${limits[kind]} ${kind} reference${limits[kind] === 1 ? '' : 's'} fit, "${ref.name || kind}" was left out.`);
            return;
        }
        counts[kind] += 1;
        kept.push(ref);
    });
    out.references = kept;

    if (typeof caps.constrain === 'function') {
        const result = caps.constrain(out) || {};
        Object.assign(out, result.patch || {});
        (result.notes || []).forEach((n) => notes.push(n));
    }

    return { request: out, notes };
}

export const durationChoices = (model) => {
    const caps = modelCaps(model);
    return caps.autoDuration ? [-1, ...caps.durations] : caps.durations;
};
