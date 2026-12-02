// Shared plumbing for HTTP based video providers.
//
// A provider spec supplies the model list and two async functions:
//   submit({ request, model, conn, env }) -> state   (anything JSON, must hold what poll needs)
//   poll({ state, conn, env })            -> { status, url?, dataBase64?, mime?, downloadHeaders?, error?, progress? }
// The kit turns that into the registry interface. Job ids carry their own state,
// so a render can be picked up again after the app restarts.

import { registerVideoProvider, JOB_STATUS } from '../videoProviders';
import { requestJson, ApiError } from '../net';
import { connectionFor } from './connections';
import { findModel, modelCaps, normalizeRequest } from './capabilities';
import { base64UrlEncode, base64UrlDecode } from './media';

export const encodeJob = (providerId, state) => `${providerId}~${base64UrlEncode(JSON.stringify(state))}`;

export function decodeJob(jobId) {
    const text = String(jobId || '');
    const at = text.indexOf('~');
    if (at < 0) return null;
    try {
        return { providerId: text.slice(0, at), state: JSON.parse(base64UrlDecode(text.slice(at + 1))) };
    } catch (_) {
        return null;
    }
}

export const defaultEnv = () => ({
    request: requestJson,
    connection: connectionFor,
    now: () => Date.now()
});

const trimSlash = (value) => String(value || '').replace(/\/+$/, '');
export const joinUrl = (base, path) => `${trimSlash(base)}/${String(path).replace(/^\/+/, '')}`;

const transient = (error) => !(error instanceof ApiError) || error.status === 429 || error.status >= 500;

export function createProvider(spec) {
    const provider = {
        id: spec.id,
        label: spec.label,
        description: spec.description || '',
        keyUrl: spec.keyUrl || null,
        keyLabel: spec.keyLabel || 'API key',
        keyHelp: spec.keyHelp || '',
        connectionFields: spec.connectionFields || [],
        models: spec.models,
        defaultModel: spec.defaultModel || spec.models[0].id,
        resumable: true,
        advanced: true,
        capabilities: {
            textToVideo: true,
            imageToVideo: spec.models.some((m) => m.startFrame),
            durations: spec.models[0].durations.filter((d) => d > 0),
            ratios: spec.models[0].ratios
        },
        isConfigured(settings) {
            const conn = connectionFor(spec.id, settings);
            return spec.isReady(conn);
        },
        missing(conn) {
            return spec.missing ? spec.missing(conn) : '';
        },
        async generate(prompt, refs = [], opts = {}) {
            const env = opts.env || defaultEnv();
            const conn = await Promise.resolve(env.connection(spec.id));
            if (!spec.isReady(conn)) {
                throw new Error(spec.missing ? spec.missing(conn) : `${spec.label} is not set up yet.`);
            }
            const model = findModel(provider, opts.model || conn.model || provider.defaultModel);
            const requested = {
                prompt,
                negativePrompt: opts.negativePrompt || '',
                duration: opts.duration,
                ratio: opts.ratio,
                resolution: opts.resolution,
                seed: opts.seed ?? null,
                audio: opts.audio !== false,
                quality: opts.quality || '',
                startFrame: opts.startFrame || null,
                endFrame: opts.endFrame || null,
                references: refs || []
            };
            const { request, notes } = normalizeRequest(model, requested);
            const state = await spec.submit({ request, model, conn, env });
            return { jobId: encodeJob(spec.id, { ...state, model: model.id }), status: JOB_STATUS.RUNNING, notes };
        },
        async poll(jobId, envOverride) {
            const decoded = decodeJob(jobId);
            if (!decoded) return { jobId, status: JOB_STATUS.FAILED, error: 'Unknown job' };
            const env = envOverride || defaultEnv();
            try {
                const conn = await Promise.resolve(env.connection(spec.id));
                const result = await spec.poll({ state: decoded.state, conn, env });
                return { jobId, ...result };
            } catch (error) {
                if (transient(error)) {
                    return { jobId, status: JOB_STATUS.RUNNING, warning: (error && error.message) || 'Connection problem, retrying' };
                }
                return { jobId, status: JOB_STATUS.FAILED, error: (error && error.message) || String(error) };
            }
        }
    };
    return provider;
}

export const registerProvider = (spec) => registerVideoProvider(createProvider(spec));

export { modelCaps };
