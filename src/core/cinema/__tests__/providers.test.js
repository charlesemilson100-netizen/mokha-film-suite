import { webcrypto } from 'crypto';
import { TextEncoder as NodeTextEncoder } from 'util';
import { getVideoProvider, JOB_STATUS } from '../../videoProviders';
import '../providers';
import { buildSeedanceBody, SEEDANCE_MODELS } from '../providers/seedance';
import { buildKlingBody, KLING_MODELS } from '../providers/kling';
import { buildVeoBody, VEO_MODELS, vertexBase } from '../providers/veo';
import { buildGeminiBody, GEMINI_MODELS } from '../providers/gemini';
import { blankCustomDef, buildCustomProvider, CUSTOM_TEMPLATES, parseHeaders } from '../providers/custom';
import { decodeJob } from '../providerKit';
import { normalizeRequest, providerModels } from '../capabilities';
import { renderTemplate, pixelSize } from '../template';
import { signKlingJwt, googleAccessToken, clearTokenCache } from '../tokens';
import { base64UrlDecode } from '../media';

if (typeof global.TextEncoder === 'undefined') global.TextEncoder = NodeTextEncoder;
Object.defineProperty(global, 'crypto', { value: webcrypto, configurable: true });

const png = { kind: 'image', mime: 'image/png', base64: 'QUJD', name: 'Mara' };

// A fake network: records calls and answers from a queue of canned replies.
const fakeEnv = (conn, replies) => {
    const calls = [];
    const queue = [...replies];
    return {
        calls,
        now: () => 1_700_000_000_000,
        connection: async () => conn,
        request: async (spec) => {
            calls.push(spec);
            const next = queue.length > 1 ? queue.shift() : queue[0];
            if (next instanceof Error) throw next;
            return { status: 200, json: next, text: JSON.stringify(next) };
        }
    };
};

describe('registered providers', () => {
    test('seedance, kling, veo, gemini are available with models', () => {
        ['seedance', 'kling', 'veo', 'gemini'].forEach((id) => {
            const provider = getVideoProvider(id);
            expect(provider).toBeTruthy();
            expect(provider.models.length).toBeGreaterThan(0);
            expect(provider.resumable).toBe(true);
        });
    });

    test('a bridge provider without models still gets one synthesized model', () => {
        const models = providerModels(getVideoProvider('runway'));
        expect(models).toHaveLength(1);
        expect(models[0].durations.length).toBeGreaterThan(0);
    });
});

describe('normalizeRequest', () => {
    const model = {
        id: 'm', label: 'M', durations: [5, 10], ratios: ['16:9'], resolutions: ['720p'], audio: 'none',
        startFrame: false, maxImages: 1, negativePrompt: false, seed: false
    };

    test('clamps duration, ratio, resolution and strips unsupported options', () => {
        const { request, notes } = normalizeRequest(model, {
            prompt: 'p', duration: 7, ratio: '9:16', resolution: '4k', audio: true, negativePrompt: 'blur', seed: 4,
            startFrame: png, references: [png, { ...png, name: 'two' }, { kind: 'video', url: 'https://x/v.mp4' }]
        });
        expect(request.duration).toBe(5);
        expect(request.ratio).toBe('16:9');
        expect(request.resolution).toBe('720p');
        expect(request.audio).toBe(false);
        expect(request.negativePrompt).toBe('');
        expect(request.prompt).toMatch(/Avoid: blur/);
        expect(request.seed).toBeNull();
        expect(request.startFrame).toBeNull();
        expect(request.references).toHaveLength(1);
        expect(notes.length).toBeGreaterThanOrEqual(7);
    });
});

describe('Seedance', () => {
    const model = SEEDANCE_MODELS[0];

    test('body carries frames, references and settings', () => {
        const { request } = normalizeRequest(model, { prompt: 'a cat', duration: 6, ratio: '16:9', resolution: '720p', audio: true, references: [png] });
        const body = buildSeedanceBody(request, model);
        expect(body.model).toBe(model.id);
        expect(body.content[0]).toEqual({ type: 'text', text: 'a cat' });
        expect(body.content[1]).toMatchObject({ type: 'image_url', role: 'reference_image' });
        expect(body.content[1].image_url.url).toBe('data:image/png;base64,QUJD');
        expect(body).toMatchObject({ duration: 6, ratio: '16:9', resolution: '720p', generate_audio: true });
    });

    test('frames replace references and force adaptive ratio', () => {
        const { request, notes } = normalizeRequest(model, { prompt: 'x', duration: 5, ratio: '16:9', resolution: '720p', startFrame: png, references: [png] });
        expect(request.references).toHaveLength(0);
        expect(request.ratio).toBe('adaptive');
        expect(notes.join(' ')).toMatch(/cannot mix/);
        const body = buildSeedanceBody(request, model);
        expect(body.content[1].role).toBe('first_frame');
    });

    test('submits then polls to a video link', async () => {
        const provider = getVideoProvider('seedance');
        const env = fakeEnv({ apiKey: 'k' }, [{ id: 'task-1' }]);
        const { jobId, status } = await provider.generate('hello', [], { env, duration: 5, ratio: '16:9', resolution: '720p' });
        expect(status).toBe(JOB_STATUS.RUNNING);
        expect(env.calls[0].url).toMatch(/contents\/generations\/tasks$/);
        expect(env.calls[0].headers.Authorization).toBe('Bearer k');
        expect(decodeJob(jobId).state.id).toBe('task-1');

        const running = await provider.poll(jobId, fakeEnv({ apiKey: 'k' }, [{ status: 'running' }]));
        expect(running.status).toBe(JOB_STATUS.RUNNING);
        const done = await provider.poll(jobId, fakeEnv({ apiKey: 'k' }, [{ status: 'succeeded', content: { video_url: 'https://cdn/v.mp4' } }]));
        expect(done).toMatchObject({ status: JOB_STATUS.SUCCEEDED, url: 'https://cdn/v.mp4' });
        const failed = await provider.poll(jobId, fakeEnv({ apiKey: 'k' }, [{ status: 'failed', error: { message: 'blocked' } }]));
        expect(failed.status).toBe(JOB_STATUS.FAILED);
        expect(failed.error).toMatch(/blocked/);
    });

    test('a network hiccup keeps the render running, a 4xx fails it', async () => {
        const { ApiError } = require('../../net');
        const provider = getVideoProvider('seedance');
        const { jobId } = await provider.generate('hello', [], { env: fakeEnv({ apiKey: 'k' }, [{ id: 't' }]), duration: 5, ratio: '16:9', resolution: '720p' });
        const flaky = await provider.poll(jobId, fakeEnv({ apiKey: 'k' }, [new Error('network down')]));
        expect(flaky.status).toBe(JOB_STATUS.RUNNING);
        const rate = await provider.poll(jobId, fakeEnv({ apiKey: 'k' }, [new ApiError('slow down', 429)]));
        expect(rate.status).toBe(JOB_STATUS.RUNNING);
        const denied = await provider.poll(jobId, fakeEnv({ apiKey: 'k' }, [new ApiError('bad key', 401)]));
        expect(denied.status).toBe(JOB_STATUS.FAILED);
    });

    test('missing key is reported in plain words', async () => {
        const provider = getVideoProvider('seedance');
        await expect(provider.generate('x', [], { env: fakeEnv({}, [{}]) })).rejects.toThrow(/Connections/);
    });
});

describe('Kling', () => {
    test('text and image bodies', () => {
        const model = KLING_MODELS[0];
        const { request } = normalizeRequest(model, { prompt: 'a dog', duration: 5, ratio: '16:9', resolution: '', audio: true });
        const body = buildKlingBody(request, model);
        expect(body.prompt).toBe('a dog');
        expect(body.model_name).toBe(model.id);
        const withFrame = buildKlingBody({ ...request, startFrame: png }, model);
        expect(withFrame.image).toBe('QUJD');
    });

    test('picks the endpoint from the frames and reads the result', async () => {
        const provider = getVideoProvider('kling');
        const env = fakeEnv({ apiKey: 'k' }, [{ code: 0, data: { task_id: 'k1' } }]);
        const { jobId } = await provider.generate('x', [], { env, duration: 5, ratio: '16:9', startFrame: png });
        expect(env.calls[0].url).toMatch(/v1\/videos\/image2video$/);
        const done = await provider.poll(jobId, fakeEnv({ apiKey: 'k' }, [{ code: 0, data: { task_status: 'succeed', task_result: { videos: [{ url: 'https://k/v.mp4' }] } } }]));
        expect(done.url).toBe('https://k/v.mp4');
        const bad = await provider.poll(jobId, fakeEnv({ apiKey: 'k' }, [{ code: 1102, message: 'balance' }]));
        expect(bad.status).toBe(JOB_STATUS.FAILED);
    });

    test('access and secret key are exchanged for a signed token', async () => {
        const provider = getVideoProvider('kling');
        const env = fakeEnv({ apiKey: 'ak', secretKey: 'sk' }, [{ code: 0, data: { task_id: 'k1' } }]);
        await provider.generate('x', [], { env, duration: 5, ratio: '16:9' });
        const token = env.calls[0].headers.Authorization.replace('Bearer ', '');
        expect(token.split('.')).toHaveLength(3);
    });

    test('signKlingJwt builds a valid HS256 token', async () => {
        const token = await signKlingJwt('AK', 'SECRET', { subtle: webcrypto.subtle, now: () => 1000 });
        const [h, p, s] = token.split('.');
        expect(JSON.parse(base64UrlDecode(h))).toEqual({ alg: 'HS256', typ: 'JWT' });
        expect(JSON.parse(base64UrlDecode(p))).toMatchObject({ iss: 'AK', exp: 2800 });
        const key = await webcrypto.subtle.importKey('raw', new TextEncoder().encode('SECRET'), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
        const sig = Uint8Array.from(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
        expect(await webcrypto.subtle.verify('HMAC', key, sig, new TextEncoder().encode(`${h}.${p}`))).toBe(true);
    });
});

describe('Google Veo', () => {
    const model = VEO_MODELS[0];

    test('region picks the host', () => {
        expect(vertexBase({ location: 'europe-west4' })).toBe('https://europe-west4-aiplatform.googleapis.com/v1');
        expect(vertexBase({ location: 'global' })).toBe('https://aiplatform.googleapis.com/v1');
    });

    test('references and 1080p force 8 seconds', () => {
        const { request, notes } = normalizeRequest(model, { prompt: 'x', duration: 4, ratio: '16:9', resolution: '1080p', audio: true, references: [png] });
        expect(request.duration).toBe(8);
        expect(notes.join(' ')).toMatch(/8 second/);
        const body = buildVeoBody(request, model);
        expect(body.instances[0].referenceImages[0]).toEqual({ image: { bytesBase64Encoded: 'QUJD', mimeType: 'image/png' }, referenceType: 'asset' });
        expect(body.parameters).toMatchObject({ aspectRatio: '16:9', durationSeconds: 8, generateAudio: true, resolution: '1080p' });
    });

    test('start frame, end frame and negative prompt', () => {
        const { request } = normalizeRequest(model, { prompt: 'x', duration: 8, ratio: '16:9', resolution: '720p', startFrame: png, endFrame: png, negativePrompt: 'blur' });
        const body = buildVeoBody(request, model);
        expect(body.instances[0].image.bytesBase64Encoded).toBe('QUJD');
        expect(body.instances[0].lastFrame.bytesBase64Encoded).toBe('QUJD');
        expect(body.parameters.negativePrompt).toBe('blur');
    });

    test('submits to the Vertex endpoint and returns the video bytes', async () => {
        const provider = getVideoProvider('veo');
        const conn = { apiKey: 'ya29.token', project: 'film-proj', location: 'us-central1' };
        const env = fakeEnv(conn, [{ name: 'projects/p/operations/1' }]);
        const { jobId } = await provider.generate('x', [], { env, duration: 8, ratio: '16:9', resolution: '720p' });
        expect(env.calls[0].url).toBe('https://us-central1-aiplatform.googleapis.com/v1/projects/film-proj/locations/us-central1/publishers/google/models/veo-3.1-generate-001:predictLongRunning');
        expect(env.calls[0].headers.Authorization).toBe('Bearer ya29.token');

        const pending = await provider.poll(jobId, fakeEnv(conn, [{ done: false }]));
        expect(pending.status).toBe(JOB_STATUS.RUNNING);
        const done = await provider.poll(jobId, fakeEnv(conn, [{ done: true, response: { videos: [{ bytesBase64Encoded: 'AAAA', mimeType: 'video/mp4' }] } }]));
        expect(done).toMatchObject({ status: JOB_STATUS.SUCCEEDED, dataBase64: 'AAAA', mime: 'video/mp4' });
        const blocked = await provider.poll(jobId, fakeEnv(conn, [{ done: true, response: { raiMediaFilteredReasons: ['Celebrity likeness'] } }]));
        expect(blocked.status).toBe(JOB_STATUS.FAILED);
        expect(blocked.error).toMatch(/Celebrity/);
    });

    test('needs the project id', () => {
        const provider = getVideoProvider('veo');
        expect(provider.isConfigured({ keys: {} })).toBe(false);
    });
});

describe('Google tokens', () => {
    afterEach(() => clearTokenCache());

    test('a plain token is passed through', async () => {
        expect(await googleAccessToken('ya29.abc')).toBe('ya29.abc');
    });

    test('a service account is exchanged once and cached', async () => {
        const { privateKey } = await webcrypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
        const der = Buffer.from(await webcrypto.subtle.exportKey('pkcs8', privateKey)).toString('base64');
        const pem = `-----BEGIN PRIVATE KEY-----\n${der.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`;
        const account = JSON.stringify({ client_email: 'svc@p.iam.gserviceaccount.com', private_key: pem });
        const request = jest.fn(async () => ({ json: { access_token: 'tok-1', expires_in: 3600 } }));
        const opts = { subtle: webcrypto.subtle, request, now: () => 5000 };
        expect(await googleAccessToken(account, opts)).toBe('tok-1');
        expect(await googleAccessToken(account, opts)).toBe('tok-1');
        expect(request).toHaveBeenCalledTimes(1);
        expect(request.mock.calls[0][0].body).toMatch(/jwt-bearer/);
    });

    test('broken JSON is explained', async () => {
        await expect(googleAccessToken('{nope')).rejects.toThrow(/not valid JSON/);
    });
});

describe('Gemini Omni', () => {
    const model = GEMINI_MODELS[0];

    test('body uses inline references and reference_to_video', () => {
        const { request } = normalizeRequest(model, { prompt: 'x', duration: 6, ratio: '16:9', resolution: '720p', references: [png] });
        const body = buildGeminiBody(request, model);
        expect(body.input[1]).toEqual({ type: 'image', data: 'QUJD', mime_type: 'image/png' });
        expect(body.generation_config.video_config.task).toBe('reference_to_video');
        expect(body.response_format[0]).toMatchObject({ aspect_ratio: '16:9', duration: '6s', resolution: '720p' });
    });

    test('same-host download link carries the key header', async () => {
        const provider = getVideoProvider('gemini');
        const conn = { apiKey: 'AIza' };
        const env = fakeEnv(conn, [{ id: 'int-1' }]);
        const { jobId } = await provider.generate('x', [], { env, duration: 5, ratio: '16:9', resolution: '720p' });
        const done = await provider.poll(jobId, fakeEnv(conn, [{
            status: 'completed',
            steps: [{ content: [{ type: 'video', uri: 'https://generativelanguage.googleapis.com/v1beta/files/abc:download?alt=media', mime_type: 'video/mp4' }] }]
        }]));
        expect(done.status).toBe(JOB_STATUS.SUCCEEDED);
        expect(done.downloadHeaders).toEqual({ 'x-goog-api-key': 'AIza' });
    });
});

describe('templates', () => {
    test('renders plain, json and url variables', () => {
        const vars = { a: 'x y', b: 'say "hi"', n: 5, nothing: null };
        expect(renderTemplate('{{a}}|{{a|url}}|{{b|json}}|{{n|json}}|{{nothing|json}}|{{missing}}', vars)).toBe('x y|x%20y|"say \\"hi\\""|5|null|');
    });

    test('pixel sizes follow ratio and resolution', () => {
        expect(pixelSize('16:9', '720p')).toEqual({ width: 1280, height: 720 });
        expect(pixelSize('9:16', '720p')).toEqual({ width: 720, height: 1280 });
    });

    test('header text becomes an object', () => {
        expect(parseHeaders('Authorization: Bearer abc\nX-Test: 1\nbroken')).toEqual({ Authorization: 'Bearer abc', 'X-Test': '1' });
    });
});

describe('Custom API', () => {
    const asyncDef = () => ({
        ...blankCustomDef(CUSTOM_TEMPLATES[0]),
        id: 'custom_test',
        name: 'Test API',
        baseUrl: 'https://api.test/v1',
        models: 'fast, slow',
        capabilities: { durations: '4, 8', ratios: '16:9', resolutions: '', audio: false, startFrame: true, maxImages: 1, negativePrompt: false, seed: false }
    });

    test('async: renders the request, follows the job, reads the video', async () => {
        const provider = buildCustomProvider(asyncDef());
        expect(provider.models.map((m) => m.id)).toEqual(['fast', 'slow']);
        const env = fakeEnv({ apiKey: 'sekret' }, [{ id: 'abc' }]);
        const { jobId } = await provider.generate('a "quoted" prompt', [], { env, model: 'slow', duration: 8, ratio: '16:9', startFrame: png });
        const call = env.calls[0];
        expect(call.url).toBe('https://api.test/v1/videos');
        expect(call.headers.Authorization).toBe('Bearer sekret');
        const sent = JSON.parse(call.body);
        expect(sent).toMatchObject({ model: 'slow', prompt: 'a "quoted" prompt', duration: 8, aspect_ratio: '16:9' });
        expect(sent.image).toBe('data:image/png;base64,QUJD');

        const pollEnv = fakeEnv({ apiKey: 'sekret' }, [{ status: 'processing' }]);
        expect((await provider.poll(jobId, pollEnv)).status).toBe(JOB_STATUS.RUNNING);
        expect(pollEnv.calls[0].url).toBe('https://api.test/v1/videos/abc');
        const done = await provider.poll(jobId, fakeEnv({ apiKey: 'sekret' }, [{ status: 'completed', video_url: 'https://cdn/x.mp4' }]));
        expect(done).toMatchObject({ status: JOB_STATUS.SUCCEEDED, url: 'https://cdn/x.mp4' });
        const failed = await provider.poll(jobId, fakeEnv({ apiKey: 'sekret' }, [{ status: 'failed', error: { message: 'nope' } }]));
        expect(failed).toMatchObject({ status: JOB_STATUS.FAILED, error: 'nope' });
    });

    test('async: the id missing at the set path says so', async () => {
        const provider = buildCustomProvider({ ...asyncDef(), idPath: 'wrong.path' });
        await expect(provider.generate('x', [], { env: fakeEnv({ apiKey: 'k' }, [{ id: 'abc' }]), duration: 4, ratio: '16:9' })).rejects.toThrow(/job id/);
    });

    test('sync: one call, result is kept for the poll', async () => {
        const def = { ...blankCustomDef(CUSTOM_TEMPLATES[1]), id: 'custom_sync', name: 'Sync', models: 'm', capabilities: { durations: '5', ratios: '16:9' } };
        const provider = buildCustomProvider(def);
        expect(provider.resumable).toBe(false);
        const env = fakeEnv({ apiKey: 'k' }, [{ data: [{ url: 'https://cdn/s.mp4' }] }]);
        const { jobId } = await provider.generate('x', [], { env, duration: 5, ratio: '16:9' });
        expect(await provider.poll(jobId, env)).toMatchObject({ status: JOB_STATUS.SUCCEEDED, url: 'https://cdn/s.mp4' });
    });

    test('needs a key when the template uses one', () => {
        const provider = buildCustomProvider(asyncDef());
        expect(provider.isConfigured({})).toBe(false);
    });
});
