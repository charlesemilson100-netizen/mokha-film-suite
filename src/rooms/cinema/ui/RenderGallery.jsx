import React, { useEffect, useState } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { JOB_STATUS, isFinished } from '../../../core/videoProviders';
import { projectStore } from '../../../core/projectStore';
import { saveFile } from '../../../core/fileService';
import { clipSource } from '../renderHistory';
import { cancelRender, forgetRender, isFollowing } from '../studio/runner';
import { captureFrame } from '../studio/frames';
import { Button } from './widgets';

const STATUS_STYLE = {
    [JOB_STATUS.QUEUED]: 'text-neutral-400 bg-white/5',
    [JOB_STATUS.RUNNING]: 'text-amber-400 bg-amber-500/10',
    [JOB_STATUS.SUCCEEDED]: 'text-emerald-400 bg-emerald-500/10',
    [JOB_STATUS.FAILED]: 'text-red-400 bg-red-500/10'
};

const STATUS_LABEL = { queued: 'Starting', running: 'Rendering', succeeded: 'Ready', failed: 'Failed' };

const elapsed = (job) => {
    const end = job.finishedAt || Date.now();
    const s = Math.max(0, Math.round((end - job.createdAt) / 1000));
    return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};

const fileName = (job) => {
    const slug = (job.label || job.prompt || 'clip').replace(/@/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'clip';
    return `${slug}-${job.id.slice(-4)}.mp4`;
};

function Card({ job, onReuse, onFrame, toast }) {
    const [busy, setBusy] = useState('');
    const src = clipSource(job, projectStore.assetUrlSync);
    const running = !isFinished(job.status);
    const [, tick] = useState(0);
    useEffect(() => {
        if (!running) return undefined;
        const timer = setInterval(() => tick((t) => t + 1), 1000);
        return () => clearInterval(timer);
    }, [running]);

    const download = async () => {
        setBusy('download');
        try {
            let data;
            if (job.assetId) data = await projectStore.readAsset(job.assetId);
            else data = new Uint8Array(await (await fetch(job.url)).arrayBuffer());
            const result = await saveFile({ data, fileName: fileName(job), mime: 'video/mp4' });
            if (result.success) toast('Clip saved', 'success');
        } catch (e) {
            toast(`Could not save the clip: ${(e && e.message) || e}`, 'error');
        }
        setBusy('');
    };

    const frame = async (position) => {
        setBusy(position);
        try {
            const picture = await captureFrame(job, position);
            onFrame(picture, position);
        } catch (e) {
            toast((e && e.message) || 'Could not take the frame.', 'error');
        }
        setBusy('');
    };

    return (
        <div className="rounded-xl border border-white/10 bg-[#121620] overflow-hidden flex flex-col" data-testid="render-card" data-status={job.status}>
            <div className="aspect-video bg-black flex items-center justify-center relative">
                {src
                    ? <video data-testid="render-video" src={src} controls className="w-full h-full object-contain" />
                    : job.status === JOB_STATUS.FAILED
                        ? <Icon name="AlertTriangle" size={22} className="text-red-400" />
                        : <div className="flex flex-col items-center gap-2 text-amber-300"><Icon name="Timer" size={22} className="animate-spin" /><span className="text-[11px] font-bold">{job.progress && typeof job.progress === 'string' ? job.progress : 'Rendering'}</span></div>}
            </div>
            <div className="p-3 flex flex-col gap-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${STATUS_STYLE[job.status] || ''}`}>{STATUS_LABEL[job.status] || job.status}</span>
                    <span className="text-[10px] text-neutral-500">{job.providerLabel}{job.modelLabel && job.modelLabel !== job.providerLabel ? ` · ${job.modelLabel}` : ''} · {job.duration > 0 ? `${job.duration}s` : 'auto'} · {job.ratio}{job.resolution ? ` · ${job.resolution}` : ''} · {elapsed(job)}</span>
                </div>
                {job.label && <div className="text-[10px] font-bold text-rose-300">{job.label}</div>}
                <div className="text-xs text-neutral-300 line-clamp-2" title={job.prompt}>{job.prompt}</div>
                {job.referenceNames && job.referenceNames.length > 0 && (
                    <div className="text-[10px] text-neutral-500 line-clamp-2">{job.referenceNames.join(' · ')}</div>
                )}
                {job.warning && running && <div className="text-[10px] text-amber-300/80">Connection hiccup, still trying. {job.warning}</div>}
                {job.notes && job.notes.length > 0 && (
                    <details className="text-[10px] text-sky-300/90"><summary className="cursor-pointer">{job.notes.length} adjustment{job.notes.length === 1 ? '' : 's'} made for this model</summary><ul className="list-disc pl-4 mt-1 text-sky-200/80">{job.notes.map((n, i) => <li key={i}>{n}</li>)}</ul></details>
                )}
                {job.error && <div className="text-[11px] text-red-400" role="alert">{job.error}</div>}
                {job.saveError && <div className="text-[11px] text-amber-300">Not saved in the app: {job.saveError}. The provider link may expire.</div>}
                {job.status === JOB_STATUS.SUCCEEDED && !job.assetId && job.url && !job.saveError && <div className="text-[10px] text-neutral-500">Playing from the provider link.</div>}
                <div className="flex flex-wrap gap-1.5 pt-1">
                    {job.status === JOB_STATUS.SUCCEEDED && (job.assetId || job.url) && (
                        <>
                            <Button small onClick={download} disabled={!!busy} testId="render-download"><Icon name="Download" size={12} />Save</Button>
                            <Button small onClick={() => frame('last')} disabled={!!busy} testId="render-last-frame" title="Use the last picture of this clip as the start of the next one"><Icon name="ArrowRight" size={12} />Continue</Button>
                        </>
                    )}
                    {job.settingsSnapshot && <Button small onClick={() => onReuse(job)} testId="render-reuse"><Icon name="RotateCcw" size={12} />Reuse settings</Button>}
                    {running && isFollowing(job.id) && <Button small danger onClick={() => cancelRender(job.id)} testId="render-stop"><Icon name="X" size={12} />Stop</Button>}
                    {!running && <Button small danger onClick={() => forgetRender(job.id)} testId="render-remove"><Icon name="Trash2" size={12} />Remove</Button>}
                </div>
            </div>
        </div>
    );
}

export default function RenderGallery({ jobs, onReuse, onFrame, toast }) {
    if (jobs.length === 0) {
        return (
            <div className="rounded-2xl border border-dashed border-white/10 p-10 flex flex-col items-center gap-2 text-center mx-4 mb-4">
                <Icon name="Film" size={28} className="text-neutral-600" />
                <div className="text-sm text-neutral-400">Your clips appear here.</div>
                <div className="text-xs text-neutral-600 max-w-md">Tag your characters with @, pick a model on the right and press Generate. Renders keep going if you leave the room, and pick up again if you restart the app.</div>
            </div>
        );
    }
    return (
        <div className="grid gap-4 px-4 pb-6" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }} data-testid="render-grid">
            {jobs.map((job) => <Card key={job.id} job={job} onReuse={onReuse} onFrame={onFrame} toast={toast} />)}
        </div>
    );
}
