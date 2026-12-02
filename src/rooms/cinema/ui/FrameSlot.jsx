import React, { useRef, useState } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { projectStore } from '../../../core/projectStore';
import { mimeForFile, useAssetUrl } from './widgets';

export default function FrameSlot({ label, frame, onChange, disabled, disabledReason, testId }) {
    const input = useRef(null);
    const [error, setError] = useState('');
    const url = useAssetUrl(frame && frame.assetId);

    const take = async (file) => {
        if (!file) return;
        const mime = mimeForFile(file);
        if (!/^image\/(png|jpe?g|webp)$/i.test(mime)) { setError('Use a PNG, JPG or WebP picture.'); return; }
        try {
            const assetId = await projectStore.putAsset(file, mime);
            setError('');
            onChange({ assetId, mime, name: file.name });
        } catch (e) {
            setError((e && e.message) || 'Could not save the picture.');
        }
    };

    return (
        <div className={`flex flex-col gap-1 ${disabled ? 'opacity-40' : ''}`} title={disabled ? disabledReason : undefined}>
            <span className="text-[10px] font-bold text-neutral-500">{label}</span>
            <div
                data-testid={testId}
                onDragOver={(e) => { if (!disabled) e.preventDefault(); }}
                onDrop={(e) => { e.preventDefault(); if (!disabled) take(e.dataTransfer.files[0]); }}
                className="relative w-28 h-16 rounded-lg border border-dashed border-white/15 bg-black/30 overflow-hidden flex items-center justify-center"
            >
                {url ? (
                    <>
                        <img src={url} alt={label} className="w-full h-full object-cover" />
                        <button type="button" aria-label={`Remove ${label}`} onClick={() => onChange(null)} className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white flex items-center justify-center"><Icon name="X" size={9} /></button>
                    </>
                ) : (
                    <button type="button" disabled={disabled} onClick={() => input.current && input.current.click()} className="w-full h-full flex flex-col items-center justify-center gap-0.5 text-neutral-500 hover:text-neutral-300 disabled:cursor-not-allowed">
                        <Icon name="ImagePlus" size={15} />
                        <span className="text-[9px] font-bold">Add picture</span>
                    </button>
                )}
                <input ref={input} data-testid={testId ? `${testId}-input` : undefined} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { take(e.target.files[0]); e.target.value = ''; }} />
            </div>
            {error && <span className="text-[10px] text-red-300">{error}</span>}
        </div>
    );
}
