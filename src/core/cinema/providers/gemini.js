// Google Gemini Omni (the current Google video model on the Gemini API, plain API key).
// POST {base}/interactions with background:true, then GET {base}/interactions/{id}.

import { registerProvider, joinUrl } from '../providerKit';
import { JOB_STATUS } from '../../videoProviders';
import { mediaBase64 } from '../media';

export const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

const rules = (request) => {
    const patch = {};
    const notes = [];
    const refs = request.references || [];
    if (request.startFrame && refs.length) {
        notes.push('Gemini Omni cannot combine a start frame with references, so the references were left out.');
        patch.references = [];
    }
    return { patch, notes };
};

export const GEMINI_MODELS = [
    {
        id: 'gemini-omni-1.2-flash',
        label: 'Gemini Omni 1.2 Flash',
        durations: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
        ratios: ['16:9', '9:16'],
        resolutions: ['360p', '720p', '1080p', '4k'],
        audio: 'native',
        startFrame: true,
        endFrame: false,
        maxImages: 6,
        maxVideos: 1,
        maxAudios: 1,
        negativePrompt: false,
        seed: true,
        constrain: rules
    }
];

const part = (media, type) => ({ type, data: mediaBase64(media), mime_type: media.mime });

export function buildGeminiBody(request, model) {
    const input = [{ type: 'text', text: request.prompt }];
    const refs = (request.references || []).filter((r) => r.base64);
    if (request.startFrame) input.push(part(request.startFrame, 'image'));
    else refs.forEach((ref) => input.push(part(ref, ref.kind)));

    const body = {
        model: model.id,
        input,
        background: true,
        store: true,
        response_format: [{
            type: 'video',
            delivery: 'inline',
            aspect_ratio: request.ratio,
            resolution: request.resolution,
            duration: `${request.duration}s`
        }]
    };
    const videoConfig = {};
    if (request.startFrame) videoConfig.task = 'image_to_video';
    else if (refs.length) videoConfig.task = 'reference_to_video';
    const generationConfig = {};
    if (Object.keys(videoConfig).length) generationConfig.video_config = videoConfig;
    if (request.seed !== null && request.seed !== '' && request.seed !== undefined && Number.isInteger(Number(request.seed)) && Number(request.seed) >= 0) {
        generationConfig.seed = Number(request.seed);
    }
    if (Object.keys(generationConfig).length) body.generation_config = generationConfig;
    return body;
}

const headers = (conn) => ({ 'x-goog-api-key': conn.apiKey });

export function findVideoOutput(interaction) {
    const steps = (interaction && interaction.steps) || [];
    for (const step of steps) {
        for (const item of step.content || []) {
            if (item && item.type === 'video' && (item.data || item.uri)) return item;
        }
    }
    return null;
}

registerProvider({
    id: 'gemini',
    label: 'Google Gemini Omni',
    description: 'Gemini Omni 1.2 Flash with a normal Google AI Studio key: 3 to 15 s, up to 4K, native audio, reference images',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyLabel: 'Google AI Studio API key',
    keyHelp: 'Create a free key at Google AI Studio. Video generation needs billing switched on in your Google account.',
    connectionFields: [
        { key: 'apiKey', label: 'Google AI Studio API key', secret: true, placeholder: 'AIza…' },
        { key: 'baseUrl', label: 'API address', placeholder: GEMINI_BASE, advanced: true }
    ],
    models: GEMINI_MODELS,
    defaultModel: GEMINI_MODELS[0].id,
    isReady: (conn) => !!(conn && conn.apiKey),
    missing: () => 'Add your Google AI Studio API key in Connections to use Gemini Omni.',
    async submit({ request, model, conn, env }) {
        const base = conn.baseUrl || GEMINI_BASE;
        const { json } = await env.request({
            url: joinUrl(base, 'interactions'),
            method: 'POST',
            headers: headers(conn),
            body: buildGeminiBody(request, model)
        });
        if (!json || !json.id) throw new Error('Gemini did not return an interaction id.');
        return { base, id: json.id };
    },
    async poll({ state, conn, env }) {
        const { json } = await env.request({
            url: joinUrl(state.base, `interactions/${encodeURIComponent(state.id)}`),
            headers: headers(conn)
        });
        const status = String((json && json.status) || '').toLowerCase();
        if (status === 'failed' || status === 'cancelled') {
            return { status: JOB_STATUS.FAILED, error: `Gemini: ${(json.error && json.error.message) || status}` };
        }
        if (status === 'completed' || status === 'incomplete') {
            const video = findVideoOutput(json);
            if (!video) return { status: JOB_STATUS.FAILED, error: 'Gemini finished without a video. The prompt may have been blocked by safety filters.' };
            if (video.data) return { status: JOB_STATUS.SUCCEEDED, dataBase64: video.data, mime: video.mime_type || 'video/mp4' };
            let sameHost = false;
            try { sameHost = new URL(video.uri).host === new URL(state.base).host; } catch (_) { sameHost = false; }
            return { status: JOB_STATUS.SUCCEEDED, url: video.uri, mime: video.mime_type || 'video/mp4', downloadHeaders: sameHost ? headers(conn) : undefined };
        }
        return { status: JOB_STATUS.RUNNING, progress: 'Rendering' };
    }
});
