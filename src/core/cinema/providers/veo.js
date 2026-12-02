// Google Veo 3 / 3.1 on Vertex AI.
// POST {models}/{model}:predictLongRunning, then POST {models}/{model}:fetchPredictOperation.
// Video comes back as base64 bytes, so no Cloud Storage bucket is needed.

import { registerProvider } from '../providerKit';
import { JOB_STATUS } from '../../videoProviders';
import { mediaBase64 } from '../media';
import { googleAccessToken } from '../tokens';

export const VEO_DEFAULT_LOCATION = 'us-central1';

export const vertexBase = (conn) => {
    if (conn.baseUrl) return String(conn.baseUrl).replace(/\/+$/, '');
    const location = conn.location || VEO_DEFAULT_LOCATION;
    return location === 'global' ? 'https://aiplatform.googleapis.com/v1' : `https://${location}-aiplatform.googleapis.com/v1`;
};

const veo31Rules = (request) => {
    const patch = {};
    const notes = [];
    if (request.endFrame && !request.startFrame) {
        notes.push('An end frame needs a start frame, so the end frame was ignored.');
        patch.endFrame = null;
    }
    const refs = request.references || [];
    if (refs.length && request.startFrame) {
        notes.push('Veo cannot mix a start frame with reference images, so the references were left out.');
        patch.references = [];
    }
    const usesRefs = (patch.references || refs).length > 0;
    if ((usesRefs || request.endFrame || request.resolution === '1080p') && request.duration !== 8) {
        notes.push('Veo makes 8 second clips when you use references, an end frame or 1080p.');
        patch.duration = 8;
    }
    return { patch, notes };
};

const veoModel = (id, label, extra) => ({
    id,
    label,
    durations: [4, 6, 8],
    ratios: ['16:9', '9:16'],
    resolutions: ['720p', '1080p'],
    audio: 'toggle',
    startFrame: true,
    endFrame: false,
    maxImages: 0,
    negativePrompt: true,
    seed: true,
    ...extra
});

export const VEO_MODELS = [
    veoModel('veo-3.1-generate-001', 'Veo 3.1', { endFrame: true, maxImages: 3, constrain: veo31Rules }),
    veoModel('veo-3.1-fast-generate-001', 'Veo 3.1 Fast', { endFrame: true, maxImages: 3, constrain: veo31Rules }),
    veoModel('veo-3.0-generate-001', 'Veo 3', {}),
    veoModel('veo-3.0-fast-generate-001', 'Veo 3 Fast', {})
];

const inlineImage = (media) => ({ bytesBase64Encoded: mediaBase64(media), mimeType: media.mime || 'image/png' });

export function buildVeoBody(request, model) {
    const instance = { prompt: request.prompt };
    if (request.startFrame) instance.image = inlineImage(request.startFrame);
    if (request.endFrame) instance.lastFrame = inlineImage(request.endFrame);
    const refs = (request.references || []).filter((r) => r.kind === 'image');
    if (refs.length) {
        instance.referenceImages = refs.map((ref) => ({ image: inlineImage(ref), referenceType: 'asset' }));
    }
    const parameters = {
        aspectRatio: request.ratio,
        durationSeconds: Number(request.duration),
        sampleCount: 1,
        generateAudio: request.audio !== false
    };
    if (request.resolution) parameters.resolution = request.resolution;
    if (request.negativePrompt) parameters.negativePrompt = request.negativePrompt;
    if (model.seed && request.seed !== null && request.seed !== '' && Number.isInteger(Number(request.seed)) && Number(request.seed) >= 0) {
        parameters.seed = Number(request.seed);
    }
    return { instances: [instance], parameters };
}

const authHeaders = async (conn, env) => ({ Authorization: `Bearer ${await googleAccessToken(conn.apiKey, { request: env.request, now: () => Math.floor(env.now() / 1000) })}` });

const modelUrl = (conn, modelId) => {
    const location = conn.location || VEO_DEFAULT_LOCATION;
    return `${vertexBase(conn)}/projects/${encodeURIComponent(conn.project)}/locations/${encodeURIComponent(location)}/publishers/google/models/${encodeURIComponent(modelId)}`;
};

registerProvider({
    id: 'veo',
    label: 'Google Veo 3',
    description: 'Veo 3.1 / 3 on Google Cloud Vertex AI: native audio, start and end frames, up to 3 reference images, 1080p',
    keyUrl: 'https://console.cloud.google.com/vertex-ai/studio/media',
    keyLabel: 'Access token or service account',
    keyHelp: 'Veo runs on Google Cloud (Vertex AI). Paste a service account JSON file (best, it renews itself) or a token from "gcloud auth print-access-token" (lasts about an hour). Also enter your Google Cloud project id.',
    connectionFields: [
        { key: 'apiKey', label: 'Service account JSON or access token', secret: true, multiline: true, placeholder: '{ "type": "service_account", … }' },
        { key: 'project', label: 'Google Cloud project id', placeholder: 'my-film-project' },
        { key: 'location', label: 'Region', placeholder: VEO_DEFAULT_LOCATION, advanced: true },
        { key: 'baseUrl', label: 'API address', placeholder: 'https://us-central1-aiplatform.googleapis.com/v1', advanced: true }
    ],
    models: VEO_MODELS,
    defaultModel: VEO_MODELS[0].id,
    isReady: (conn) => !!(conn && conn.apiKey && conn.project),
    missing: (conn) => (conn && conn.apiKey ? 'Add your Google Cloud project id in Connections to use Veo.' : 'Add your Google Cloud credentials and project id in Connections to use Veo.'),
    async submit({ request, model, conn, env }) {
        const url = modelUrl(conn, model.id);
        const { json } = await env.request({
            url: `${url}:predictLongRunning`,
            method: 'POST',
            headers: await authHeaders(conn, env),
            body: buildVeoBody(request, model)
        });
        if (!json || !json.name) throw new Error('Veo did not return an operation name.');
        return { url, operation: json.name };
    },
    async poll({ state, conn, env }) {
        const { json } = await env.request({
            url: `${state.url}:fetchPredictOperation`,
            method: 'POST',
            headers: await authHeaders(conn, env),
            body: { operationName: state.operation }
        });
        if (!json || !json.done) return { status: JOB_STATUS.RUNNING, progress: 'Rendering' };
        if (json.error) return { status: JOB_STATUS.FAILED, error: `Veo: ${json.error.message || json.error.code || 'generation failed'}` };
        const response = json.response || {};
        const video = (response.videos || [])[0] || ((response.generatedSamples || [])[0] || {}).video;
        if (video && video.bytesBase64Encoded) {
            return { status: JOB_STATUS.SUCCEEDED, dataBase64: video.bytesBase64Encoded, mime: video.mimeType || 'video/mp4' };
        }
        if (video && (video.uri || video.gcsUri) && /^https?:/i.test(video.uri || '')) {
            return { status: JOB_STATUS.SUCCEEDED, url: video.uri, mime: video.mimeType || 'video/mp4' };
        }
        const reasons = (response.raiMediaFilteredReasons || []).join(' ');
        return {
            status: JOB_STATUS.FAILED,
            error: reasons ? `Veo blocked the video: ${reasons}` : 'Veo finished without a video. The prompt may have been blocked by safety filters.'
        };
    }
});
