import React, { useEffect, useRef } from 'react';
import { Icon } from '../../components/ui/Icon';
import { BLOCK_TYPES } from './model';

const MENU_WIDTH = 236;

function Item({ icon, label, onClick, disabled, danger, hint }) {
    return (
        <button
            type="button"
            role="menuitem"
            disabled={disabled}
            onClick={onClick}
            className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-left transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${danger ? 'text-red-400 hover:bg-red-500/10' : 'text-neutral-200 hover:bg-white/10'}`}
        >
            <Icon name={icon} size={13} className={danger ? 'text-red-400' : 'text-neutral-400'} />
            <span className="flex-1 truncate">{label}</span>
            {hint && <span className="text-[9px] font-bold text-neutral-500">{hint}</span>}
        </button>
    );
}

const Divider = () => <div className="my-1 border-t border-white/10" />;

// Right-click menu for a block on the Export Studio page canvas.
export function BlockMenu({ x, y, block, targets, templates, canReadReply, onAction, onClose }) {
    const ref = useRef(null);

    useEffect(() => {
        const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
        const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
        window.addEventListener('mousedown', onDown, true);
        window.addEventListener('keydown', onKey, true);
        window.addEventListener('blur', onClose);
        return () => {
            window.removeEventListener('mousedown', onDown, true);
            window.removeEventListener('keydown', onKey, true);
            window.removeEventListener('blur', onClose);
        };
    }, [onClose]);

    const text = String(block.text || '').trim();
    const words = text ? text.split(/\s+/).length : 0;
    const left = Math.max(8, Math.min(x, window.innerWidth - MENU_WIDTH - 8));
    const top = Math.max(8, Math.min(y, window.innerHeight - 540));
    const run = (action, payload) => () => { onClose(); onAction(action, payload); };
    const label = BLOCK_TYPES[block.type]?.label || block.type;

    return (
        <div
            ref={ref}
            role="menu"
            data-export-block-menu="true"
            onContextMenu={(e) => e.preventDefault()}
            className="fixed z-[9500] rounded-xl border border-white/10 bg-[#161a22] shadow-2xl py-1.5"
            style={{ left, top, width: MENU_WIDTH }}
        >
            <div className="px-3 pb-1.5 mb-1 border-b border-white/10 text-[9px] font-black uppercase tracking-widest text-neutral-500">
                {label}{words ? ` · ${words} words` : ''}{block.sourceRef ? ' · linked' : ''}
            </div>
            <Item icon="Edit" label="Edit text" disabled={block.readOnly || block.type === 'pageBreak'} onClick={run('edit')} hint="Enter" />
            <Item icon="Copy" label="Copy text" disabled={!text} onClick={run('copy')} />
            <Item icon="Sparkles" label="Insert emoji…" disabled={block.readOnly || block.type === 'pageBreak'} onClick={run('emoji')} />
            <Item icon="Copy" label="Duplicate block" onClick={run('duplicate')} />
            <Divider />
            <Item icon="ChevronUp" label="Move up" onClick={run('move-up')} />
            <Item icon="ChevronDown" label="Move down" onClick={run('move-down')} />
            <Divider />
            {targets.map(t => (
                <Item key={t.id} icon="Send" label={`Send to ${t.label}`} disabled={!text} onClick={run('send', { target: t.id })} />
            ))}
            <div className="px-3 pt-1.5 pb-0.5 text-[9px] font-black uppercase tracking-widest text-neutral-500">Send with template</div>
            {templates.map(tpl => (
                <Item key={tpl.id} icon="Wand2" label={tpl.label} disabled={!text} onClick={run('send', { templateId: tpl.id })} />
            ))}
            <Item icon="Clipboard" label="Paste only (don't send)" disabled={!text} onClick={run('send', { autoSend: false })} />
            <Item icon="Globe" label="Open Studio Browser" onClick={run('open-browser', {})} />
            <Item icon="Download" label="Replace with last AI reply" disabled={!canReadReply || block.readOnly || block.type === 'pageBreak'} onClick={run('replace-reply')} />
            <Item icon="Download" label="Insert last AI reply below" disabled={!canReadReply} onClick={run('insert-reply')} />
            <Divider />
            <Item icon={block.hidden ? 'Eye' : 'EyeOff'} label={block.hidden ? 'Show block' : 'Hide block'} onClick={run('toggle-hidden')} />
            {block.sourceRef && !block.missing
                ? <Item icon="Trash2" label="Linked — hide it instead" disabled onClick={() => {}} />
                : <Item icon="Trash2" label="Delete block" danger onClick={run('delete')} hint="Del" />}
        </div>
    );
}
