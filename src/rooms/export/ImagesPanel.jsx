import React, { useRef } from 'react';
import { Icon } from '../../components/ui/Icon';

export function ImagesPanel({ doc, assetUrl, selection, onSelect, onAddFiles, projectImages, onAddProjectImage, onInsertShotFrames, currentPageLabel }) {
    const fileRef = useRef(null);
    return (
        <div className="flex flex-col h-full min-h-0">
            <div className="p-3 border-b border-white/5 space-y-2">
                <button onClick={() => fileRef.current?.click()} className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-primary/15 border border-primary/40 text-primary text-xs font-bold hover:bg-primary/25">
                    <Icon name="ImagePlus" size={14} />Add images from disk
                </button>
                <div className="text-[10px] text-neutral-500 leading-snug">Adds to {currentPageLabel}. You can also drag image files onto any page, or paste with Ctrl+V.</div>
                {onInsertShotFrames && (
                    <button onClick={onInsertShotFrames} className="w-full flex items-center justify-center gap-2 py-1.5 rounded-lg border border-white/10 text-neutral-300 text-[11px] font-semibold hover:bg-white/5">
                        <Icon name="Film" size={12} />Insert every shot's reference frame
                    </button>
                )}
                <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { const files = Array.from(e.target.files || []); if (files.length) onAddFiles(files); e.target.value = ''; }} />
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar">
                <div className="px-3 pt-3 text-[9px] font-black uppercase tracking-[0.18em] text-neutral-500">In this document</div>
                {doc.images.length === 0 && <div className="px-3 py-3 text-[11px] text-neutral-600">No images yet.</div>}
                <div className="grid grid-cols-3 gap-1.5 p-3">
                    {doc.images.map(img => (
                        <button
                            key={img.id}
                            onClick={() => onSelect({ kind: 'image', id: img.id }, true)}
                            className={`relative aspect-square rounded-md overflow-hidden border ${selection?.kind === 'image' && selection.id === img.id ? 'border-primary ring-2 ring-primary/40' : 'border-white/10 hover:border-white/30'}`}
                            title={img.caption || 'Image'}
                        >
                            {assetUrl(img.assetId) ? <img src={assetUrl(img.assetId)} alt="" className="w-full h-full object-cover" /> : <div className="w-full h-full bg-white/5" />}
                            <span className="absolute bottom-0 inset-x-0 bg-black/60 text-[8px] text-neutral-300 py-0.5 text-center">{img.anchor === 'inline' ? 'in flow' : img.page === -1 ? 'title' : `p.${(img.page ?? 0) + 1}`}</span>
                        </button>
                    ))}
                </div>
                {projectImages.length > 0 && (
                    <>
                        <div className="px-3 pt-2 text-[9px] font-black uppercase tracking-[0.18em] text-neutral-500">From the project</div>
                        <div className="px-3 pt-1 text-[10px] text-neutral-600">Click to add, or drag onto a page.</div>
                        <div className="grid grid-cols-3 gap-1.5 p-3">
                            {projectImages.map((pi, i) => (
                                <button
                                    key={i}
                                    draggable
                                    onDragStart={(e) => { e.dataTransfer.setData('application/x-mokha-image', pi.src); e.dataTransfer.effectAllowed = 'copy'; }}
                                    onClick={() => onAddProjectImage(pi.src, pi.label)}
                                    className="relative aspect-square rounded-md overflow-hidden border border-white/10 hover:border-primary/60"
                                    title={pi.label}
                                >
                                    <img src={pi.src} alt="" className="w-full h-full object-cover" />
                                    <span className="absolute bottom-0 inset-x-0 bg-black/60 text-[8px] text-neutral-300 py-0.5 truncate px-1">{pi.label}</span>
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
