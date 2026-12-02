import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PageSheet } from './PageSheet';
import { fontCss, PT_PER_MM, resolveStyle } from './model';
import { useScriptStyles } from '../../core/scriptStyles';

const HANDLE = 9;
const MIN_SIZE_MM = 5;

function useLatest(value) {
    const ref = useRef(value);
    ref.current = value;
    return ref;
}

function InlineEditor({ block, doc, rect, scale, onChange, onDone }) {
    const ref = useRef(null);
    const scriptStyles = useScriptStyles();
    const style = resolveStyle(doc, block, scriptStyles);
    const lineH = (style.fontSize * (style.lineHeight || 1)) / PT_PER_MM;

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.max(el.scrollHeight, rect.height * scale)}px`;
    });

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
    }, []);

    return (
        <textarea
            ref={ref}
            data-export-inline-editor="true"
            value={block.text || ''}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onDone}
            onKeyDown={(e) => {
                if (e.key === 'Escape') { e.preventDefault(); onDone(); }
                e.stopPropagation();
            }}
            spellCheck
            style={{
                position: 'absolute',
                left: rect.x * scale,
                top: rect.y * scale,
                width: rect.width * scale,
                minHeight: rect.height * scale,
                padding: style.boxed ? 2.5 * scale : 0,
                margin: 0,
                border: 'none',
                outline: '2px solid rgba(59,130,246,0.9)',
                outlineOffset: 2,
                borderRadius: 2,
                background: 'rgba(219,234,254,0.35)',
                resize: 'none',
                overflow: 'hidden',
                fontFamily: fontCss(style.fontFamily),
                fontSize: (style.fontSize / PT_PER_MM) * scale,
                fontWeight: style.bold ? 700 : 400,
                fontStyle: style.italic ? 'italic' : 'normal',
                textDecoration: style.underline ? 'underline' : 'none',
                textTransform: style.uppercase ? 'uppercase' : 'none',
                textAlign: style.align === 'justify' ? 'justify' : style.align,
                lineHeight: `${lineH * scale}px`,
                color: style.color,
                zIndex: 30,
                boxSizing: 'border-box',
            }}
        />
    );
}

function ImageOverlay({ placed, scale, selected, onSelect, onChange, onEnd }) {
    const { image } = placed;
    const onChangeRef = useLatest(onChange);
    const onEndRef = useLatest(onEnd);

    const startDrag = (e, mode) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        onSelect();
        const start = { px: e.clientX, py: e.clientY, x: image.x || 0, y: image.y || 0, w: image.w, h: image.h, rotation: image.rotation || 0 };
        const frame = e.currentTarget.closest('[data-image-overlay]');
        const box = frame.getBoundingClientRect();
        const center = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        const rad = (start.rotation * Math.PI) / 180;
        const aspect = start.w / start.h;
        const move = (ev) => {
            const dxScreen = (ev.clientX - start.px) / scale;
            const dyScreen = (ev.clientY - start.py) / scale;
            if (mode === 'move') {
                const patch = { x: round(start.x + dxScreen) };
                if (!placed.inline) patch.y = round(start.y + dyScreen);
                onChangeRef.current(patch, `move-${image.id}`);
                return;
            }
            if (mode === 'rotate') {
                let deg = (Math.atan2(ev.clientY - center.y, ev.clientX - center.x) * 180) / Math.PI + 90;
                if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
                deg = ((Math.round(deg) % 360) + 360) % 360;
                onChangeRef.current({ rotation: deg > 180 ? deg - 360 : deg }, `rotate-${image.id}`);
                return;
            }
            // Resize in the image's own (unrotated) axes.
            const dx = dxScreen * Math.cos(rad) + dyScreen * Math.sin(rad);
            const dy = -dxScreen * Math.sin(rad) + dyScreen * Math.cos(rad);
            let { x, y, w, h } = start;
            if (mode.includes('e')) w = start.w + dx;
            if (mode.includes('w')) { w = start.w - dx; x = start.x + dx; }
            if (mode.includes('s')) h = start.h + dy;
            if (mode.includes('n')) { h = start.h - dy; y = start.y + dy; }
            const corner = mode.length === 2;
            if (corner && !ev.shiftKey) {
                if (Math.abs(w - start.w) / start.w > Math.abs(h - start.h) / start.h) {
                    const nh = w / aspect;
                    if (mode.includes('n')) y = start.y + (start.h - nh);
                    h = nh;
                } else {
                    const nw = h * aspect;
                    if (mode.includes('w')) x = start.x + (start.w - nw);
                    w = nw;
                }
            }
            if (w < MIN_SIZE_MM || h < MIN_SIZE_MM) return;
            const patch = { w: round(w), h: round(h), x: round(x) };
            if (!placed.inline) patch.y = round(y);
            onChangeRef.current(patch, `resize-${image.id}`);
        };
        const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            onEndRef.current && onEndRef.current();
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
    };

    const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
    const pos = (h) => {
        const p = {};
        if (h.includes('n')) p.top = -HANDLE / 2; else if (h.includes('s')) p.bottom = -HANDLE / 2; else p.top = `calc(50% - ${HANDLE / 2}px)`;
        if (h.includes('w')) p.left = -HANDLE / 2; else if (h.includes('e')) p.right = -HANDLE / 2; else p.left = `calc(50% - ${HANDLE / 2}px)`;
        return p;
    };

    return (
        <div
            data-image-overlay={image.id}
            onPointerDown={(e) => startDrag(e, 'move')}
            onClick={(e) => e.stopPropagation()}
            title={placed.inline ? 'Inline image — drag to shift horizontally' : 'Drag to move · corners keep proportions (Shift for free resize)'}
            style={{
                position: 'absolute',
                left: placed.x * scale,
                top: placed.y * scale,
                width: placed.w * scale,
                height: placed.h * scale,
                transform: image.rotation ? `rotate(${image.rotation}deg)` : undefined,
                cursor: 'move',
                outline: selected ? '2px solid #3b82f6' : undefined,
                zIndex: 20 + (image.zIndex || 0),
            }}
            className={selected ? '' : 'hover:outline hover:outline-2 hover:outline-blue-400/70'}
        >
            {selected && handles.map(h => (
                <div
                    key={h}
                    onPointerDown={(e) => startDrag(e, h)}
                    style={{ position: 'absolute', width: HANDLE, height: HANDLE, background: '#fff', border: '1.5px solid #3b82f6', borderRadius: 2, cursor: `${h}-resize`, ...pos(h) }}
                />
            ))}
            {selected && (
                <>
                    <div style={{ position: 'absolute', left: '50%', top: -22, width: 1.5, height: 16, background: '#3b82f6' }} />
                    <div
                        onPointerDown={(e) => startDrag(e, 'rotate')}
                        title="Rotate (Shift snaps to 15°)"
                        style={{ position: 'absolute', left: `calc(50% - 6px)`, top: -30, width: 12, height: 12, borderRadius: 999, background: '#3b82f6', border: '2px solid #fff', cursor: 'grab' }}
                    />
                </>
            )}
        </div>
    );
}

const round = (n) => Math.round(n * 10) / 10;

export function PageCanvas({
    doc, layout, scale, assetUrl, selection, editingBlockId, scrollTarget,
    onSelect, onStartEdit, onEditText, onStopEdit, onImageChange, onImageChangeEnd, onDropFiles, onDropImageData, onPageFocus,
    onBlockContextMenu, onReorderBlocks, children,
}) {
    const containerRef = useRef(null);
    const [hoverBlock, setHoverBlock] = useState(null);
    const [dragBlockId, setDragBlockId] = useState(null);
    const [dropBlockId, setDropBlockId] = useState(null);

    useEffect(() => {
        if (!scrollTarget || !containerRef.current) return;
        const pageIndex = scrollTarget.kind === 'block' ? layout.blockPages[scrollTarget.id] : scrollTarget.page;
        if (pageIndex == null) return;
        const el = containerRef.current.querySelector(`[data-page-wrapper="${pageIndex}"]`);
        if (!el) return;
        if (scrollTarget.kind === 'block') {
            const page = layout.pages[pageIndex];
            const rect = page.rects.find(r => r.blockId === scrollTarget.id);
            const container = containerRef.current;
            const top = el.offsetTop + (rect ? rect.y * scale : 0) - container.clientHeight / 3;
            container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        } else {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [scrollTarget]);

    const editingBlock = editingBlockId ? doc.blocks.find(b => b.id === editingBlockId) : null;

    const handleDrop = (e, page) => {
        const blockId = e.dataTransfer.getData('text/x-mokha-block');
        if (blockId && dropBlockId && onReorderBlocks) {
            e.preventDefault();
            const from = doc.blocks.findIndex((b) => b.id === blockId);
            const to = doc.blocks.findIndex((b) => b.id === dropBlockId);
            if (from >= 0 && to >= 0 && from !== to) onReorderBlocks(from, to);
            setDragBlockId(null);
            setDropBlockId(null);
            return;
        }
        const files = Array.from(e.dataTransfer.files || []).filter(f => f.type.startsWith('image/'));
        const data = e.dataTransfer.getData('application/x-mokha-image');
        if (!files.length && !data) return;
        e.preventDefault();
        const box = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - box.left) / scale;
        const y = (e.clientY - box.top) / scale;
        const contentIndex = page.kind === 'title' ? -1 : page.contentIndex;
        if (files.length) onDropFiles(files, contentIndex, x, y);
        else onDropImageData(data, contentIndex, x, y);
    };

    return (
        <div
            ref={containerRef}
            data-export-canvas="true"
            className="flex-1 overflow-auto bg-neutral-300 dark:bg-[#0b0d12] custom-scrollbar"
            onClick={() => onSelect(null)}
            data-export-canvas="true"
        >
            <div className="flex flex-col items-center gap-8 py-10 px-10 min-w-fit">
                {layout.pages.map(page => {
                    const editRect = editingBlock && layout.blockPages[editingBlock.id] === page.index && (() => {
                        const rects = page.rects.filter(r => r.blockId === editingBlock.id);
                        if (!rects.length) return null;
                        const top = Math.min(...rects.map(r => r.y));
                        const bottom = Math.max(...rects.map(r => r.y + r.height));
                        return { x: rects[0].x, y: top, width: rects[0].width, height: bottom - top };
                    })();
                    return (
                        <div key={page.index} data-page-wrapper={page.index} className="flex flex-col items-center gap-2" style={{ contentVisibility: 'auto', containIntrinsicSize: `${layout.width * scale}px ${layout.height * scale}px` }}>
                            <PageSheet
                                page={page}
                                layout={layout}
                                doc={doc}
                                scale={scale}
                                assetUrl={assetUrl}
                                hiddenBlockId={editRect ? editingBlock.id : null}
                                className="shadow-[0_10px_40px_rgba(0,0,0,0.35)] select-none"
                            >
                                <div
                                    className="absolute inset-0"
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        const moving = e.dataTransfer.types.includes('text/x-mokha-block');
                                        e.dataTransfer.dropEffect = moving ? 'move' : 'copy';
                                    }}
                                    onDrop={(e) => handleDrop(e, page)}
                                    onPointerDown={() => onPageFocus && onPageFocus(page)}
                                >
                                    {page.rects.map((r, i) => {
                                        const isSel = selection?.kind === 'block' && selection.id === r.blockId;
                                        const isHover = hoverBlock === r.blockId;
                                        const isDrop = dropBlockId === r.blockId && dragBlockId && dragBlockId !== r.blockId;
                                        return (
                                            <div
                                                key={`${r.blockId}-${i}`}
                                                data-block-rect={r.blockId}
                                                draggable={!!onReorderBlocks && !editingBlockId}
                                                onDragStart={(e) => {
                                                    if (!onReorderBlocks || editingBlockId) return;
                                                    e.dataTransfer.effectAllowed = 'move';
                                                    e.dataTransfer.setData('text/x-mokha-block', r.blockId);
                                                    setDragBlockId(r.blockId);
                                                    onSelect({ kind: 'block', id: r.blockId });
                                                }}
                                                onDragEnd={() => { setDragBlockId(null); setDropBlockId(null); }}
                                                onDragOver={(e) => {
                                                    if (!dragBlockId || dragBlockId === r.blockId) return;
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    setDropBlockId(r.blockId);
                                                }}
                                                onDrop={(e) => {
                                                    const blockId = e.dataTransfer.getData('text/x-mokha-block');
                                                    if (!blockId || !onReorderBlocks) return;
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    const from = doc.blocks.findIndex((b) => b.id === blockId);
                                                    const to = doc.blocks.findIndex((b) => b.id === r.blockId);
                                                    if (from >= 0 && to >= 0 && from !== to) onReorderBlocks(from, to);
                                                    setDragBlockId(null);
                                                    setDropBlockId(null);
                                                }}
                                                onMouseEnter={() => setHoverBlock(r.blockId)}
                                                onMouseLeave={() => setHoverBlock(h => (h === r.blockId ? null : h))}
                                                onClick={(e) => { e.stopPropagation(); onSelect({ kind: 'block', id: r.blockId }); }}
                                                onDoubleClick={(e) => { e.stopPropagation(); onStartEdit(r.blockId); }}
                                                onContextMenu={(e) => onBlockContextMenu && onBlockContextMenu(e, r.blockId)}
                                                title="Drag to reorder · double-click to edit · right-click for more"
                                                style={{
                                                    position: 'absolute',
                                                    left: (r.x - 1) * scale,
                                                    top: (r.y - 0.5) * scale,
                                                    width: (r.width + 2) * scale,
                                                    height: (r.height + 1) * scale,
                                                    cursor: onReorderBlocks ? 'grab' : 'text',
                                                    borderRadius: 3,
                                                    outline: isDrop ? '2px solid rgba(16,185,129,0.95)' : isSel ? '1.5px solid rgba(59,130,246,0.9)' : isHover ? '1px dashed rgba(59,130,246,0.6)' : undefined,
                                                    background: isDrop ? 'rgba(16,185,129,0.12)' : isSel ? 'rgba(59,130,246,0.05)' : undefined,
                                                    opacity: dragBlockId === r.blockId ? 0.45 : 1,
                                                    zIndex: 10,
                                                }}
                                            />
                                        );
                                    })}
                                    {page.images.map(placed => (
                                        <ImageOverlay
                                            key={placed.image.id}
                                            placed={placed}
                                            scale={scale}
                                            selected={selection?.kind === 'image' && selection.id === placed.image.id}
                                            onSelect={() => onSelect({ kind: 'image', id: placed.image.id })}
                                            onChange={(patch, key) => onImageChange(placed.image.id, patch, key)}
                                            onEnd={onImageChangeEnd}
                                        />
                                    ))}
                                    {editRect && (
                                        <InlineEditor
                                            block={editingBlock}
                                            doc={doc}
                                            rect={editRect}
                                            scale={scale}
                                            onChange={(text) => onEditText(editingBlock.id, text)}
                                            onDone={onStopEdit}
                                        />
                                    )}
                                </div>
                            </PageSheet>
                            <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-600 dark:text-neutral-500">
                                {page.kind === 'title' ? 'Title page' : `Page ${page.number} of ${layout.pages.filter(p => p.kind === 'content').length}`}
                            </div>
                        </div>
                    );
                })}
            </div>
            {children}
        </div>
    );
}
