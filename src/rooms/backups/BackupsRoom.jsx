import React, { useCallback, useEffect, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { projectStore } from '../../core/projectStore';
import { BRAND } from '../../data/brand';

const KIND_LABEL = { auto: 'Automatic', manual: 'Saved by you', 'pre-restore': 'Safety copy' };
const KIND_STYLE = {
    auto: 'text-sky-400 bg-sky-500/10 border-sky-500/30',
    manual: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    'pre-restore': 'text-amber-400 bg-amber-500/10 border-amber-500/30'
};

const formatBytes = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const formatWhen = (ms) => new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function BackupsRoom({ onClose, context = {} }) {
    const api = typeof window !== 'undefined' ? window.electronAPI?.backups : null;
    const [items, setItems] = useState(null);
    const [busy, setBusy] = useState(false);
    const [label, setLabel] = useState('');
    const toast = useCallback((msg, type = 'info') => { if (context.addToast) context.addToast(msg, type); }, [context]);

    const refresh = useCallback(async () => {
        if (!api) return;
        try { setItems(await api.list()); } catch (error) { toast(`Could not read backups: ${error.message}`, 'error'); setItems([]); }
    }, [api, toast]);

    useEffect(() => { refresh(); }, [refresh]);

    const createBackup = async () => {
        setBusy(true);
        try {
            await projectStore.flush();
            await api.create(label.trim() || 'Manual backup');
            setLabel('');
            toast('Backup saved ✓', 'success');
            await refresh();
        } catch (error) {
            toast(`Backup failed: ${error.message}`, 'error');
        } finally { setBusy(false); }
    };

    const restore = async (item) => {
        const message = `Restore the backup from ${formatWhen(item.createdAt)}? Your current work is saved as a safety copy first, then the app reloads.`;
        const ok = context.confirm ? await context.confirm(message, { confirmLabel: 'Restore', confirmClass: 'bg-amber-500 hover:bg-amber-400 text-black' }) : window.confirm(message);
        if (!ok) return;
        setBusy(true);
        try {
            await projectStore.flush();
            await api.restore(item.id);
        } catch (error) {
            toast(`Restore failed: ${error.message}`, 'error');
            setBusy(false);
        }
    };

    const remove = async (item) => {
        const ok = context.confirm ? await context.confirm('Delete this backup?', { confirmLabel: 'Delete' }) : window.confirm('Delete this backup?');
        if (!ok) return;
        await api.remove(item.id);
        refresh();
    };

    return (
        <div className="flex-1 flex flex-col min-h-0 bg-[#0b0d12] text-neutral-200" data-backups-room="true">
            <header className="h-14 shrink-0 flex items-center gap-3 px-4 border-b border-white/10 bg-[#0f1218]">
                <button onClick={onClose} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold text-neutral-300 hover:bg-white/10"><Icon name="ArrowLeft" size={14} />Back</button>
                <div className="flex items-center gap-2">
                    <Icon name="Database" size={18} className="text-sky-400" />
                    <h1 className="text-sm font-black tracking-wide">Backups</h1>
                </div>
                <div className="flex-1" />
                {api && <button onClick={() => api.reveal()} className="px-2.5 py-1.5 rounded-md text-xs font-semibold text-neutral-300 hover:bg-white/10">Open backup folder</button>}
                <div className="text-[11px] text-neutral-500">{BRAND.byline}</div>
            </header>

            <main className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6">
                <div className="max-w-3xl mx-auto flex flex-col gap-5 mokha-stagger">
                    {!api && (
                        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-200">
                            Backups need the desktop app. Open MOKHA FILM Suite from the installed program to use them.
                        </div>
                    )}

                    <section className="rounded-2xl border border-white/10 bg-[#121620] p-5">
                        <h2 className="text-sm font-bold mb-1">Your work is protected</h2>
                        <p className="text-xs text-neutral-400 leading-relaxed">
                            MOKHA keeps a copy of every project, story and document automatically (when the app starts, every 15 minutes while you work, and when you close it).
                            The newest 10 automatic copies are kept. Backups you save yourself are never deleted automatically.
                        </p>
                        <div className="flex gap-2 mt-4">
                            <input value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && api && !busy) createBackup(); }} placeholder="Name this backup (optional), e.g. Before the big rewrite" disabled={!api} className="flex-1 bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs outline-none focus:border-sky-500/60" />
                            <button onClick={createBackup} disabled={!api || busy} className="px-4 py-2 rounded-lg text-xs font-black bg-sky-500 text-black hover:bg-sky-400 disabled:opacity-40 flex items-center gap-1.5"><Icon name="Save" size={14} />Back up now</button>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-white/10 bg-[#121620] overflow-hidden">
                        <div className="px-5 py-3 text-[10px] font-black uppercase tracking-widest text-neutral-500 border-b border-white/5">Saved copies {items ? `· ${items.length}` : ''}</div>
                        {items === null && api && <div className="p-5 text-xs text-neutral-500">Loading…</div>}
                        {items && items.length === 0 && <div className="p-5 text-xs text-neutral-500">No backups yet. The first automatic one appears shortly after you create something.</div>}
                        {(items || []).map(item => (
                            <div key={item.id} data-backup-item={item.id} className="flex items-center gap-3 px-5 py-3 border-b border-white/5 last:border-b-0 hover:bg-white/[0.03]">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold truncate">{item.label || KIND_LABEL[item.kind]}</span>
                                        <span className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${KIND_STYLE[item.kind] || ''}`}>{KIND_LABEL[item.kind] || item.kind}</span>
                                    </div>
                                    <div className="text-[11px] text-neutral-500 mt-0.5">
                                        {formatWhen(item.createdAt)} · {item.counts.projects + item.counts.storyProjects} projects · {item.counts.documents} documents · {item.counts.assets} images · {formatBytes(item.bytes)}
                                    </div>
                                </div>
                                <button onClick={() => restore(item)} disabled={busy} className="px-3 py-1.5 rounded-md text-xs font-bold border border-white/10 hover:bg-white/10 disabled:opacity-40 flex items-center gap-1.5"><Icon name="Undo" size={12} />Restore</button>
                                <button onClick={() => remove(item)} disabled={busy} title="Delete this backup" className="p-1.5 rounded-md text-neutral-500 hover:text-red-400 hover:bg-white/5"><Icon name="Trash2" size={14} /></button>
                            </div>
                        ))}
                    </section>
                </div>
            </main>
        </div>
    );
}
