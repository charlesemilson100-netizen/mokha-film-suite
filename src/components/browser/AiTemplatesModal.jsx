import React, { useState } from 'react';
import { Icon } from '../ui/Icon';
import { DEFAULT_AI_TEMPLATES } from '../../core/aiBridge';

export function AiTemplatesModal({ templates, onSave, onClose }) {
    const [draft, setDraft] = useState(() => templates.map(t => ({ ...t })));

    const update = (index, patch) => setDraft(prev => prev.map((t, i) => (i === index ? { ...t, ...patch } : t)));
    const remove = (index) => setDraft(prev => prev.filter((_, i) => i !== index));
    const add = () => setDraft(prev => [...prev, { id: `tpl_${Date.now()}`, label: 'New template', template: '{{text}}' }]);

    return (
        <div className="fixed inset-0 z-[99997] flex items-center justify-center p-4" onClick={onClose}>
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <div className="relative w-full max-w-2xl max-h-[85vh] flex flex-col bg-panel-light dark:bg-panel-dark border border-border-light dark:border-border-dark rounded-2xl shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between px-5 py-4 border-b border-border-light dark:border-border-dark">
                    <div>
                        <div className="text-sm font-black uppercase tracking-widest flex items-center gap-2"><Icon name="Sparkles" size={14} className="text-primary" />AI Send Templates</div>
                        <div className="text-[11px] text-textMuted-light dark:text-textMuted-dark mt-1">Used by right-click → Send with Template. <code className="text-primary">{'{{text}}'}</code> is replaced by the selected text.</div>
                    </div>
                    <button onClick={onClose} className="text-textMuted-light dark:text-textMuted-dark hover:text-textMain-light dark:hover:text-textMain-dark"><Icon name="X" size={16} /></button>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
                    {draft.map((tpl, index) => (
                        <div key={tpl.id} className="rounded-xl border border-border-light dark:border-border-dark p-3 space-y-2 bg-input-light/40 dark:bg-input-dark/40">
                            <div className="flex items-center gap-2">
                                <input value={tpl.label} onChange={e => update(index, { label: e.target.value })} className="flex-1 bg-input-light dark:bg-input-dark border border-border-light dark:border-border-dark rounded-lg px-3 py-1.5 text-sm font-semibold outline-none focus:border-primary" />
                                <button onClick={() => remove(index)} className="p-2 rounded-lg text-red-500 hover:bg-red-500/10" title="Delete template"><Icon name="Trash2" size={14} /></button>
                            </div>
                            <textarea value={tpl.template} onChange={e => update(index, { template: e.target.value })} rows={3} className="w-full bg-input-light dark:bg-input-dark border border-border-light dark:border-border-dark rounded-lg px-3 py-2 text-xs font-mono outline-none focus:border-primary resize-y" />
                        </div>
                    ))}
                </div>
                <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-border-light dark:border-border-dark">
                    <div className="flex gap-2">
                        <button onClick={add} className="px-3 py-2 rounded-lg text-xs font-bold border border-border-light dark:border-border-dark hover:border-primary flex items-center gap-1"><Icon name="Plus" size={12} />Add</button>
                        <button onClick={() => setDraft(DEFAULT_AI_TEMPLATES.map(t => ({ ...t })))} className="px-3 py-2 rounded-lg text-xs font-bold border border-border-light dark:border-border-dark hover:border-primary">Reset defaults</button>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-bold border border-border-light dark:border-border-dark">Cancel</button>
                        <button onClick={() => onSave(draft.filter(t => t.label.trim() && t.template.trim()))} className="px-4 py-2 rounded-lg text-xs font-black bg-primary text-black">Save</button>
                    </div>
                </div>
            </div>
        </div>
    );
}
