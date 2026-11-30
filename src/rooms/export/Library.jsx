import { BRAND } from '../../data/brand';
import React, { useMemo, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { PRESETS } from './model';
import { ADAPTERS } from './adapters';

function timeAgo(ts) {
    if (!ts) return '';
    const diff = Date.now() - ts;
    if (diff < 60e3) return 'just now';
    if (diff < 3600e3) return `${Math.floor(diff / 60e3)} min ago`;
    if (diff < 86400e3) return `${Math.floor(diff / 3600e3)} h ago`;
    return new Date(ts).toLocaleDateString();
}

export function Library({ store, documents, onOpen, onCreate, onDuplicate, onDelete, onClose }) {
    const [sourceKey, setSourceKey] = useState('');
    const [presetId, setPresetId] = useState('screenplay');

    const sources = useMemo(() => Object.values(ADAPTERS).flatMap(adapter => adapter.listProjects(store).map(p => ({ key: `${adapter.kind}:${p.id}`, kind: adapter.kind, projectId: p.id, label: `${adapter.label} — ${p.title}` }))), [store]);

    const sourceTitle = (source) => {
        if (!source) return 'Free document';
        const found = sources.find(s => s.kind === source.kind && String(s.projectId) === String(source.projectId));
        return found ? found.label : `${ADAPTERS[source.kind]?.label || source.kind} (missing)`;
    };

    const create = () => {
        const src = sources.find(s => s.key === sourceKey);
        onCreate({ source: src ? { kind: src.kind, projectId: src.projectId } : null, presetId });
    };

    return (
        <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#0b0d12]">
            <div className="max-w-5xl mx-auto px-8 py-10">
                <div className="flex items-end justify-between mb-8">
                    <div>
                        <div className="text-[10px] font-black uppercase tracking-[0.25em] text-emerald-400 mb-2">Export Studio · {BRAND.byline}</div>
                        <h1 className="text-3xl font-black text-white tracking-tight">Your documents</h1>
                        <p className="text-sm text-neutral-400 mt-1">Screenplays, storyboards and prompt sheets stay linked to your scripts and shots. Open one to keep editing.</p>
                    </div>
                    {onClose && <button onClick={onClose} className="px-4 py-2 rounded-lg border border-white/10 text-sm text-neutral-300 hover:bg-white/5">Back to app</button>}
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 mb-8">
                    <div className="text-xs font-black uppercase tracking-widest text-neutral-300 mb-3 flex items-center gap-2"><Icon name="FilePlus" size={14} className="text-primary" />New document</div>
                    <div className="flex flex-wrap gap-3 items-end">
                        <label className="flex-1 min-w-[240px]">
                            <div className="text-[10px] font-bold text-neutral-500 mb-1">Link to</div>
                            <select value={sourceKey} onChange={(e) => setSourceKey(e.target.value)} className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-neutral-100">
                                <option value="">Nothing — blank document</option>
                                {sources.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                            </select>
                        </label>
                        <label className="min-w-[200px]">
                            <div className="text-[10px] font-bold text-neutral-500 mb-1">Layout preset</div>
                            <select value={presetId} onChange={(e) => setPresetId(e.target.value)} className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-neutral-100">
                                {Object.values(PRESETS).map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                            </select>
                        </label>
                        <button onClick={create} data-export-create="true" className="px-5 py-2 rounded-lg bg-primary text-black text-sm font-black hover:brightness-110">Create</button>
                    </div>
                </div>

                {documents.length === 0 ? (
                    <div className="text-center py-16 text-neutral-500 text-sm">No saved documents yet.</div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {documents.map(d => (
                            <div key={d.id} className="group rounded-xl border border-white/10 bg-white/[0.03] hover:border-primary/50 transition-colors overflow-hidden">
                                <button onClick={() => onOpen(d.id)} className="w-full text-left p-4" data-export-doc={d.id}>
                                    <div className="flex items-center gap-2 mb-2">
                                        <Icon name="FileText" size={14} className="text-emerald-400" />
                                        <span className="text-[9px] font-black uppercase tracking-widest text-neutral-500">{PRESETS[d.presetId]?.label || d.presetId}</span>
                                    </div>
                                    <div className="text-base font-bold text-white truncate">{d.title}</div>
                                    <div className="text-[11px] text-neutral-500 truncate mt-0.5">{sourceTitle(d.source)}</div>
                                    <div className="text-[10px] text-neutral-600 mt-3">{d.blockCount} blocks · {d.imageCount} images · {timeAgo(d.updatedAt)}</div>
                                </button>
                                <div className="flex border-t border-white/5 opacity-60 group-hover:opacity-100">
                                    <button onClick={() => onDuplicate(d.id)} className="flex-1 py-2 text-[10px] font-bold text-neutral-400 hover:text-white hover:bg-white/5">Duplicate</button>
                                    <button onClick={() => onDelete(d.id)} className="flex-1 py-2 text-[10px] font-bold text-red-400/80 hover:text-red-300 hover:bg-red-500/10">Delete</button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
