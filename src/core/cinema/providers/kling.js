// Kling (Kuaishou). POST {base}/v1/videos/text2video | image2video, then GET the same path + /{task_id}.
// Auth: a Kling API key is sent as a Bearer token; older accounts sign a short lived
// JWT from an access key + secret key.

import { registerProvider, joinUrl } from '../providerKit';
import { JOB_STATUS } from '../../videoProviders';
import { ApiError } from '../../net';
import { mediaBase64 } from '../media';
import { signKlingJwt } from '../tokens';

export const KLING_BASE = 'https://api-singapore.klingai.com';

const RATIOS = ['16:9', '9:16', '1:1'];
const QUALITY = [{ id: 'std', label: 'Standard' }, { id: 'pro', label: 'Pro' }];

const proFor = (request, needsPro) => {
    const notes = [];
    let quality = request.quality || 'std';
    if (needsPro && quality !== 'pro') {
        quality = 'pro';
        notes.push(needsPro);
    }
    return { patch: { quality }, notes };
};

export const KLING_MODELS = [
    {
        id: 'kling-v3',
        label: 'Kling 3.0',
        durations: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
        ratios: RATIOS,
        audio: 'toggle',
        startFrame: true,
        endFrame: true,
        negativePrompt: true,
        qualityModes: QUALITY,
        constrain: (r) => proFor(r, r.endFrame ? 'A start and end frame needs Pro quality, so it was switched on.' : '')
    },
    {
        id: 'kling-v2-6',
        label: 'Kling 2.6',
        durations: [5, 10],
        ratios: RATIOS,
        audio: 'toggle',
        startFrame: true,
        endFrame: true,
        negativePrompt: true,
        qualityModes: QUALITY,
        constrain: (r) => proFor(r, (r.audio || r.endFrame) ? 'Sound and end frames need Pro quality on Kling 2.6, so it was switched on.' : '')
    },
    {
        id: 'kling-v2-5-turbo',
        label: 'Kling 2.5 Turbo',
        durations: [5, 10],
        ratios: RATIOS,
        startFrame: true,
        endFrame: true,
        negativePrompt: true,
        qualityModes: QUALITY,
        constrain: (r) => proFor(r, r.endFrame ? 'A start and end frame needs Pro quality, so it was switched on.' : '')
    },
    {
        id: 'kling-v2-1-master',
        label: 'Kling 2.1 Master',
        durations: [5, 10],
        ratios: RATIOS,
        startFrame: false,
        negativePrompt: true
    },
    {
        id: 'kling-v1-6',
        label: 'Kling 1.6',
        durations: [5, 10],
        ratios: RATIOS,
        startFrame: true,
        endFrame: true,
        negativePrompt: true,
        qualityModes: QUALITY,
        constrain: (r) => proFor(r, r.endFrame ? 'A start and end frame needs Pro quality, so it was switched on.' : '')
    }
];

export const klingKind = (request) => (request.startFrame || request.endFrame ? 'image2video' : 'text2video');

export function buildKlingBody(request, model) {
    const kind = klingKind(request);
    const body = {
        model_name: model.id,
        prompt: request.prompt,
        duration: String(request.duration)
    };
    if (request.negativePrompt) body.negative_prompt = request.negativePrompt;
    if (model.qualityModes) body.mode = request.quality || 'std';
    if (model.audio === 'toggle') body.sound = request.audio ? 'on' : 'off';
    if (kind === 'text2video') {
        body.aspect_ratio = request.ratio;
    } else {
        const frame = (media) => (media.base64 ? mediaBase64(media) : media.url);
        if (request.startFrame) body.image = frame(request.startFrame);
        if (request.endFrame) {
            if (!request.startFrame) throw new Error('Kling needs a start frame when you use an end frame.');
            body.image_tail = frame(request.endFrame);
        }
    }
    return body;
}

async function authHeaders(conn, env) {
    if (conn.secretKey) {
        const token = await signKlingJwt(conn.apiKey, conn.secretKey, { now: () => Math.floor(env.now() / 1000) });
        return { Authorization: `Bearer ${token}` };
    }
    return { Authorization: `Bearer ${conn.apiKey}` };
}

const checkCode = (json) => {
    if (json && typeof json.code === 'number' && json.code !== 0) {
        throw new ApiError(json.message || `Kling error ${json.code}`, 400, json);
    }
};

registerProvider({
    id: 'kling',
    label: 'Kling',
    description: 'Kling 3.0 / 2.6 / 2.5: native sound, start and end frames, standard or pro quality',
    keyUrl: 'https://app.klingai.com/global/dev/api-key',
    keyLabel: 'Kling API key',
    keyHelp: 'Paste the API key from the Kling developer console. Older accounts that have an access key and a secret key can fill both boxes instead.',
    connectionFields: [
        { key: 'apiKey', label: 'API key (or access key)', secret: true, placeholder: 'Kling API key' },
        { key: 'secretKey', label: 'Secret key (older accounts only)', secret: true, placeholder: 'Leave empty if you have an API key', advanced: true },
        { key: 'baseUrl', label: 'API address', placeholder: KLING_BASE, advanced: true, help: 'Use https://api-beijing.klingai.com for accounts in China.' }
    ],
    models: KLING_MODELS,
    defaultModel: 'kling-v3',
    isReady: (conn) => !!(conn && conn.apiKey),
    missing: () => 'Add your Kling API key in Connections to use Kling.',
    async submit({ request, model, conn, env }) {
        const base = conn.baseUrl || KLING_BASE;
        const kind = klingKind(request);
        const { json } = await env.request({
            url: joinUrl(base, `v1/videos/${kind}`),
            method: 'POST',
            headers: await authHeaders(conn, env),
            body: buildKlingBody(request, model)
        });
        checkCode(json);
        const id = json && json.data && json.data.task_id;
        if (!id) throw new Error('Kling did not return a task id.');
        return { base, kind, id };
    },
    async poll({ state, conn, env }) {
        const { json } = await env.request({
            url: joinUrl(state.base, `v1/videos/${state.kind}/${encodeURIComponent(state.id)}`),
            headers: await authHeaders(conn, env)
        });
        checkCode(json);
        const data = (json && json.data) || {};
        const status = String(data.task_status || '').toLowerCase();
        if (status === 'succeed' || status === 'succeeded') {
            const url = data.task_result && data.task_result.videos && data.task_result.videos[0] && data.task_result.videos[0].url;
            if (!url) return { status: JOB_STATUS.FAILED, error: 'Kling finished but returned no video.' };
            return { status: JOB_STATUS.SUCCEEDED, url };
        }
        if (status === 'failed') return { status: JOB_STATUS.FAILED, error: `Kling: ${data.task_status_msg || 'generation failed'}` };
        return { status: JOB_STATUS.RUNNING, progress: status === 'submitted' ? 'Waiting in line' : 'Rendering' };
    }
});
