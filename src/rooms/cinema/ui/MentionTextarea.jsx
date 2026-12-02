import React, { forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { activeMention, filterElements, findMentions, insertMention } from '../studio/mentions';
import { elementType } from '../studio/elements';
import { FileThumb } from './widgets';
import { colorForCharacter, colorForLocation, useScriptStyles } from '../../../core/scriptStyles';

const TYPE_TINT = {
    character: 'bg-rose-500/25',
    location: 'bg-sky-500/25',
    prop: 'bg-amber-500/25',
    style: 'bg-fuchsia-500/25',
    voice: 'bg-emerald-500/25',
    image: 'bg-indigo-500/25',
    video: 'bg-indigo-500/25',
    audio: 'bg-emerald-500/25'
};

// Draws the text again under the textarea so @mentions can be tinted.
function Highlights({ text, elements, scriptStyles }) {
    const parts = useMemo(() => {
        const mentions = findMentions(text, elements);
        const out = [];
        let at = 0;
        mentions.forEach((m, i) => {
            if (m.start > at) out.push(<span key={`t${i}`}>{text.slice(at, m.start)}</span>);
            let tintClass = m.element ? TYPE_TINT[m.element.type] || 'bg-rose-500/25' : 'bg-amber-500/20 underline decoration-dotted decoration-amber-400';
            let style;
            if (m.element && scriptStyles?.highlightEnabled !== false) {
                const named = m.element.type === 'character'
                    ? colorForCharacter(m.element.name, scriptStyles)
                    : m.element.type === 'location'
                        ? colorForLocation(m.element.name, scriptStyles)
                        : '';
                if (named) {
                    tintClass = 'rounded-[3px]';
                    style = { backgroundColor: `${named}40`, color: named };
                }
            }
            out.push(<span key={`m${i}`} className={tintClass} style={style}>{text.slice(m.start, m.end)}</span>);
            at = m.end;
        });
        out.push(<span key="rest">{text.slice(at)}{text.endsWith('\n') ? ' ' : ''}</span>);
        return out;
    }, [text, elements, scriptStyles]);
    return parts;
}

const MentionTextarea = forwardRef(function MentionTextarea({ value, onChange, elements, placeholder, minHeight = 120 }, ref) {
    const area = useRef(null);
    const back = useRef(null);
    const [caret, setCaret] = useState(0);
    const [picked, setPicked] = useState(0);
    const [dismissed, setDismissed] = useState(null);
    const pendingCaret = useRef(null);
    const scriptStyles = useScriptStyles();

    // Put the caret back before the next keystroke lands, even when typing fast.
    useLayoutEffect(() => {
        if (pendingCaret.current == null || !area.current) return;
        const pos = pendingCaret.current;
        pendingCaret.current = null;
        area.current.focus();
        area.current.setSelectionRange(pos, pos);
        setCaret(pos);
    }, [value]);

    const mention = activeMention(value, caret);
    const options = useMemo(() => (mention ? filterElements(elements, mention.query).slice(0, 8) : []), [mention, elements]);
    const open = !!mention && options.length > 0 && dismissed !== mention.start;

    useImperativeHandle(ref, () => ({
        insertAtCursor(text) {
            const el = area.current;
            const start = el ? el.selectionStart : value.length;
            const end = el ? el.selectionEnd : value.length;
            const lead = start > 0 && !/\s/.test(value[start - 1]) ? ' ' : '';
            const next = `${value.slice(0, start)}${lead}${text} ${value.slice(end)}`;
            pendingCaret.current = start + lead.length + text.length + 1;
            onChange(next);
        },
        focus: () => area.current && area.current.focus()
    }));

    const choose = (element) => {
        if (!mention) return;
        const out = insertMention(value, mention, element.handle);
        pendingCaret.current = out.caret;
        onChange(out.text);
        setPicked(0);
    };

    const onKeyDown = (e) => {
        if (!open) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); setPicked((picked + 1) % options.length); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setPicked((picked - 1 + options.length) % options.length); }
        else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choose(options[picked] || options[0]); }
        else if (e.key === 'Escape') { e.preventDefault(); setDismissed(mention.start); }
    };

    const track = (e) => setCaret(e.target.selectionStart);
    const shared = 'px-3 py-2.5 text-sm leading-6 font-sans whitespace-pre-wrap break-words';

    return (
        <div className="relative">
            <div className="relative rounded-xl bg-black/30 border border-white/10 focus-within:border-rose-500/60 overflow-hidden" style={{ minHeight }}>
                <div ref={back} aria-hidden="true" className={`absolute inset-0 overflow-hidden pointer-events-none text-transparent ${shared}`}>
                    <Highlights text={value} elements={elements} scriptStyles={scriptStyles} />
                </div>
                <textarea
                    ref={area}
                    data-testid="prompt-input"
                    value={value}
                    placeholder={placeholder}
                    onChange={(e) => { onChange(e.target.value); setCaret(e.target.selectionStart); setPicked(0); setDismissed(null); }}
                    onKeyDown={onKeyDown}
                    onKeyUp={track}
                    onClick={track}
                    onSelect={track}
                    onScroll={(e) => { if (back.current) back.current.scrollTop = e.target.scrollTop; }}
                    style={{ minHeight }}
                    className={`relative block w-full resize-y bg-transparent outline-none text-neutral-100 placeholder:text-neutral-600 custom-scrollbar ${shared}`}
                />
            </div>
            {open && (
                <div role="listbox" aria-label="Elements" className="absolute left-2 right-2 bottom-full mb-1 z-30 rounded-xl border border-white/15 bg-[#151a24] shadow-2xl overflow-hidden">
                    <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-neutral-500 border-b border-white/5">Tag an element</div>
                    {options.map((el, i) => (
                        <button
                            key={el.id}
                            type="button"
                            role="option"
                            aria-selected={i === picked}
                            data-testid="mention-option"
                            onMouseDown={(e) => { e.preventDefault(); choose(el); }}
                            onMouseEnter={() => setPicked(i)}
                            className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-left ${i === picked ? 'bg-rose-500/15' : 'hover:bg-white/5'}`}
                        >
                            {el.files[0] ? <FileThumb file={el.files[0]} size={28} /> : <span className="w-7 h-7 rounded-md bg-white/5 flex items-center justify-center text-neutral-400"><Icon name={elementType(el.type).icon} size={13} /></span>}
                            <span className="flex-1 min-w-0">
                                <span className="block text-xs font-bold text-neutral-100 truncate">{el.name}</span>
                                <span className="block text-[10px] text-neutral-500">{elementType(el.type).label} · @{el.handle}</span>
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
});

export default MentionTextarea;
