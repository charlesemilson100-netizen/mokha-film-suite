import React, { useMemo, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { BLOCK_TYPES, isBlockVisible } from './model';

const TYPE_COLORS = {
    title: 'bg-amber-500',
    section: 'bg-orange-500',
    sceneHeading: 'bg-sky-500',
    action: 'bg-neutral-400',
    character: 'bg-blue-500',
    parenthetical: 'bg-blue-300',
    dialogue: 'bg-indigo-500',
    transition: 'bg-fuchsia-500',
    shotMeta: 'bg-amber-600',
    shotPrompt: 'bg-violet-500',
    note: 'bg-yellow-400',
    pageBreak: 'bg-neutral-600',
};

const INDENT = { character: 'pl-6', parenthetical: 'pl-8', dialogue: 'pl-8' };

const ADDABLE = ['note', 'action', 'sceneHeading', 'character', 'dialogue', 'transition', 'title', 'pageBreak'];

export function OutlinePanel({ doc, selection, sourceInfo, onSelect, onReorder, onToggleHidden, onAddBlock, onDeleteBlock, onSync, onToggleTypeVisible }) {
    const [query, setQuery] = useState('');
    const [dragIndex, setDragIndex] = useState(null);
    const [overIndex, setOverIndex] = useState(null);
    const [showTypes, setShowTypes] = useState(false);
    const [addOpen, setAddOpen] = useState(false);

    const rows = useMemo(() => {
        const q = query.trim().toLowerCase();
        return doc.blocks.map((block, index) => ({ block, index })).filter(({ block }) => !q || String(block.text || '').toLowerCase().includes(q) || block.type.toLowerCase().includes(q));
    }, [doc.blocks, query]);

    const missing = doc.blocks.filter(b => b.missing).length;
    const typesInDoc = Array.from(new Set(doc.blocks.map(b => b.type)));

    return (
        <div className="flex flex-col h-full min-h-0">
            {sourceInfo && (
                <div className="px-3 py-2.5 border-b border-white/5 bg-white/[0.02]">
                    <div className="flex items-center gap-2">
                        <Icon name="Link" size={12} className="text-emerald-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                            <div className="text-[9px] uppercase tracking-widest text-neutral-500 font-bold">Linked to {sourceInfo.label}</div>
                            <div className="text-xs font-semibold text-neutral-200 truncate" title={sourceInfo.title}>{sourceInfo.title}</div>
                        </div>
                        <button onClick={onSync} title="Pull latest changes from the editor" className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-white/10">
                            <Icon name="RefreshCw" size={13} />
                        </button>
                    </div>
                    {sourceInfo.broken && <div className="mt-1.5 text-[10px] text-red-400">Source project not found — blocks are kept as a snapshot.</div>}
                    {missing > 0 && <div className="mt-1.5 text-[10px] text-amber-400 flex items-center gap-1"><Icon name="AlertTriangle" size={10} />{missing} block{missing > 1 ? 's' : ''} removed from the source</div>}
                </div>
            )}
            <div className="p-2 flex gap-1.5 border-b border-white/5">
                <div className="flex-1 flex items-center gap-1.5 bg-black/30 rounded-md px-2">
                    <Icon name="Search" size={12} className="text-neutral-500" />
                    <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Find in document…" className="flex-1 bg-transparent py-1.5 text-xs outline-none text-neutral-200 placeholder:text-neutral-600" />
                </div>
                <button onClick={() => setShowTypes(v => !v)} title="Show / hide element types" className={`px-2 rounded-md text-xs ${showTypes ? 'bg-primary/20 text-primary' : 'text-neutral-400 hover:bg-white/10'}`}><Icon name="Eye" size={13} /></button>
                <div className="relative">
                    <button onClick={() => setAddOpen(v => !v)} title="Add block" className="h-full px-2 rounded-md text-neutral-300 hover:bg-white/10"><Icon name="Plus" size={13} /></button>
                    {addOpen && (
                        <div className="absolute right-0 top-full mt-1 w-44 bg-neutral-900 border border-white/10 rounded-lg shadow-2xl py-1 z-50" onMouseLeave={() => setAddOpen(false)}>
                            {ADDABLE.map(type => (
                                <button key={type} onClick={() => { onAddBlock(type); setAddOpen(false); }} className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-neutral-200 hover:bg-white/10 text-left">
                                    <span className={`w-2 h-2 rounded-full ${TYPE_COLORS[type]}`} />{BLOCK_TYPES[type].label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            {showTypes && (
                <div className="p-2 border-b border-white/5 grid grid-cols-2 gap-1">
                    {typesInDoc.filter(t => t !== 'pageBreak').map(type => {
                        const visible = doc.styles?.[type]?.visible !== false;
                        return (
                            <button key={type} onClick={() => onToggleTypeVisible(type)} className={`flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-semibold ${visible ? 'text-neutral-200 bg-white/5' : 'text-neutral-600 line-through'}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${TYPE_COLORS[type]}`} />{BLOCK_TYPES[type]?.label || type}
                            </button>
                        );
                    })}
                </div>
            )}
            <div className="flex-1 overflow-y-auto custom-scrollbar py-1" data-export-outline="true">
                {rows.length === 0 && <div className="p-6 text-center text-xs text-neutral-500">{doc.blocks.length ? 'No matches' : 'Empty document. Add a block or link a source.'}</div>}
                {rows.map(({ block, index }) => {
                    const selected = selection?.kind === 'block' && selection.id === block.id;
                    const visible = isBlockVisible(doc, block);
                    const typeHidden = doc.styles?.[block.type]?.visible === false;
                    return (
                        <div
                            key={block.id}
                            draggable={!query}
                            onDragStart={(e) => { setDragIndex(index); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-block', block.id); }}
                            onDragOver={(e) => { if (dragIndex === null) return; e.preventDefault(); setOverIndex(index); }}
                            onDrop={(e) => { e.preventDefault(); if (dragIndex !== null && overIndex !== null) onReorder(dragIndex, overIndex); setDragIndex(null); setOverIndex(null); }}
                            onDragEnd={() => { setDragIndex(null); setOverIndex(null); }}
                            onClick={() => onSelect({ kind: 'block', id: block.id }, true)}
                            data-outline-block={block.id}
                            className={`group relative flex items-start gap-1.5 pr-1.5 py-1 cursor-pointer ${INDENT[block.type] || 'pl-2'} ${selected ? 'bg-primary/15' : 'hover:bg-white/5'} ${overIndex === index && dragIndex !== null ? (dragIndex < index ? 'border-b-2 border-primary' : 'border-t-2 border-primary') : ''} ${visible ? '' : 'opacity-40'}`}
                        >
                            <span className="mt-1 text-neutral-600 opacity-0 group-hover:opacity-100 cursor-grab shrink-0"><Icon name="GripVertical" size={10} /></span>
                            <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${TYPE_COLORS[block.type] || 'bg-neutral-500'}`} />
                            <div className="min-w-0 flex-1">
                                <div className={`text-[11px] leading-snug truncate ${block.type === 'sceneHeading' || block.type === 'section' || block.type === 'title' ? 'font-bold text-neutral-100 uppercase' : block.type === 'character' ? 'font-semibold text-blue-300 uppercase' : 'text-neutral-300'}`}>
                                    {block.type === 'pageBreak' ? <span className="text-neutral-500 italic">— page break —</span> : (block.text || <span className="text-neutral-600 italic">empty {BLOCK_TYPES[block.type]?.label?.toLowerCase()}</span>)}
                                </div>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                                {block.missing && <span title="Removed from the source — kept here as text"><Icon name="AlertTriangle" size={11} className="text-amber-400" /></span>}
                                {block.sourceRef && !block.missing && <span title={block.readOnly ? 'Linked (read-only, derived from shot settings)' : 'Linked — edits update the editor'}><Icon name={block.readOnly ? 'Lock' : 'Link'} size={10} className="text-emerald-500/70" /></span>}
                                {!typeHidden && (
                                    <button onClick={(e) => { e.stopPropagation(); onToggleHidden(block.id); }} title={block.hidden ? 'Show' : 'Hide'} className="p-0.5 rounded text-neutral-500 hover:text-white opacity-0 group-hover:opacity-100">
                                        <Icon name={block.hidden ? 'EyeOff' : 'Eye'} size={11} />
                                    </button>
                                )}
                                {(!block.sourceRef || block.missing) && (
                                    <button onClick={(e) => { e.stopPropagation(); onDeleteBlock(block.id); }} title="Delete" className="p-0.5 rounded text-neutral-500 hover:text-red-400 opacity-0 group-hover:opacity-100">
                                        <Icon name="Trash2" size={11} />
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="px-3 py-1.5 border-t border-white/5 text-[10px] text-neutral-500 flex justify-between">
                <span>{doc.blocks.length} blocks</span>
                <span>{doc.images.length} images</span>
            </div>
        </div>
    );
}
