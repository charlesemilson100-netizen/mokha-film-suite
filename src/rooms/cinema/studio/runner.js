import { JOB_STATUS, getVideoProvider, isFinished } from '../../../core/videoProviders';
import { projectStore } from '../../../core/projectStore';
import { bytesToBase64 } from '../../../core/cinema/media';
import { getRenders, updateRenders } from '../renderHistory';

export const POLL_INTERVAL_MS = 4000;
export const RENDER_TIMEOUT_MS = 40 * 60 * 1000;

const active = new Map();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const newJobId = () => `job-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const patchJob = (id, patch) => updateRenders((list) => list.map((j) => (j.id === id ? { ...j, ...patch } : j)));
const errorText = (error) => (error && error.message) || String(error);

async function assetMedia(ref, { withBytes = true } = {}) {
    if (!ref.assetId) return ref;
    const out = { ...ref };
    if (withBytes) out.base64 = bytesToBase64(await projectStore.readAsset(ref.assetId));
    return out;
}

// References and frames carry asset ids in the studio; providers need the bytes.
// Video bytes are never inlined: they are too large, and providers want a public link.
export async function resolveMedia(compiled) {
    const references = [];
    for (const ref of compiled.references) {
        if (ref.kind === 'video') {
            if (ref.url) references.push(ref);
            continue;
        }
        references.push(await assetMedia(ref));
    }
    const frame = async (value) => (value ? { kind: 'image', ...(await assetMedia(value)) } : null);
    return {
        references,
        startFrame: await frame(compiled.request.startFrame),
        endFrame: await frame(compiled.request.endFrame)
    };
}

async function saveResult(final) {
    const cinema = typeof window !== 'undefined' && window.electronAPI && window.electronAPI.cinema;
    if (!cinema || !cinema.isAvailable) return { assetId: null, error: null };
    try {
        if (final.dataBase64) {
            const { assetId } = await cinema.saveClip({ base64: final.dataBase64, mime: final.mime || 'video/mp4' });
            return { assetId, error: null };
        }
        if (final.url) {
            const { assetId } = await cinema.saveClip({ url: final.url, headers: final.downloadHeaders });
            return { assetId, error: null };
        }
    } catch (error) {
        return { assetId: null, error: errorText(error) };
    }
    return { assetId: null, error: null };
}

async function follow(id, provider, jobId, { onDone } = {}) {
    if (active.has(id)) return;
    const control = { cancelled: false };
    active.set(id, control);
    const startedAt = (getRenders().find((j) => j.id === id) || {}).createdAt || Date.now();
    try {
        for (;;) {
            if (control.cancelled) return;
            const state = await provider.poll(jobId);
            if (control.cancelled) return;
            patchJob(id, { status: state.status, progress: state.progress ?? null, warning: state.warning || null });
            if (isFinished(state.status)) {
                if (state.status === JOB_STATUS.SUCCEEDED) {
                    const saved = await saveResult(state);
                    patchJob(id, {
                        status: JOB_STATUS.SUCCEEDED,
                        url: state.url || null,
                        assetId: saved.assetId,
                        saveError: saved.error,
                        finishedAt: Date.now(),
                        error: null
                    });
                } else {
                    patchJob(id, { status: JOB_STATUS.FAILED, error: state.error || 'The provider reported a failure.', finishedAt: Date.now() });
                }
                if (onDone) onDone(id);
                return;
            }
            if (Date.now() - startedAt > RENDER_TIMEOUT_MS) {
                patchJob(id, { status: JOB_STATUS.FAILED, error: 'Timed out waiting for the video.', finishedAt: Date.now() });
                return;
            }
            await sleep(POLL_INTERVAL_MS);
        }
    } catch (error) {
        patchJob(id, { status: JOB_STATUS.FAILED, error: errorText(error), finishedAt: Date.now() });
    } finally {
        active.delete(id);
    }
}

// Starts one render. Returns the history id straight away; the work continues in the background.
export function startRender({ provider, model, compiled, settings, label, seedOffset = 0, onDone }) {
    const id = newJobId();
    const seed = settings.seed === '' || settings.seed === null || settings.seed === undefined ? null : Number(settings.seed) + seedOffset;
    const request = compiled.request;
    updateRenders((list) => [{
        id,
        providerId: provider.id,
        providerLabel: provider.label,
        modelId: model ? model.id : '',
        modelLabel: model ? model.label : '',
        prompt: settings.prompt,
        finalPrompt: compiled.prompt,
        label: label || '',
        duration: request.duration,
        ratio: request.ratio,
        resolution: request.resolution,
        audio: request.audio,
        referenceNames: compiled.references.map((r) => r.line || r.name),
        startFrame: settings.startFrame || null,
        endFrame: settings.endFrame || null,
        resumable: !!provider.resumable,
        status: JOB_STATUS.QUEUED,
        notes: compiled.notes,
        createdAt: Date.now(),
        settingsSnapshot: {
            prompt: settings.prompt,
            camera: settings.camera,
            ratio: settings.ratio,
            resolution: settings.resolution,
            duration: settings.duration,
            audio: settings.audio,
            negativePrompt: settings.negativePrompt,
            providerId: provider.id,
            modelId: model ? model.id : '',
            ambience: settings.ambience,
            music: settings.music,
            soundEffects: settings.soundEffects,
            dialogues: settings.dialogues
        }
    }, ...list]);

    (async () => {
        try {
            const media = await resolveMedia(compiled);
            const { jobId, notes } = await provider.generate(compiled.prompt, media.references, {
                model: model ? model.id : undefined,
                duration: request.duration,
                ratio: request.ratio,
                resolution: request.resolution,
                audio: request.audio,
                quality: request.quality,
                negativePrompt: request.negativePrompt,
                seed,
                startFrame: media.startFrame,
                endFrame: media.endFrame
            });
            patchJob(id, { jobId, status: JOB_STATUS.RUNNING, notes: [...new Set([...(compiled.notes || []), ...(notes || [])])] });
            await follow(id, provider, jobId, { onDone });
        } catch (error) {
            patchJob(id, { status: JOB_STATUS.FAILED, error: errorText(error), finishedAt: Date.now() });
        }
    })();
    return id;
}

// Renders that were still running when the app closed carry their job id; keep following them.
export function resumePendingRenders() {
    getRenders().forEach((job) => {
        if (isFinished(job.status) || !job.resumable || !job.jobId || active.has(job.id)) return;
        const provider = getVideoProvider(job.providerId);
        if (!provider) {
            patchJob(job.id, { status: JOB_STATUS.FAILED, error: `${job.providerLabel || job.providerId} is no longer set up.`, finishedAt: Date.now() });
            return;
        }
        follow(job.id, provider, job.jobId);
    });
}

export function cancelRender(id) {
    const control = active.get(id);
    if (control) control.cancelled = true;
    active.delete(id);
    patchJob(id, { status: JOB_STATUS.FAILED, error: 'Stopped here. The provider may still finish and charge for it.', finishedAt: Date.now() });
}

export const isFollowing = (id) => active.has(id);

export function forgetRender(id) {
    const control = active.get(id);
    if (control) control.cancelled = true;
    active.delete(id);
    updateRenders((list) => list.filter((j) => j.id !== id));
}
