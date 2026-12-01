// Custom API provider: describe any video API with request templates.
// Definitions are saved with the connections and registered as providers named custom_<id>.

import { registerVideoProvider, unregisterVideoProvider, listVideoProviders, JOB_STATUS } from '../../videoProviders';
import { ApiError } from '../../net';
import { createProvider } from '../providerKit';
import { mediaDataUrl, mediaBase64 } from '../media';
import { renderTemplate, getPath, splitList, pixelSize } from '../template';

export const CUSTOM_PREFIX = 'custom_';

export const CUSTOM_TEMPLATES = [
    {
        id: 'generic-async',
        label: 'Generic: submit, then check until ready',
        def: {
            mode: 'async',
            baseUrl: 'https://api.example.com/v1',
            models: 'my-video-model',
            submit: {
                method: 'POST',
                url: '{{baseUrl}}/videos',
                headers: 'Authorization: Bearer {{apiKey}}',
                body: '{\n  "model": {{model|json}},\n  "prompt": {{prompt|json}},\n  "duration": {{duration|json}},\n  "aspect_ratio": {{ratio|json}},\n  "image": {{startFrameDataUrl|json}}\n}'
            },
            idPath: 'id',
            pollUrlPath: '',
            poll: { method: 'GET', url: '{{baseUrl}}/videos/{{jobId}}', headers: 'Authorization: Bearer {{apiKey}}' },
            statusPath: 'status',
            doneValues: 'succeeded, completed',
            failedValues: 'failed, error, cancelled',
            resultUrlPath: '',
            videoUrlPath: 'video_url',
            videoBase64Path: '',
            errorPath: 'error.message'
        }
    },
    {
        id: 'generic-sync',
        label: 'Generic: one call returns the video',
        def: {
            mode: 'sync',
            baseUrl: 'https://api.example.com/v1',
            models: 'my-video-model',
            submit: {
                method: 'POST',
                url: '{{baseUrl}}/generate',
                headers: 'Authorization: Bearer {{apiKey}}',
                body: '{\n  "model": {{model|json}},\n  "prompt": {{prompt|json}},\n  "duration": {{duration|json}},\n  "aspect_ratio": {{ratio|json}}\n}'
            },
            videoUrlPath: 'data.0.url',
            videoBase64Path: '',
            errorPath: 'error.message'
        }
    },
    {
        id: 'replicate',
        label: 'Replicate',
        def: {
            mode: 'async',
            baseUrl: 'https://api.replicate.com/v1',
            models: 'owner/video-model',
            submit: {
                method: 'POST',
                url: '{{baseUrl}}/models/{{model}}/predictions',
                headers: 'Authorization: Bearer {{apiKey}}',
                body: '{\n  "input": {\n    "prompt": {{prompt|json}},\n    "duration": {{duration|json}},\n    "aspect_ratio": {{ratio|json}}\n  }\n}'
            },
            idPath: 'id',
            pollUrlPath: 'urls.get',
            poll: { method: 'GET', url: '{{baseUrl}}/predictions/{{jobId}}', headers: 'Authorization: Bearer {{apiKey}}' },
            statusPath: 'status',
            doneValues: 'succeeded',
            failedValues: 'failed, canceled',
            resultUrlPath: '',
            videoUrlPath: 'output',
            videoBase64Path: '',
            errorPath: 'error'
        }
    },
    {
        id: 'fal',
        label: 'fal.ai queue',
        def: {
            mode: 'async',
            baseUrl: 'https://queue.fal.run',
            models: 'fal-ai/your-video-model',
            submit: {
                method: 'POST',
                url: '{{baseUrl}}/{{model}}',
                headers: 'Authorization: Key {{apiKey}}',
                body: '{\n  "prompt": {{prompt|json}},\n  "duration": "{{duration}}",\n  "aspect_ratio": {{ratio|json}}\n}'
            },
            idPath: 'request_id',
            pollUrlPath: 'status_url',
            poll: { method: 'GET', url: '', headers: 'Authorization: Key {{apiKey}}' },
            statusPath: 'status',
            doneValues: 'COMPLETED',
            failedValues: 'FAILED, ERROR',
            resultUrlPath: 'response_url',
            videoUrlPath: 'video.url',
            videoBase64Path: '',
            errorPath: 'detail'
        }
    }
];

export const blankCustomDef = (template = CUSTOM_TEMPLATES[0]) => ({
    id: `${CUSTOM_PREFIX}${Date.now().toString(36)}`,
    name: 'My video API',
    capabilities: {
        durations: '5, 10',
        ratios: '16:9, 9:16',
        resolutions: '',
        audio: false,
        startFrame: false,
        endFrame: false,
        maxImages: 0,
        maxVideos: 0,
        maxAudios: 0,
        negativePrompt: true,
        seed: true
    },
    ...JSON.parse(JSON.stringify(template.def))
});

export function parseHeaders(text) {
    const headers = {};
    String(text || '').split(/\r?\n/).forEach((line) => {
        const at = line.indexOf(':');
        if (at <= 0) return;
        headers[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    });
    return headers;
}

export function templateVars(request, model, conn, def) {
    const size = pixelSize(request.ratio, request.resolution);
    const refs = request.references || [];
    const start = request.startFrame;
    const end = request.endFrame;
    return {
        prompt: request.prompt,
        negativePrompt: request.negativePrompt || '',
        model: model.id,
        duration: request.duration,
        ratio: request.ratio,
        resolution: request.resolution || '',
        width: size.width,
        height: size.height,
        seed: request.seed === null || request.seed === undefined || request.seed === '' ? null : Number(request.seed),
        audio: request.audio !== false,
        quality: request.quality || '',
        apiKey: conn.apiKey || '',
        baseUrl: String(conn.baseUrl || def.baseUrl || '').replace(/\/+$/, ''),
        startFrameDataUrl: start ? mediaDataUrl(start) : null,
        startFrameBase64: start ? mediaBase64(start) : '',
        endFrameDataUrl: end ? mediaDataUrl(end) : null,
        endFrameBase64: end ? mediaBase64(end) : '',
        references: refs.map((r) => ({ kind: r.kind, mime: r.mime, name: r.name, base64: r.base64 ? mediaBase64(r) : undefined, url: r.url })),
        referenceImages: refs.filter((r) => r.kind === 'image').map((r) => mediaDataUrl(r))
    };
}

export function renderRequest(spec, vars) {
    const headers = {};
    Object.entries(parseHeaders(spec.headers)).forEach(([k, v]) => { headers[k] = renderTemplate(v, vars); });
    return {
        method: String(spec.method || 'POST').toUpperCase(),
        url: renderTemplate(spec.url, vars).trim(),
        headers,
        body: spec.body ? renderTemplate(spec.body, vars) : undefined
    };
}

const firstUrl = (value) => {
    if (Array.isArray(value)) return firstUrl(value[0]);
    if (value && typeof value === 'object') return firstUrl(value.url || value.uri || value.video_url);
    return typeof value === 'string' ? value : '';
};

const caps = (def) => {
    const c = def.capabilities || {};
    const durations = splitList(c.durations).map(Number).filter((n) => n > 0);
    return {
        durations: durations.length ? durations : [5],
        ratios: splitList(c.ratios).length ? splitList(c.ratios) : ['16:9'],
        resolutions: splitList(c.resolutions),
        audio: c.audio ? 'toggle' : 'none',
        startFrame: !!c.startFrame,
        endFrame: !!c.endFrame,
        maxImages: Number(c.maxImages) || 0,
        maxVideos: Number(c.maxVideos) || 0,
        maxAudios: Number(c.maxAudios) || 0,
        negativePrompt: !!c.negativePrompt,
        seed: !!c.seed
    };
};

const syncResults = new Map();

const bodyOf = (json, text, def) => {
    const message = def.errorPath ? getPath(json, def.errorPath) : undefined;
    return typeof message === 'string' ? message : (message && message.message) || '';
};

export function buildCustomProvider(def) {
    const modelNames = splitList(def.models);
    const models = (modelNames.length ? modelNames : ['default']).map((id) => ({ id, label: id, ...caps(def) }));
    const spec = {
        id: def.id,
        label: def.name || 'Custom API',
        description: 'Your own video API',
        keyLabel: 'API key',
        models,
        defaultModel: models[0].id,
        isReady: (conn) => !!def.submit && !!def.submit.url && (!/\{\{\s*apiKey/.test(JSON.stringify(def.submit)) || !!(conn && conn.apiKey)),
        missing: (conn) => (!def.submit || !def.submit.url ? `${def.name || 'Custom API'} has no address yet.` : `Add the API key for ${def.name || 'the custom API'} in Connections.`),
        async submit({ request, model, conn, env }) {
            const vars = templateVars(request, model, conn, def);
            const call = renderRequest(def.submit, vars);
            if (!call.url) throw new Error('The custom API has no address to call.');
            const { json, text } = await env.request(call);
            if (def.mode === 'sync') {
                const url = firstUrl(getPath(json, def.videoUrlPath));
                const b64 = def.videoBase64Path ? getPath(json, def.videoBase64Path) : '';
                if (!url && !b64) throw new Error(bodyOf(json, text, def) || 'The custom API answered, but no video was found at the path you set.');
                const ref = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
                syncResults.set(ref, url ? { url } : { dataBase64: String(b64).replace(/^data:[^;,]+;base64,/, ''), mime: 'video/mp4' });
                return { sync: ref, vars: { baseUrl: vars.baseUrl } };
            }
            const id = getPath(json, def.idPath);
            if (id === undefined || id === null || id === '') throw new Error(bodyOf(json, text, def) || 'The custom API did not return a job id at the path you set.');
            const state = { jobId: String(id), vars: { baseUrl: vars.baseUrl, model: model.id } };
            if (def.pollUrlPath) {
                const pollUrl = getPath(json, def.pollUrlPath);
                if (typeof pollUrl === 'string' && pollUrl) state.pollUrl = pollUrl;
            }
            return state;
        },
        async poll({ state, conn, env }) {
            if (state.sync) {
                const result = syncResults.get(state.sync);
                if (!result) return { status: JOB_STATUS.FAILED, error: 'This render was interrupted before it finished.' };
                return { status: JOB_STATUS.SUCCEEDED, ...result };
            }
            const vars = { ...state.vars, apiKey: conn.apiKey || '', jobId: state.jobId };
            const call = renderRequest(def.poll || {}, vars);
            if (state.pollUrl) call.url = state.pollUrl;
            if (!call.url) throw new ApiError('The custom API has no status address.', 400);
            const { json, text } = await env.request({ ...call, body: call.method === 'GET' ? undefined : call.body });
            const statusValue = def.statusPath ? getPath(json, def.statusPath) : undefined;
            const status = statusValue === undefined || statusValue === null ? '' : String(statusValue).toLowerCase();
            const done = splitList(def.doneValues).map((s) => s.toLowerCase());
            const failed = splitList(def.failedValues).map((s) => s.toLowerCase());
            if (failed.includes(status)) {
                return { status: JOB_STATUS.FAILED, error: bodyOf(json, text, def) || `The custom API reported "${statusValue}".` };
            }
            const finished = def.statusPath ? done.includes(status) : !!firstUrl(getPath(json, def.videoUrlPath));
            if (!finished) return { status: JOB_STATUS.RUNNING, progress: statusValue ? String(statusValue) : 'Rendering' };

            let payload = json;
            if (def.resultUrlPath) {
                const resultUrl = getPath(json, def.resultUrlPath);
                if (typeof resultUrl === 'string' && resultUrl) {
                    ({ json: payload } = await env.request({ url: resultUrl, method: 'GET', headers: call.headers }));
                }
            }
            const url = firstUrl(getPath(payload, def.videoUrlPath));
            const b64 = def.videoBase64Path ? getPath(payload, def.videoBase64Path) : '';
            if (url) return { status: JOB_STATUS.SUCCEEDED, url };
            if (b64) return { status: JOB_STATUS.SUCCEEDED, dataBase64: String(b64).replace(/^data:[^;,]+;base64,/, ''), mime: 'video/mp4' };
            return { status: JOB_STATUS.FAILED, error: 'The custom API finished, but no video was found at the path you set.' };
        }
    };
    const provider = createProvider(spec);
    provider.custom = true;
    provider.resumable = def.mode !== 'sync';
    return provider;
}

export function syncCustomProviders(defs) {
    listVideoProviders().filter((p) => p.custom).forEach((p) => unregisterVideoProvider(p.id));
    (defs || []).forEach((def) => {
        if (!def || !def.id) return;
        try { registerVideoProvider(buildCustomProvider(def)); } catch (_) { /* a broken definition must not stop the others */ }
    });
}
