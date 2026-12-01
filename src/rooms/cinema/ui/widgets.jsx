import React, { useEffect, useState } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { projectStore } from '../../../core/projectStore';

export const inputCls = 'w-full bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 outline-none focus:border-rose-500/60 placeholder:text-neutral-600';

export function Section({ title, icon, children, defaultOpen = true, right, id }) {
    const [open, setOpen] = useState(defaultOpen);
    return (
        <section className="border-b border-white/5" data-section={id || title}>
            <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center gap-2 px-4 py-2.5 text-left hover:bg-white/[0.03]">
                {icon && <Icon name={icon} size={13} className="text-rose-400" />}
                <span className="flex-1 text-[10px] font-black uppercase tracking-widest text-neutral-400">{title}</span>
                {right}
                <Icon name={open ? 'ChevronUp' : 'ChevronDown'} size={13} className="text-neutral-600" />
            </button>
            {open && <div className="px-4 pb-4 flex flex-col gap-3">{children}</div>}
        </section>
    );
}

export function Field({ label, hint, children, className = '' }) {
    return (
        <label className={`flex flex-col gap-1 ${className}`}>
            {label && <span className="text-[10px] font-bold text-neutral-500">{label}</span>}
            {children}
            {hint && <span className="text-[10px] text-neutral-600 leading-snug">{hint}</span>}
        </label>
    );
}

export function SelectField({ label, value, onChange, options, placeholder = 'Auto', hint, testId }) {
    return (
        <Field label={label} hint={hint}>
            <select data-testid={testId} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={inputCls}>
                {placeholder !== null && <option value="">{placeholder}</option>}
                {options.map((o) => {
                    const opt = typeof o === 'object' ? o : { value: o, label: o };
                    return <option key={opt.value} value={opt.value}>{opt.label}</option>;
                })}
            </select>
        </Field>
    );
}

export function Toggle({ checked, onChange, label, hint, testId }) {
    return (
        <button type="button" data-testid={testId} role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex items-start gap-3 text-left">
            <span className={`mt-0.5 shrink-0 w-8 h-[18px] rounded-full relative transition-colors ${checked ? 'bg-rose-500' : 'bg-white/15'}`}>
                <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white transition-all ${checked ? 'left-[16px]' : 'left-[2px]'}`} />
            </span>
            <span className="flex flex-col">
                <span className="text-xs font-semibold text-neutral-200">{label}</span>
                {hint && <span className="text-[10px] text-neutral-600 leading-snug">{hint}</span>}
            </span>
        </button>
    );
}

export function Modal({ title, onClose, children, width = 'max-w-3xl', footer }) {
    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);
    return (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center p-6 bg-black/70 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div role="dialog" aria-label={title} className={`w-full ${width} max-h-full flex flex-col rounded-2xl border border-white/10 bg-[#10131a] shadow-2xl text-neutral-200`}>
                <header className="flex items-center gap-3 px-5 py-3 border-b border-white/10">
                    <h2 className="flex-1 text-sm font-black tracking-wide">{title}</h2>
                    <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded-md text-neutral-400 hover:text-white hover:bg-white/10"><Icon name="X" size={16} /></button>
                </header>
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">{children}</div>
                {footer && <footer className="px-5 py-3 border-t border-white/10 flex items-center gap-2">{footer}</footer>}
            </div>
        </div>
    );
}

export const Button = ({ children, onClick, primary, danger, disabled, small, className = '', title, testId, type = 'button' }) => (
    <button
        type={type}
        data-testid={testId}
        title={title}
        disabled={disabled}
        onClick={onClick}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${small ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-2 text-xs'} ${primary ? 'bg-rose-500 text-white hover:bg-rose-400' : danger ? 'border border-red-500/30 text-red-300 hover:bg-red-500/10' : 'border border-white/10 text-neutral-300 hover:bg-white/10'} ${className}`}
    >
        {children}
    </button>
);

// Assets live in the app's own store; the preview link is resolved on demand.
export function useAssetUrl(assetId) {
    const [url, setUrl] = useState(() => (assetId ? projectStore.assetUrlSync(assetId) : ''));
    useEffect(() => {
        let live = true;
        if (!assetId) { setUrl(''); return undefined; }
        const sync = projectStore.assetUrlSync(assetId);
        if (sync) setUrl(sync);
        else projectStore.assetUrl(assetId).then((u) => { if (live) setUrl(u); }).catch(() => {});
        return () => { live = false; };
    }, [assetId]);
    return url;
}

export function FileThumb({ file, size = 40, className = '' }) {
    const url = useAssetUrl(file && file.assetId);
    const box = { width: size, height: size };
    if (!file) return <div style={box} className={`rounded-md bg-white/5 ${className}`} />;
    if (file.kind === 'image' && url) return <img src={url} alt={file.name || ''} style={box} className={`rounded-md object-cover bg-black ${className}`} />;
    if (file.kind === 'video' && url) return <video src={url} style={box} className={`rounded-md object-cover bg-black ${className}`} muted preload="metadata" />;
    return (
        <div style={box} className={`rounded-md bg-white/5 flex items-center justify-center text-neutral-400 ${className}`}>
            <Icon name={file.kind === 'audio' ? 'Music' : 'Image'} size={Math.round(size / 2.2)} />
        </div>
    );
}

export const mimeForFile = (file) => {
    if (file.type) return file.type;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const map = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
    return map[ext] || 'application/octet-stream';
};

const PROVIDER_ORDER = ['seedance', 'veo', 'gemini', 'kling', 'runway', 'pika'];
export const orderProviders = (list) => [...list].sort((a, b) => {
    const rank = (p) => (p.custom ? 100 : (PROVIDER_ORDER.indexOf(p.id) + 1 || 50));
    return rank(a) - rank(b) || a.label.localeCompare(b.label);
});
