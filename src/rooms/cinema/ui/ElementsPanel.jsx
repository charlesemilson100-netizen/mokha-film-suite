import React, { useMemo, useState } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { ELEMENT_TYPES, addElement, elementType, makeElement, removeElement, updateElement } from '../studio/elements';
import { FileThumb } from './widgets';
import ElementEditor from './ElementEditor';

export default function ElementsPanel({ elements, onInsert, usedIds, confirm }) {
    const [filter, setFilter] = useState('all');
    const [editing, setEditing] = useState(null);
    const groups = useMemo(() => ELEMENT_TYPES
        .filter((t) => filter === 'all' || filter === t.id)
        .map((t) => ({ type: t, items: elements.filter((e) => e.type === t.id) }))
        .filter((g) => g.items.length > 0), [elements, filter]);

    const startNew = (type) => setEditing({ isNew: true, element: { ...makeElement(elements, { type, name: '' }), name: '', handle: '' } });

    const save = (draft) => {
        if (editing.isNew) addElement({ type: draft.type, name: draft.name, handle: draft.handle, description: draft.description, files: draft.files, url: draft.url });
        else updateElement(draft.id, { type: draft.type, name: draft.name, description: draft.description, files: draft.files, url: draft.url, handle: draft.handle || undefined });
        setEditing(null);
    };

    const del = async (element) => {
        const ok = confirm ? await confirm(`Delete ${element.name}? Tags of @${element.handle} in prompts become plain text.`) : true;
        if (!ok) return;
        removeElement(element.id);
        setEditing(null);
    };

    return (
        <div className="flex flex-col min-h-0 flex-1" data-testid="elements-panel">
            <div className="px-3 py-2 flex flex-wrap gap-1 border-b border-white/5">
                <button type="button" onClick={() => setFilter('all')} className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${filter === 'all' ? 'bg-white/15 text-white' : 'text-neutral-500 hover:text-neutral-300'}`}>All</button>
                {ELEMENT_TYPES.map((t) => (
                    <button key={t.id} type="button" onClick={() => setFilter(t.id)} className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${filter === t.id ? 'bg-white/15 text-white' : 'text-neutral-500 hover:text-neutral-300'}`}>{t.plural}</button>
                ))}
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar">
                {elements.length === 0 && (
                    <div className="p-4 text-xs text-neutral-500 leading-relaxed">
                        Elements are the people, places and things in your film. Add a picture and a description once, then tag them in any prompt by typing <span className="text-rose-300 font-bold">@</span>.
                        Your characters, locations and voices from the editor show up here on their own.
                    </div>
                )}
                {groups.map(({ type, items }) => (
                    <div key={type.id}>
                        <div className="px-4 pt-3 pb-1 text-[10px] font-black uppercase tracking-widest text-neutral-600">{type.plural}</div>
                        {items.map((el) => (
                            <div key={el.id} data-testid="element-row" className="group flex items-center gap-2.5 px-4 py-1.5 hover:bg-white/5">
                                <button type="button" onClick={() => onInsert(el)} title={`Tag @${el.handle} in the prompt`} className="flex items-center gap-2.5 flex-1 min-w-0 text-left">
                                    {el.files[0] ? <FileThumb file={el.files[0]} size={34} /> : <span className="w-[34px] h-[34px] rounded-md bg-white/5 flex items-center justify-center text-neutral-500"><Icon name={elementType(el.type).icon} size={14} /></span>}
                                    <span className="min-w-0">
                                        <span className="block text-xs font-bold text-neutral-200 truncate">{el.name}</span>
                                        <span className="block text-[10px] text-neutral-500 truncate">@{el.handle}{el.files.length ? ` · ${el.files.length} file${el.files.length === 1 ? '' : 's'}` : ''}</span>
                                    </span>
                                </button>
                                {usedIds.has(el.id) && <span title="Tagged in the prompt" className="w-1.5 h-1.5 rounded-full bg-rose-400" />}
                                <button type="button" aria-label={`Edit ${el.name}`} onClick={() => setEditing({ isNew: false, element: el })} className="p-1 rounded text-neutral-600 hover:text-white hover:bg-white/10 opacity-0 group-hover:opacity-100 focus:opacity-100"><Icon name="Edit" size={12} /></button>
                            </div>
                        ))}
                    </div>
                ))}
            </div>
            <div className="p-3 border-t border-white/5 flex flex-wrap gap-1.5">
                {['character', 'location', 'prop', 'image', 'video', 'audio'].map((id) => {
                    const t = elementType(id);
                    return (
                        <button key={id} type="button" data-testid={`add-${id}`} onClick={() => startNew(id)} className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border border-white/10 text-neutral-300 hover:bg-white/10">
                            <Icon name="Plus" size={10} />{t.label}
                        </button>
                    );
                })}
            </div>
            {editing && <ElementEditor key={editing.element.id} element={editing.element} isNew={editing.isNew} onSave={save} onDelete={del} onClose={() => setEditing(null)} />}
        </div>
    );
}
