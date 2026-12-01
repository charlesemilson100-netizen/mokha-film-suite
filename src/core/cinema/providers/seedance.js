// Seedance (ByteDance) through BytePlus ModelArk.
// POST {base}/contents/generations/tasks, then GET {base}/contents/generations/tasks/{id}.

import { registerProvider, joinUrl } from '../providerKit';
import { JOB_STATUS } from '../../videoProviders';
import { mediaDataUrl, isHttpUrl } from '../media';

export const SEEDANCE_BASE = 'https://ark.ap-southeast.bytepluses.com/api/v3';

const RATIOS_2X = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'];
const RATIOS_1X = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];
const D_2X = [4, 5, 6, 8, 10, 12, 15];
const D_25 = [4, 5, 6, 8, 10, 12, 15, 20, 25, 30];
const D_1X = [2, 3, 4, 5, 6, 8, 10, 12];

// Rules that tie several settings together.
function constrain(request) {
    const patch = {};
    const notes = [];
    let refs = request.references || [];
    const framed = !!(request.startFrame || request.endFrame);
    if (framed && refs.length) {
        notes.push('Seedance cannot mix start/end frames with references, so the references were left out.');
        refs = [];
    }
    const sendable = refs.filter((ref) => {
        if (ref.kind === 'video' && !isHttpUrl(ref.url)) {
            notes.push(`Seedance needs a public link for video references, "${ref.name || 'video'}" was left out.`);
            return false;
        }
        if (ref.kind === 'audio' && !ref.base64 && !ref.assetId && !isHttpUrl(ref.url)) {
            notes.push(`Seedance could not read the audio "${ref.name || 'audio'}", so it was left out.`);
            return false;
        }
        return true;
    });
    const hasVisual = sendable.some((r) => r.kind === 'image' || r.kind === 'video');
    refs = sendable.filter((r) => {
        if (r.kind === 'audio' && !hasVisual) {
            notes.push('Seedance needs at least one image or video reference next to audio, so the audio reference was left out.');
            return false;
        }
        return true;
    });
    patch.references = refs;
    return { patch, notes };
}

const model2x = (id, label, extra) => ({
    id,
    label,
    durations: D_2X,
    autoDuration: true,
    ratios: RATIOS_2X,
    resolutions: ['480p', '720p', '1080p', '4k'],
    audio: 'toggle',
    startFrame: true,
    endFrame: true,
    maxImages: 9,
    maxVideos: 3,
    maxAudios: 3,
    negativePrompt: false,
    seed: false,
    constrain: (req) => {
        const out = constrain(req);
        if (req.startFrame || req.endFrame) {
            if (req.ratio !== 'adaptive') out.notes.push('Frame-based clips keep the shape of the start frame.');
            out.patch.ratio = 'adaptive';
        }
        return out;
    },
    ...extra
});

export const SEEDANCE_MODELS = [
    model2x('dreamina-seedance-2-5-260628', 'Seedance 2.5', { durations: D_25, maxImages: 30, maxVideos: 10 }),
    model2x('dreamina-seedance-2-5-flash-261115', 'Seedance 2.5 Flash', { durations: D_25, resolutions: ['480p', '720p'], maxImages: 10, maxVideos: 5 }),
    model2x('dreamina-seedance-2-0-260128', 'Seedance 2.0'),
    model2x('dreamina-seedance-2-0-fast-260128', 'Seedance 2.0 Fast', { resolutions: ['480p', '720p'] }),
    model2x('dreamina-seedance-2-0-mini-260615', 'Seedance 2.0 Mini', { resolutions: ['480p', '720p'] }),
    {
        id: 'seedance-1-0-pro-250528',
        label: 'Seedance 1.0 Pro',
        durations: D_1X,
        ratios: RATIOS_1X,
        resolutions: ['480p', '720p', '1080p'],
        audio: 'none',
        startFrame: true,
        endFrame: true,
        maxImages: 0,
        negativePrompt: false,
        seed: true,
        constrain: (req) => ({ patch: { references: [] }, notes: [] })
    },
    {
        id: 'seedance-1-0-pro-fast-251015',
        label: 'Seedance 1.0 Pro Fast',
        durations: D_1X,
        ratios: RATIOS_1X,
        resolutions: ['480p', '720p', '1080p'],
        audio: 'none',
        startFrame: true,
        endFrame: false,
        maxImages: 0,
        negativePrompt: false,
        seed: true
    }
];

export function buildSeedanceBody(request, model) {
    const content = [{ type: 'text', text: request.prompt }];
    if (request.startFrame) {
        content.push({ type: 'image_url', image_url: { url: mediaDataUrl(request.startFrame) }, role: 'first_frame' });
    }
    if (request.endFrame) {
        content.push({ type: 'image_url', image_url: { url: mediaDataUrl(request.endFrame) }, role: 'last_frame' });
    }
    (request.references || []).forEach((ref) => {
        if (ref.kind === 'image') content.push({ type: 'image_url', image_url: { url: mediaDataUrl(ref) }, role: 'reference_image' });
        else if (ref.kind === 'video') content.push({ type: 'video_url', video_url: { url: ref.url }, role: 'reference_video' });
        else if (ref.kind === 'audio') content.push({ type: 'audio_url', audio_url: { url: mediaDataUrl(ref) }, role: 'reference_audio' });
    });
    const body = { model: model.id, content, watermark: false };
    if (request.resolution) body.resolution = request.resolution;
    if (request.ratio) body.ratio = request.ratio;
    if (request.duration) body.duration = Number(request.duration);
    if (model.audio !== 'none') body.generate_audio = request.audio !== false;
    if (model.seed && Number.isInteger(Number(request.seed)) && request.seed !== null && request.seed !== '' && Number(request.seed) >= 0) {
        body.seed = Number(request.seed);
    }
    return body;
}

const headers = (conn) => ({ Authorization: `Bearer ${conn.apiKey}` });

registerProvider({
    id: 'seedance',
    label: 'Seedance (BytePlus)',
    description: 'ByteDance Seedance 2.5 / 2.0 / 1.0: native audio, start and end frames, image, video and audio references',
    keyUrl: 'https://console.byteplus.com/ark/region:ark+ap-southeast-1/apiKey',
    keyLabel: 'ModelArk API key',
    keyHelp: 'Create an API key in the BytePlus ModelArk console and switch on the Seedance model you want to use.',
    connectionFields: [
        { key: 'apiKey', label: 'ModelArk API key', secret: true, placeholder: 'ark-…' },
        { key: 'baseUrl', label: 'API address', placeholder: SEEDANCE_BASE, advanced: true, help: 'Only change this for another region or a proxy.' }
    ],
    models: SEEDANCE_MODELS,
    defaultModel: SEEDANCE_MODELS[0].id,
    isReady: (conn) => !!(conn && conn.apiKey),
    missing: () => 'Add your BytePlus ModelArk API key in Connections to use Seedance.',
    async submit({ request, model, conn, env }) {
        const base = conn.baseUrl || SEEDANCE_BASE;
        const { json } = await env.request({
            url: joinUrl(base, 'contents/generations/tasks'),
            method: 'POST',
            headers: headers(conn),
            body: buildSeedanceBody(request, model)
        });
        const id = json && (json.id || json.task_id);
        if (!id) throw new Error('Seedance did not return a task id.');
        return { base, id };
    },
    async poll({ state, conn, env }) {
        const { json } = await env.request({
            url: joinUrl(state.base, `contents/generations/tasks/${encodeURIComponent(state.id)}`),
            headers: headers(conn)
        });
        const status = String((json && json.status) || '').toLowerCase();
        if (status === 'succeeded') {
            const url = json.content && (json.content.video_url || json.content.url);
            if (!url) return { status: JOB_STATUS.FAILED, error: 'Seedance finished but returned no video.' };
            return { status: JOB_STATUS.SUCCEEDED, url };
        }
        if (['failed', 'expired', 'cancelled', 'canceled'].includes(status)) {
            const reason = (json.error && (json.error.message || json.error.code)) || status;
            return { status: JOB_STATUS.FAILED, error: `Seedance: ${reason}` };
        }
        return { status: JOB_STATUS.RUNNING, progress: status === 'queued' ? 'Waiting in line' : 'Rendering' };
    }
});
