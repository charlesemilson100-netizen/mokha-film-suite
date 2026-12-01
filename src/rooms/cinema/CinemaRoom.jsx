import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Icon } from '../../components/ui/Icon';
import { BRAND } from '../../data/brand';
import { VideoBridge } from '../../engine/llm';
import { getVideoProvider, isFinished, JOB_STATUS, listVideoProviders, waitForJob } from '../../core/videoProviders';
import { projectStore } from '../../core/projectStore';
import { clipSource, getRenders, subscribeRenders, updateRenders } from './renderHistory';

const STATUS_STYLE = {
    [JOB_STATUS.QUEUED]: 'text-neutral-400 bg-white/5',
    [JOB_STATUS.RUNNING]: 'text-amber-400 bg-amber-500/10',
    [JOB_STATUS.SUCCEEDED]: 'text-emerald-400 bg-emerald-500/10',
    [JOB_STATUS.FAILED]: 'text-red-400 bg-red-500/10'
};

function shotsOf(project, compile) {
    if (!project) return [];
    const out = [];
    (project.scenes || []).forEach(scene => {
        (scene.shots || []).forEach((shot, index) => {
            let prompt = '';
            try { prompt = shot.customPromptOverride || (compile ? compile(shot) : shot.subject) || ''; } catch (_) { prompt = shot.subject || ''; }
            out.push({ key: `${scene.id}-${shot.uid || index}`, scene: scene.name || 'Scene', number: index + 1, subject: shot.subject || '', prompt: String(prompt || '').trim() });
        });
    });
    return out;
}

const elapsed = (job) => {
    const end = job.finishedAt || Date.now();
    const s = Math.max(0, Math.round((end - job.createdAt) / 1000));
    return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};

export default function CinemaRoom({ params = {}, onClose, context = {} }) {
    const providers = useMemo(() => listVideoProviders(), []);
    const settings = useMemo(() => VideoBridge.loadSettings(), []);
    const [providerId, setProviderId] = useState(() => (settings.provider && getVideoProvider(settings.provider) ? settings.provider : (providers[0] && providers[0].id)));
    const provider = getVideoProvider(providerId);
    const [prompt, setPrompt] = useState(params.prompt || '');
    const [duration, setDuration] = useState(() => (provider ? provider.capabilities.durations[0] : 5));
    const [ratio, setRatio] = useState(settings.ratio || '16:9');
    const jobs = useSyncExternalStore(subscribeRenders, getRenders, getRenders);
    const [, setTick] = useState(0);

    const project = (context.projects || []).find(p => p.id === (params.projectId || context.activeProjectId));
    const shots = useMemo(() => shotsOf(project, context.compileShotPrompt), [project, context.compileShotPrompt]);
    const configured = provider ? provider.isConfigured(settings) : false;
    const running = jobs.some(j => !isFinished(j.status));

    useEffect(() => {
        if (!provider) return;
        if (!provider.capabilities.durations.includes(duration)) setDuration(provider.capabilities.durations[0]);
        if (!provider.capabilities.ratios.includes(ratio)) setRatio(provider.capabilities.ratios[0]);
    }, [providerId]);

    useEffect(() => {
        if (!running) return undefined;
        const timer = setInterval(() => setTick(t => t + 1), 1000);
        return () => clearInterval(timer);
    }, [running]);

    const toast = (msg, type) => context.addToast && context.addToast(msg, type);
    const updateJob = (id, patch) => updateRenders(list => list.map(j => (j.id === id ? { ...j, ...patch } : j)));
    const removeJob = (id) => updateRenders(list => list.filter(j => j.id !== id));

    const generate = async () => {
        const text = prompt.trim();
        if (!text || !provider) return;
        if (!configured) {
            toast(`Add a ${provider.label} API key in Settings → Video Preview first`, 'warning');
            return;
        }
        const id = `job-${Date.now()}`;
        updateRenders(list => [{ id, providerId: provider.id, providerLabel: provider.label, prompt: text, duration, ratio, status: JOB_STATUS.QUEUED, createdAt: Date.now() }, ...list]);
        try {
            const { jobId, status } = await provider.generate(text, [], { duration, ratio, settings });
            updateJob(id, { jobId, status });
            const final = await waitForJob(provider, jobId, { onUpdate: (state) => updateJob(id, { status: state.status, progress: state.progress }) });
            let assetId = null;
            if (final.status === JOB_STATUS.SUCCEEDED && final.url && window.electronAPI?.cinema?.isAvailable) {
                try {
                    ({ assetId } = await window.electronAPI.cinema.saveClip(final.url));
                } catch (saveError) {
                    toast(`Clip ready, but it could not be saved to the app: ${saveError.message || saveError}`, 'warning');
                }
            }
            updateJob(id, { status: final.status, url: final.url || null, assetId, error: final.error || null, finishedAt: Date.now() });
            if (final.status === JOB_STATUS.SUCCEEDED) toast(`${provider.label} video ready ✓`, 'success');
            else toast(final.error || `${provider.label} generation failed`, 'error');
        } catch (error) {
            updateJob(id, { status: JOB_STATUS.FAILED, error: error.message || String(error), finishedAt: Date.now() });
        }
    };

    return (
        <div className="flex-1 flex flex-col min-h-0 bg-[#0b0d12] text-neutral-200" data-cinema-room="true">
            <header className="h-14 shrink-0 flex items-center gap-3 px-4 border-b border-white/10 bg-[#0f1218]">
                <button onClick={onClose} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold text-neutral-300 hover:bg-white/10"><Icon name="ArrowLeft" size={14} />Back</button>
                <div className="flex items-center gap-2">
                    <Icon name="Clapperboard" size={18} className="text-rose-500" />
                    <h1 className="text-sm font-black tracking-wide">Cinema Room</h1>
                    <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30">Preview</span>
                </div>
                <div className="flex-1" />
                <div className="text-[11px] text-neutral-500">{project ? project.name : 'No project selected'} · {BRAND.byline}</div>
            </header>

            <div className="flex-1 flex min-h-0">
                <aside className="w-[300px] shrink-0 border-r border-white/10 bg-[#0f1218] flex flex-col min-h-0">
                    <div className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-neutral-500 border-b border-white/5">Shots · click to use the prompt</div>
                    <div className="flex-1 overflow-y-auto custom-scrollbar">
                        {shots.length === 0 && <div className="p-4 text-xs text-neutral-500">This project has no shots yet. Write a prompt on the right, or add shots in the editor.</div>}
                        {shots.map(shot => (
                            <button key={shot.key} onClick={() => setPrompt(shot.prompt || shot.subject)} className="w-full text-left px-4 py-2.5 border-b border-white/5 hover:bg-white/5">
                                <div className="text-[10px] font-bold text-neutral-500">{shot.scene} · Shot {shot.number}</div>
                                <div className="text-xs text-neutral-300 line-clamp-2">{shot.subject || shot.prompt || 'Empty shot'}</div>
                            </button>
                        ))}
                    </div>
                </aside>

                <main className="flex-1 min-w-0 overflow-y-auto custom-scrollbar p-6 flex flex-col gap-6">
                    <section className="rounded-2xl border border-white/10 bg-[#121620] p-5 flex flex-col gap-4">
                        <textarea
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            placeholder="Describe the shot: subject, action, camera, lens, light, mood…"
                            className="w-full h-28 resize-none rounded-xl bg-black/30 border border-white/10 p-3 text-sm outline-none focus:border-rose-500/60"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                            {providers.map(p => {
                                const ok = p.isConfigured(settings);
                                return (
                                    <button key={p.id} onClick={() => setProviderId(p.id)} title={p.description} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${p.id === providerId ? 'bg-rose-500/15 text-rose-300 border-rose-500/50' : 'border-white/10 text-neutral-400 hover:text-neutral-200'}`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${ok ? 'bg-emerald-400' : 'bg-neutral-600'}`} />{p.label}
                                    </button>
                                );
                            })}
                            <div className="flex-1" />
                            {provider && (
                                <>
                                    <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="bg-black/30 border border-white/10 rounded-lg px-2 py-1.5 text-xs">
                                        {provider.capabilities.durations.map(d => <option key={d} value={d}>{d}s</option>)}
                                    </select>
                                    <select value={ratio} onChange={(e) => setRatio(e.target.value)} className="bg-black/30 border border-white/10 rounded-lg px-2 py-1.5 text-xs">
                                        {provider.capabilities.ratios.map(r => <option key={r} value={r}>{r}</option>)}
                                    </select>
                                </>
                            )}
                            <button onClick={generate} disabled={!prompt.trim() || !provider} className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-black bg-rose-500 text-white hover:bg-rose-400 disabled:opacity-40">
                                <Icon name="Sparkles" size={14} />Generate
                            </button>
                        </div>
                        {provider && !configured && (
                            <div className="flex items-center gap-2 text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                                <Icon name="AlertTriangle" size={13} />
                                No {provider.label} API key yet. Add one in Settings → Video Preview; more video providers will plug in here.
                            </div>
                        )}
                    </section>

                    <section className="flex flex-col gap-3">
                        <div className="text-[10px] font-black uppercase tracking-widest text-neutral-500">Renders</div>
                        {jobs.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-white/10 p-10 flex flex-col items-center gap-2 text-center">
                                <Icon name="Film" size={28} className="text-neutral-600" />
                                <div className="text-sm text-neutral-400">Your generated clips appear here.</div>
                                <div className="text-xs text-neutral-600 max-w-md">Pick a shot or write a prompt, choose a provider and press Generate. Jobs keep running while you stay in the room.</div>
                            </div>
                        ) : (
                            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
                                {jobs.map(job => (
                                    <div key={job.id} className="rounded-xl border border-white/10 bg-[#121620] overflow-hidden flex flex-col">
                                        <div className="aspect-video bg-black flex items-center justify-center">
                                            {clipSource(job, projectStore.assetUrlSync)
                                                ? <video src={clipSource(job, projectStore.assetUrlSync)} controls className="w-full h-full object-contain" />
                                                : job.status === JOB_STATUS.FAILED
                                                    ? <Icon name="AlertTriangle" size={22} className="text-red-400" />
                                                    : <Icon name="Timer" size={22} className="text-amber-400 animate-spin" />}
                                        </div>
                                        <div className="p-3 flex flex-col gap-1.5">
                                            <div className="flex items-center gap-2">
                                                <span className={`text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${STATUS_STYLE[job.status] || ''}`}>{job.status}</span>
                                                <span className="text-[10px] text-neutral-500">{job.providerLabel} · {job.duration}s · {job.ratio} · {elapsed(job)}</span>
                                            </div>
                                            <div className="text-xs text-neutral-300 line-clamp-2">{job.prompt}</div>
                                            {job.error && <div className="text-[11px] text-red-400">{job.error}</div>}
                                            {isFinished(job.status) && (
                                                <button onClick={() => removeJob(job.id)} className="self-end text-[10px] font-bold text-neutral-500 hover:text-red-400">Remove</button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </main>
            </div>
        </div>
    );
}
