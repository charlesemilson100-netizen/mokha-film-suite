import React, { useEffect, useState } from 'react';

export function Section({ title, children, right }) {
    return (
        <div className="px-3 py-3 border-b border-white/5">
            <div className="flex items-center justify-between mb-2">
                <div className="text-[9px] font-black uppercase tracking-[0.18em] text-neutral-500">{title}</div>
                {right}
            </div>
            <div className="space-y-2">{children}</div>
        </div>
    );
}

export function Row({ label, children, compact }) {
    return (
        <label className="flex items-center gap-2 text-[11px] text-neutral-400">
            <span className={`${compact ? 'w-11' : 'w-20'} shrink-0 truncate`}>{label}</span>
            <div className="flex-1 min-w-0 flex items-center gap-1.5">{children}</div>
        </label>
    );
}

const inputCls = 'w-full bg-black/30 border border-white/10 rounded-md px-2 py-1 text-[11px] text-neutral-100 outline-none focus:border-primary';

/** Numeric input that only commits parsed values, so partially typed numbers don't jump. */
export function NumberField({ value, onChange, step = 1, min, max, suffix, precision = 1 }) {
    const format = (v) => (v === undefined || v === null || Number.isNaN(v) ? '' : String(Math.round(v * 10 ** precision) / 10 ** precision));
    const [text, setText] = useState(format(value));
    useEffect(() => { setText(format(value)); }, [value]);
    const commit = (raw) => {
        const n = parseFloat(raw);
        if (Number.isNaN(n)) return;
        let v = n;
        if (min !== undefined) v = Math.max(min, v);
        if (max !== undefined) v = Math.min(max, v);
        onChange(v);
    };
    return (
        <div className="relative flex-1 min-w-0">
            <input
                type="number"
                step={step}
                min={min}
                max={max}
                value={text}
                onChange={(e) => { setText(e.target.value); if (e.target.value !== '' && !e.target.value.endsWith('.')) commit(e.target.value); }}
                onBlur={() => setText(format(value))}
                className={`${inputCls} ${suffix ? 'pr-6' : ''} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
            />
            {suffix && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] text-neutral-500 pointer-events-none">{suffix}</span>}
        </div>
    );
}

export function TextField({ value, onChange, placeholder, multiline, rows = 3 }) {
    if (multiline) {
        return <textarea value={value || ''} rows={rows} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${inputCls} resize-y leading-relaxed`} />;
    }
    return <input value={value || ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={inputCls} />;
}

export function SelectField({ value, onChange, options }) {
    return (
        <select value={value} onChange={(e) => onChange(e.target.value)} className={`${inputCls} cursor-pointer`}>
            {options.map(o => <option key={o.value} value={o.value} className="bg-neutral-900">{o.label}</option>)}
        </select>
    );
}

export function Toggle({ checked, onChange, label }) {
    return (
        <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-2 text-[11px] text-neutral-300">
            <span className={`relative w-7 h-4 rounded-full transition-colors ${checked ? 'bg-primary' : 'bg-white/15'}`}>
                <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all ${checked ? 'left-3.5' : 'left-0.5'}`} />
            </span>
            {label}
        </button>
    );
}

export function ColorField({ value, onChange, allowNone }) {
    return (
        <div className="flex items-center gap-1.5 flex-1">
            <input type="color" value={value || '#ffffff'} onChange={(e) => onChange(e.target.value)} className="w-7 h-6 rounded bg-transparent border border-white/10 cursor-pointer p-0" />
            <input value={value || ''} placeholder={allowNone ? 'none' : ''} onChange={(e) => onChange(e.target.value)} className={inputCls} />
            {allowNone && value && <button type="button" onClick={() => onChange('')} className="text-[10px] text-neutral-500 hover:text-white px-1">✕</button>}
        </div>
    );
}

export function IconToggle({ active, onClick, title, children }) {
    return (
        <button type="button" title={title} onClick={onClick} className={`p-1.5 rounded-md border text-xs ${active ? 'bg-primary/20 border-primary/60 text-primary' : 'border-white/10 text-neutral-400 hover:text-white hover:bg-white/5'}`}>
            {children}
        </button>
    );
}

export function Slider({ value, onChange, min, max, step = 1, suffix }) {
    return (
        <div className="flex items-center gap-2 flex-1">
            <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="flex-1 accent-blue-500" />
            <span className="w-10 text-right text-[10px] text-neutral-400 tabular-nums">{Math.round(value * 10) / 10}{suffix}</span>
        </div>
    );
}
