import React, { useState } from 'react';
import { Icon } from '../../components/ui/Icon';

export const EXPORT_GUIDE_KEY = 'mokha_export_guide_dismissed';

const TIPS = [
    { icon: 'Edit', title: 'Right-click any line', body: 'Edit, send to AI, paste a reply, insert emoji, duplicate, or hide.' },
    { icon: 'Move', title: 'Drag to reorder', body: 'Drag lines on the page or in the Outline list to change order.' },
    { icon: 'Image', title: 'Images move & resize', body: 'Drop pictures onto a page, then drag them or pull the corners.' },
    { icon: 'Sparkles', title: 'Script colors', body: 'Page inspector → Script colors for character, location and action tints used everywhere.' },
];

export function StudioGuide({ onDismiss }) {
    const [open, setOpen] = useState(() => {
        try { return localStorage.getItem(EXPORT_GUIDE_KEY) !== '1'; } catch (_) { return true; }
    });
    if (!open) return null;

    const dismiss = () => {
        try { localStorage.setItem(EXPORT_GUIDE_KEY, '1'); } catch (_) { /* ignore */ }
        setOpen(false);
        if (onDismiss) onDismiss();
    };

    return (
        <div data-export-guide="true" className="absolute left-4 bottom-4 z-40 w-[320px] rounded-2xl border border-white/10 bg-[#12161e]/95 backdrop-blur shadow-2xl overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between">
                <div className="text-[10px] font-black uppercase tracking-[0.18em] text-primary">Quick guide</div>
                <button type="button" onClick={dismiss} className="text-neutral-500 hover:text-white p-1" title="Dismiss">
                    <Icon name="X" size={14} />
                </button>
            </div>
            <div className="p-3 space-y-2.5">
                {TIPS.map((tip) => (
                    <div key={tip.title} className="flex gap-2.5">
                        <span className="mt-0.5 w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
                            <Icon name={tip.icon} size={13} />
                        </span>
                        <div className="min-w-0">
                            <div className="text-[11px] font-bold text-neutral-100">{tip.title}</div>
                            <div className="text-[10px] text-neutral-400 leading-snug">{tip.body}</div>
                        </div>
                    </div>
                ))}
            </div>
            <button type="button" onClick={dismiss} className="w-full py-2 text-[10px] font-black uppercase tracking-widest text-neutral-400 hover:text-white hover:bg-white/5 border-t border-white/10">
                Got it
            </button>
        </div>
    );
}
