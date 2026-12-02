import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { BLOCK_TYPES, FONT_FAMILIES, PAGE_SIZES, PRESETS, resolveStyle } from './model';
import { ColorField, IconToggle, NumberField, Row, Section, SelectField, Slider, TextField, Toggle } from './controls';
import {
    SCRIPT_COLOR_PALETTE,
    TYPE_COLOR_KEYS,
    TYPE_COLOR_LABELS,
    setCharacterColor,
    setHighlightEnabled,
    setLocationColor,
    setParentheticalPlacement,
    setTypeColor,
} from '../../core/scriptStyles';
import {
    BRAND_TEMPLATES,
    FRAME_STYLES,
    LOGO_PLACEMENTS,
    TITLE_LAYOUTS,
    normalizeBrand,
} from './branding';

const PAGE_NUMBER_POSITIONS = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'];

function Tabs({ tab, setTab, tabs }) {
    return (
        <div className="flex border-b border-white/5">
            {tabs.map(t => (
                <button key={t.id} disabled={t.disabled} onClick={() => setTab(t.id)} className={`flex-1 py-2.5 text-[10px] font-black uppercase tracking-widest ${tab === t.id ? 'text-primary border-b-2 border-primary' : 'text-neutral-500 hover:text-neutral-300 disabled:opacity-30 disabled:hover:text-neutral-500'}`}>
                    {t.label}
                </button>
            ))}
        </div>
    );
}

function LooksSection({ looks = [], onSave, onApply, onDelete }) {
    const [name, setName] = useState('');
    return (
        <Section title="My looks">
            <div className="text-[10px] text-neutral-500 leading-snug">Save the page setup and styles you like, then reuse them on any document. Your text and images are never touched.</div>
            <div className="flex gap-1.5">
                <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && onSave) { onSave(name); setName(''); } }} placeholder="Name this look" data-look-name="true" className="flex-1 min-w-0 bg-black/30 border border-white/10 rounded-md px-2 py-1 text-[11px] outline-none focus:border-primary/60" />
                <button onClick={() => { onSave(name); setName(''); }} data-look-save="true" className="px-2.5 py-1 rounded-md text-[10px] font-black bg-primary/20 text-primary border border-primary/50 hover:bg-primary/30">Save</button>
            </div>
            {looks.map(look => (
                <div key={look.id} data-look-item={look.id} className="flex items-center gap-1.5 rounded-md border border-white/10 px-2 py-1">
                    <span className="flex-1 truncate text-[11px] font-semibold text-neutral-200">{look.name}</span>
                    <button onClick={() => onApply(look)} data-look-apply="true" className="px-2 py-0.5 rounded text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/10">Apply</button>
                    <button onClick={() => onDelete(look.id)} title="Delete look" className="p-1 rounded text-neutral-500 hover:text-red-400"><Icon name="Trash2" size={11} /></button>
                </div>
            ))}
        </Section>
    );
}

function ScriptColorsSection({ doc, scriptStyles }) {
    const named = useMemo(() => {
        const characters = new Set();
        const locations = new Set();
        (doc.blocks || []).forEach((block) => {
            const text = String(block.text || '').trim();
            if (!text) return;
            if (block.type === 'character') characters.add(text.toUpperCase());
            if (block.type === 'sceneHeading') locations.add(text.toUpperCase());
        });
        Object.keys(scriptStyles?.characters || {}).forEach((n) => characters.add(n));
        Object.keys(scriptStyles?.locations || {}).forEach((n) => locations.add(n));
        return {
            characters: Array.from(characters).sort(),
            locations: Array.from(locations).sort(),
        };
    }, [doc.blocks, scriptStyles]);

    const swatch = (value, onPick) => (
        <div className="flex flex-wrap gap-1 flex-1">
            {SCRIPT_COLOR_PALETTE.map((c) => (
                <button
                    key={c}
                    type="button"
                    title={c}
                    onClick={() => onPick(c)}
                    className={`w-4 h-4 rounded-sm border ${value === c ? 'border-white scale-110' : 'border-white/20'}`}
                    style={{ background: c }}
                />
            ))}
            <input type="color" value={value || '#ffffff'} onChange={(e) => onPick(e.target.value)} className="w-5 h-4 rounded bg-transparent border border-white/10 cursor-pointer p-0" />
            {value ? <button type="button" onClick={() => onPick('')} className="text-[9px] text-neutral-500 hover:text-white px-1">Clear</button> : null}
        </div>
    );

    return (
        <Section title="Script colors" right={<Toggle checked={scriptStyles?.highlightEnabled !== false} onChange={(v) => setHighlightEnabled(v)} />}>
            <div className="text-[10px] text-neutral-500 leading-snug">Shared across Export Studio, Pro Script and Cinema tags. Turn off to show plain black text.</div>
            <Row label="Parenthetical">
                <div className="flex gap-1 flex-1">
                    {[['below', 'Below name'], ['beside', 'Beside name']].map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => setParentheticalPlacement(id)}
                            className={`flex-1 px-2 py-1 rounded-md text-[10px] font-bold border ${scriptStyles?.parentheticalPlacement === id ? 'bg-primary/20 border-primary/60 text-primary' : 'border-white/10 text-neutral-400'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </Row>
            {TYPE_COLOR_KEYS.map((type) => (
                <Row key={type} label={TYPE_COLOR_LABELS[type]}>
                    {swatch(scriptStyles?.typeColors?.[type] || '', (c) => setTypeColor(type, c))}
                </Row>
            ))}
            {named.characters.length > 0 && (
                <div className="space-y-1.5 pt-1">
                    <div className="text-[9px] font-black uppercase tracking-[0.18em] text-neutral-600">Characters in this doc</div>
                    {named.characters.map((name) => (
                        <Row key={name} label={name}>
                            {swatch(scriptStyles?.characters?.[name]?.color || '', (c) => setCharacterColor(name, c))}
                        </Row>
                    ))}
                </div>
            )}
            {named.locations.length > 0 && (
                <div className="space-y-1.5 pt-1">
                    <div className="text-[9px] font-black uppercase tracking-[0.18em] text-neutral-600">Locations in this doc</div>
                    {named.locations.map((name) => (
                        <Row key={name} label={name.length > 18 ? `${name.slice(0, 16)}…` : name}>
                            {swatch(scriptStyles?.locations?.[name]?.color || '', (c) => setLocationColor(name, c))}
                        </Row>
                    ))}
                </div>
            )}
        </Section>
    );
}

function BrandingSection({ doc, logoUrl, onApplyBrandTemplate, onPatchBrand, onUploadBrandLogo }) {
    const brand = normalizeBrand(doc.brand);
    const fileRef = useRef(null);
    return (
        <Section title="Branding" right={<Toggle checked={brand.enabled} onChange={(v) => onPatchBrand({ enabled: v })} />}>
            <div className="text-[10px] text-neutral-500 leading-snug">Page look for the canvas and PDF: background, frame, logo and first-page layout. Story text stays untouched.</div>
            <div className="grid grid-cols-1 gap-1.5" data-brand-templates="true">
                {BRAND_TEMPLATES.map((tpl) => (
                    <button
                        key={tpl.id}
                        type="button"
                        onClick={() => onApplyBrandTemplate(tpl.id)}
                        className={`flex items-center gap-2 px-2 py-1.5 rounded-md border text-left ${brand.templateId === tpl.id ? 'border-primary/60 bg-primary/10' : 'border-white/10 hover:bg-white/5'}`}
                    >
                        <span className="w-8 h-8 rounded overflow-hidden shrink-0 border border-white/10" style={{ background: `linear-gradient(135deg, ${tpl.swatch[0]}, ${tpl.swatch[1]})` }} />
                        <span className="min-w-0">
                            <span className="block text-[11px] font-bold text-neutral-100">{tpl.label}</span>
                            <span className="block text-[9px] text-neutral-500 truncate">{tpl.description}</span>
                        </span>
                    </button>
                ))}
            </div>
            <Row label="Background">
                <SelectField
                    value={brand.background.mode}
                    onChange={(v) => onPatchBrand({ background: { mode: v } })}
                    options={[{ value: 'none', label: 'None (white)' }, { value: 'solid', label: 'Solid color' }, { value: 'gradient', label: 'Gradient' }]}
                />
            </Row>
            {brand.background.mode !== 'none' && (
                <Row label="Color"><ColorField value={brand.background.color} onChange={(v) => onPatchBrand({ background: { color: v } })} /></Row>
            )}
            {brand.background.mode === 'gradient' && (
                <>
                    <Row label="Color 2"><ColorField value={brand.background.color2} onChange={(v) => onPatchBrand({ background: { color2: v } })} /></Row>
                    <Row label="Angle"><NumberField value={brand.background.angle} min={0} max={360} onChange={(v) => onPatchBrand({ background: { angle: v } })} suffix="°" /></Row>
                </>
            )}
            <Section title="Frame" right={<Toggle checked={brand.frame.show} onChange={(v) => onPatchBrand({ frame: { show: v } })} />}>
                {brand.frame.show && (
                    <>
                        <Row label="Style">
                            <SelectField
                                value={brand.frame.style}
                                onChange={(v) => onPatchBrand({ frame: { style: v } })}
                                options={FRAME_STYLES.map((s) => ({ value: s, label: s }))}
                            />
                        </Row>
                        <Row label="Color"><ColorField value={brand.frame.color} onChange={(v) => onPatchBrand({ frame: { color: v } })} /></Row>
                        <Row label="Inset"><NumberField value={brand.frame.insetMm} min={2} max={30} step={0.5} onChange={(v) => onPatchBrand({ frame: { insetMm: v } })} suffix="mm" /></Row>
                    </>
                )}
            </Section>
            <div className="text-[9px] font-black uppercase tracking-[0.18em] text-neutral-600 pt-1">Logo</div>
            <div className="flex items-center gap-2">
                {logoUrl
                    ? <img src={logoUrl} alt="" className="w-10 h-10 rounded-md object-cover border border-white/10" />
                    : <span className="w-10 h-10 rounded-md bg-white/5 border border-dashed border-white/15" />}
                <div className="flex flex-col gap-1">
                    <button type="button" onClick={() => fileRef.current?.click()} className="px-2 py-1 rounded-md text-[10px] font-bold border border-white/10 text-neutral-200 hover:bg-white/5">Upload logo</button>
                    {brand.logo.assetId && (
                        <button type="button" onClick={() => onPatchBrand({ logo: { assetId: null } })} className="px-2 py-1 rounded-md text-[10px] font-bold text-red-400 hover:bg-red-500/10">Clear</button>
                    )}
                </div>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onUploadBrandLogo(f); e.target.value = ''; }} />
            </div>
            <Toggle checked={brand.logo.showOnTitle} onChange={(v) => onPatchBrand({ logo: { showOnTitle: v } })} label="Show on title page" />
            <Toggle checked={brand.logo.showOnPages} onChange={(v) => onPatchBrand({ logo: { showOnPages: v } })} label="Show on every story page" />
            <Row label="Placement">
                <SelectField
                    value={brand.logo.placement}
                    onChange={(v) => onPatchBrand({ logo: { placement: v } })}
                    options={LOGO_PLACEMENTS.map((p) => ({ value: p, label: p.replace(/-/g, ' ') }))}
                />
            </Row>
            <Row label="Size">
                <div className="flex gap-1 flex-1">
                    {['S', 'M', 'L'].map((s) => (
                        <button
                            key={s}
                            type="button"
                            onClick={() => onPatchBrand({ logo: { size: s } })}
                            className={`flex-1 py-1 rounded-md text-[10px] font-black border ${brand.logo.size === s ? 'bg-primary/20 border-primary/60 text-primary' : 'border-white/10 text-neutral-400'}`}
                        >
                            {s}
                        </button>
                    ))}
                </div>
            </Row>
            <Row label="Title layout">
                <SelectField
                    value={brand.titleLayout}
                    onChange={(v) => onPatchBrand({ titleLayout: v })}
                    options={TITLE_LAYOUTS.map((l) => ({ value: l, label: l === 'logoTop' ? 'Logo on top' : l }))}
                />
            </Row>
        </Section>
    );
}

function PageTab({ doc, onDoc, onApplyPreset, contentPageCount, stats, looks, onSaveLook, onApplyLook, onDeleteLook, onCreditFooter, defaultAuthor, onDefaultAuthor, scriptStyles, logoUrl, onApplyBrandTemplate, onPatchBrand, onUploadBrandLogo }) {
    const page = doc.page;
    const setPage = (patch, coalesce) => onDoc(d => ({ ...d, page: { ...d.page, ...patch } }), coalesce);
    const setMargin = (side, v) => onDoc(d => ({ ...d, page: { ...d.page, margins: { ...d.page.margins, [side]: v } } }), `margin-${side}`);
    const setNumbers = (patch) => setPage({ pageNumbers: { ...page.pageNumbers, ...patch } }, 'page-numbers');
    const setTitle = (patch) => onDoc(d => ({ ...d, titlePage: { ...d.titlePage, ...patch } }), 'title-page');
    return (
        <>
            <Section title="Document">
                <Row label="Name"><TextField value={doc.title} onChange={(v) => onDoc(d => ({ ...d, title: v }), 'doc-title')} /></Row>
                <Row label="Preset">
                    <SelectField value={doc.presetId} onChange={onApplyPreset} options={Object.values(PRESETS).map(p => ({ value: p.id, label: p.label }))} />
                </Row>
                <div className="text-[10px] text-neutral-500 leading-snug">{PRESETS[doc.presetId]?.description} Changing preset restyles everything but keeps your content, images and per-block overrides.</div>
            </Section>
            <LooksSection looks={looks} onSave={onSaveLook} onApply={onApplyLook} onDelete={onDeleteLook} />
            {onPatchBrand && (
                <BrandingSection
                    doc={doc}
                    logoUrl={logoUrl}
                    onApplyBrandTemplate={onApplyBrandTemplate}
                    onPatchBrand={onPatchBrand}
                    onUploadBrandLogo={onUploadBrandLogo}
                />
            )}
            {scriptStyles && <ScriptColorsSection doc={doc} scriptStyles={scriptStyles} />}
            <Section title="Paper">
                <Row label="Size">
                    <SelectField value={page.size} onChange={(v) => setPage({ size: v, width: page.width || 210, height: page.height || 297 })} options={[...Object.entries(PAGE_SIZES).map(([id, s]) => ({ value: id, label: `${s.label} (${s.width}×${s.height})` })), { value: 'Custom', label: 'Custom…' }]} />
                </Row>
                {page.size === 'Custom' && (
                    <Row label="W × H">
                        <NumberField value={page.width} min={50} max={1000} onChange={(v) => setPage({ width: v }, 'page-w')} suffix="mm" />
                        <NumberField value={page.height} min={50} max={1000} onChange={(v) => setPage({ height: v }, 'page-h')} suffix="mm" />
                    </Row>
                )}
                <Row label="Orientation">
                    <div className="flex gap-1">
                        {['portrait', 'landscape'].map(o => (
                            <button key={o} onClick={() => setPage({ orientation: o })} className={`px-2.5 py-1 rounded-md text-[10px] font-bold capitalize border ${page.orientation === o ? 'bg-primary/20 border-primary/60 text-primary' : 'border-white/10 text-neutral-400'}`}>{o}</button>
                        ))}
                    </div>
                </Row>
            </Section>
            <Section title="Margins">
                <div className="grid grid-cols-2 gap-2">
                    {['top', 'bottom', 'left', 'right'].map(side => (
                        <Row key={side} compact label={side[0].toUpperCase() + side.slice(1)}>
                            <NumberField value={page.margins[side]} min={0} max={100} step={0.5} onChange={(v) => setMargin(side, v)} suffix="mm" />
                        </Row>
                    ))}
                </div>
            </Section>
            <Section title="Page numbers" right={<Toggle checked={!!page.pageNumbers?.show} onChange={(v) => setNumbers({ show: v })} />}>
                {page.pageNumbers?.show && (
                    <>
                        <Row label="Position"><SelectField value={page.pageNumbers.position} onChange={(v) => setNumbers({ position: v })} options={PAGE_NUMBER_POSITIONS.map(p => ({ value: p, label: p.replace('-', ' ') }))} /></Row>
                        <Row label="Format"><TextField value={page.pageNumbers.format} onChange={(v) => setNumbers({ format: v })} placeholder="{n} of {total}" /></Row>
                        <Toggle checked={!!page.pageNumbers.skipFirst} onChange={(v) => setNumbers({ skipFirst: v })} label="No number on the first page" />
                    </>
                )}
            </Section>
            <Section title="Header & footer">
                <Toggle checked={!!page.header?.show} onChange={(v) => setPage({ header: { ...page.header, show: v } })} label="Header" />
                {page.header?.show && <TextField value={page.header.text} onChange={(v) => setPage({ header: { ...page.header, text: v } }, 'header')} placeholder="e.g. NIGHT RUN — Blue Draft" />}
                <Toggle checked={!!page.footer?.show} onChange={(v) => setPage({ footer: { ...page.footer, show: v } })} label="Footer" />
                {page.footer?.show && <TextField value={page.footer.text} onChange={(v) => setPage({ footer: { ...page.footer, text: v } }, 'footer')} placeholder="e.g. © 2026 Mokha Films — Confidential" />}
                {onCreditFooter && <button onClick={onCreditFooter} data-credit-footer="true" className="self-start px-2.5 py-1 rounded-md text-[10px] font-bold border border-white/10 text-neutral-300 hover:bg-white/10">Add “Made with MOKHA · Charles Emilson”</button>}
            </Section>
            <Section title="Screenplay rules" right={<Toggle checked={!!page.screenplayRules} onChange={(v) => setPage({ screenplayRules: v })} />}>
                <div className="text-[10px] text-neutral-500 leading-snug">Keeps character cues with their dialogue and splits long speeches with (MORE) / (CONT'D).</div>
            </Section>
            <Section title="Title page" right={<Toggle checked={!!doc.titlePage?.show} onChange={(v) => setTitle({ show: v })} />}>
                {doc.titlePage?.show && (
                    <>
                        <Row label="Title"><TextField value={doc.titlePage.title} onChange={(v) => setTitle({ title: v })} /></Row>
                        <Row label="Credit"><TextField value={doc.titlePage.credit} onChange={(v) => setTitle({ credit: v })} /></Row>
                        <Row label="Author"><TextField value={doc.titlePage.author} onChange={(v) => setTitle({ author: v })} /></Row>
                        <Row label="Draft"><TextField value={doc.titlePage.draft} onChange={(v) => setTitle({ draft: v })} placeholder="First Draft — Nov 2026" /></Row>
                        <Row label="Contact"><TextField multiline rows={3} value={doc.titlePage.contact} onChange={(v) => setTitle({ contact: v })} placeholder={'Name\nemail@example.com'} /></Row>
                    </>
                )}
            </Section>
            <Section title="New documents">
                <Row label="Author"><TextField value={defaultAuthor || ''} onChange={(v) => onDefaultAuthor && onDefaultAuthor(v)} placeholder="Pre-filled on every new title page" /></Row>
            </Section>
            <div className="px-3 py-3 text-[10px] text-neutral-500 leading-relaxed" data-export-stats="true">
                {contentPageCount} page{contentPageCount === 1 ? '' : 's'}{doc.titlePage?.show ? ' + title page' : ''}
                {stats && <> · {stats.words.toLocaleString()} words · about {stats.readMinutes} min read{stats.screenMinutes ? ` · about ${stats.screenMinutes} min on screen` : ''}</>}
            </div>
        </>
    );
}

function StyleEditor({ style, onChange, coalescePrefix }) {
    const set = (patch, key) => onChange(patch, key ? `${coalescePrefix}-${key}` : null);
    return (
        <>
            <Row label="Font">
                <SelectField value={style.fontFamily} onChange={(v) => set({ fontFamily: v })} options={FONT_FAMILIES.map(f => ({ value: f.id, label: f.id }))} />
            </Row>
            <Row label="Size">
                <NumberField value={style.fontSize} min={5} max={96} step={0.5} onChange={(v) => set({ fontSize: v }, 'size')} suffix="pt" />
                <NumberField value={style.lineHeight} min={0.8} max={3} step={0.05} precision={2} onChange={(v) => set({ lineHeight: v }, 'lh')} suffix="×" />
            </Row>
            <div className="flex items-center gap-1 pl-[88px] flex-wrap">
                <IconToggle title="Bold" active={style.bold} onClick={() => set({ bold: !style.bold })}><Icon name="Bold" size={12} /></IconToggle>
                <IconToggle title="Italic" active={style.italic} onClick={() => set({ italic: !style.italic })}><Icon name="Italic" size={12} /></IconToggle>
                <IconToggle title="Underline" active={style.underline} onClick={() => set({ underline: !style.underline })}><Icon name="Underline" size={12} /></IconToggle>
                <IconToggle title="UPPERCASE" active={style.uppercase} onClick={() => set({ uppercase: !style.uppercase })}><span className="text-[10px] font-black px-0.5">AA</span></IconToggle>
                <span className="w-2" />
                {[['left', 'AlignLeft'], ['center', 'AlignCenter'], ['right', 'AlignRight'], ['justify', 'AlignJustify']].map(([a, icon]) => (
                    <IconToggle key={a} title={`Align ${a}`} active={style.align === a} onClick={() => set({ align: a })}><Icon name={icon} size={12} /></IconToggle>
                ))}
            </div>
            <Row label="Color"><ColorField value={style.color} onChange={(v) => set({ color: v }, 'color')} /></Row>
            <Row label="Highlight"><ColorField value={style.highlight} allowNone onChange={(v) => set({ highlight: v }, 'hl')} /></Row>
            <Row label="Indent L/R">
                <NumberField value={style.indentLeft} min={0} max={200} step={0.5} onChange={(v) => set({ indentLeft: v }, 'il')} suffix="mm" />
                <NumberField value={style.indentRight} min={0} max={200} step={0.5} onChange={(v) => set({ indentRight: v }, 'ir')} suffix="mm" />
            </Row>
            <Row label="Space ↑/↓">
                <NumberField value={style.spaceBefore} min={0} max={200} onChange={(v) => set({ spaceBefore: v }, 'sb')} suffix="pt" />
                <NumberField value={style.spaceAfter} min={0} max={200} onChange={(v) => set({ spaceAfter: v }, 'sa')} suffix="pt" />
            </Row>
            <Toggle checked={!!style.boxed} onChange={(v) => set({ boxed: v })} label="Draw as a box" />
        </>
    );
}

function BlockTab({ doc, block, onDoc, onEditText, onUnlink, describeRef, scriptStyles }) {
    const [scope, setScope] = useState('block');
    const style = resolveStyle(doc, block, scriptStyles);
    const typeStyle = resolveStyle(doc, { type: block.type }, scriptStyles);
    const hasOverrides = block.overrides && Object.keys(block.overrides).length > 0;

    const changeStyle = (patch, coalesce) => {
        if (scope === 'type') {
            onDoc(d => ({ ...d, styles: { ...d.styles, [block.type]: { ...d.styles[block.type], ...patch } } }), coalesce);
        } else {
            onDoc(d => ({ ...d, blocks: d.blocks.map(b => (b.id === block.id ? { ...b, overrides: { ...(b.overrides || {}), ...patch } } : b)) }), coalesce);
        }
    };

    return (
        <>
            <Section title="Content" right={block.sourceRef && !block.missing ? <span className="text-[9px] font-bold text-emerald-400 flex items-center gap-1"><Icon name={block.readOnly ? 'Lock' : 'Link'} size={10} />{block.readOnly ? 'Derived' : 'Linked'}</span> : null}>
                <Row label="Type">
                    <SelectField value={block.type} onChange={(v) => onDoc(d => ({ ...d, blocks: d.blocks.map(b => (b.id === block.id ? { ...b, type: v } : b)) }))} options={Object.entries(BLOCK_TYPES).map(([id, t]) => ({ value: id, label: t.label }))} />
                </Row>
                {block.type !== 'pageBreak' && (
                    <textarea
                        value={block.text || ''}
                        readOnly={block.readOnly}
                        onChange={(e) => onEditText(block.id, e.target.value)}
                        rows={Math.min(12, Math.max(3, Math.ceil((block.text || '').length / 38)))}
                        className="w-full bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-[12px] leading-relaxed text-neutral-100 outline-none focus:border-primary resize-y read-only:opacity-60"
                        data-export-block-text="true"
                    />
                )}
                {block.sourceRef && (
                    <div className="text-[10px] text-neutral-500 leading-snug">
                        {block.missing ? 'This element was removed in the editor. Text is kept here; delete it if no longer needed.' : block.readOnly ? 'Generated from shot settings. Change camera/lens in the editor.' : `Edits here update ${describeRef(block.sourceRef)} in the editor, and editor changes flow back here.`}
                    </div>
                )}
                {block.sourceRef && !block.missing && (
                    <button onClick={() => onUnlink(block.id)} className="text-[10px] text-neutral-400 hover:text-white flex items-center gap-1"><Icon name="Unlink" size={11} />Unlink (keep as free text)</button>
                )}
            </Section>
            <Section title="Style" right={hasOverrides && scope === 'block' ? <button onClick={() => onDoc(d => ({ ...d, blocks: d.blocks.map(b => (b.id === block.id ? { ...b, overrides: null } : b)) }))} className="text-[9px] font-bold text-neutral-400 hover:text-white">Reset</button> : null}>
                <div className="flex rounded-md overflow-hidden border border-white/10 text-[10px] font-bold">
                    <button onClick={() => setScope('block')} className={`flex-1 py-1.5 ${scope === 'block' ? 'bg-primary/20 text-primary' : 'text-neutral-400'}`}>This block</button>
                    <button onClick={() => setScope('type')} className={`flex-1 py-1.5 ${scope === 'type' ? 'bg-primary/20 text-primary' : 'text-neutral-400'}`}>All {BLOCK_TYPES[block.type]?.label || block.type}</button>
                </div>
                <StyleEditor style={scope === 'type' ? typeStyle : style} onChange={changeStyle} coalescePrefix={`${scope}-${scope === 'type' ? block.type : block.id}`} />
            </Section>
        </>
    );
}

function ImageTab({ doc, image, onImage, onDeleteImage, onDuplicateImage, onReplaceImage, onArrange, contentPageCount, selectionBlockId }) {
    const fileRef = useRef(null);
    const [lockAspect, setLockAspect] = useState(true);
    const set = (patch, key) => onImage(image.id, patch, key ? `img-${key}-${image.id}` : null);
    const setSize = (dim, v) => {
        if (!lockAspect) return set({ [dim]: v }, dim);
        const ratio = image.w / image.h;
        return set(dim === 'w' ? { w: v, h: Math.round((v / ratio) * 10) / 10 } : { h: v, w: Math.round(v * ratio * 10) / 10 }, 'size');
    };
    const crop = image.crop || { top: 0, right: 0, bottom: 0, left: 0 };
    const pageOptions = [{ value: '-1', label: 'Title page' }, ...Array.from({ length: Math.max(contentPageCount, (image.page ?? 0) + 1) + 1 }, (_, i) => ({ value: String(i), label: `Page ${i + 1}` }))];

    return (
        <>
            <Section title="Placement">
                <div className="flex rounded-md overflow-hidden border border-white/10 text-[10px] font-bold">
                    <button onClick={() => set({ anchor: 'free' })} className={`flex-1 py-1.5 ${image.anchor !== 'inline' ? 'bg-primary/20 text-primary' : 'text-neutral-400'}`}>Free on page</button>
                    <button onClick={() => set({ anchor: 'inline', afterBlockId: image.afterBlockId || selectionBlockId || doc.blocks[doc.blocks.length - 1]?.id || null, x: 0 })} className={`flex-1 py-1.5 ${image.anchor === 'inline' ? 'bg-primary/20 text-primary' : 'text-neutral-400'}`}>In text flow</button>
                </div>
                {image.anchor === 'inline' ? (
                    <Row label="After">
                        <SelectField value={image.afterBlockId || ''} onChange={(v) => set({ afterBlockId: v || null })} options={[{ value: '', label: '— start of document —' }, ...doc.blocks.filter(b => b.type !== 'pageBreak').map(b => ({ value: b.id, label: `${BLOCK_TYPES[b.type]?.label}: ${(b.text || '').slice(0, 40)}` }))]} />
                    </Row>
                ) : (
                    <>
                        <Row label="Page"><SelectField value={String(image.page ?? 0)} onChange={(v) => set({ page: Number(v) })} options={pageOptions} /></Row>
                        <Toggle checked={image.wrap === 'block'} onChange={(v) => set({ wrap: v ? 'block' : 'none' })} label="Push text out of the way" />
                    </>
                )}
                <Row label="X / Y">
                    <NumberField value={image.x} step={0.5} onChange={(v) => set({ x: v }, 'x')} suffix="mm" />
                    {image.anchor !== 'inline' && <NumberField value={image.y} step={0.5} onChange={(v) => set({ y: v }, 'y')} suffix="mm" />}
                </Row>
                <Row label="W / H">
                    <NumberField value={image.w} min={5} step={0.5} onChange={(v) => setSize('w', v)} suffix="mm" />
                    <NumberField value={image.h} min={5} step={0.5} onChange={(v) => setSize('h', v)} suffix="mm" />
                </Row>
                <Toggle checked={lockAspect} onChange={setLockAspect} label="Lock proportions" />
                <Row label="Rotate"><Slider value={image.rotation || 0} min={-180} max={180} onChange={(v) => set({ rotation: v }, 'rot')} suffix="°" /></Row>
            </Section>
            <Section title="Crop & fit" right={<button onClick={() => set({ crop: { top: 0, right: 0, bottom: 0, left: 0 } })} className="text-[9px] font-bold text-neutral-400 hover:text-white">Reset</button>}>
                {['top', 'bottom', 'left', 'right'].map(side => (
                    <Row key={side} label={`Crop ${side}`}><Slider value={crop[side] || 0} min={0} max={45} onChange={(v) => set({ crop: { ...crop, [side]: v } }, `crop-${side}`)} suffix="%" /></Row>
                ))}
                <Row label="Fit"><SelectField value={image.fit || 'cover'} onChange={(v) => set({ fit: v })} options={[{ value: 'cover', label: 'Fill frame (crop)' }, { value: 'contain', label: 'Fit inside frame' }, { value: 'fill', label: 'Stretch' }]} /></Row>
                <Row label="Opacity"><Slider value={Math.round((image.opacity ?? 1) * 100)} min={5} max={100} onChange={(v) => set({ opacity: v / 100 }, 'opacity')} suffix="%" /></Row>
                <Toggle checked={!!image.border} onChange={(v) => set({ border: v })} label="Thin border" />
            </Section>
            <Section title="Caption">
                <TextField multiline rows={2} value={image.caption} onChange={(v) => set({ caption: v }, 'caption')} placeholder="Shot 4 — the reveal" />
            </Section>
            <Section title="Arrange">
                <div className="grid grid-cols-2 gap-1.5">
                    <button onClick={() => onArrange(image.id, 1)} className="px-2 py-1.5 rounded-md border border-white/10 text-[10px] text-neutral-300 hover:bg-white/5">Bring forward</button>
                    <button onClick={() => onArrange(image.id, -1)} className="px-2 py-1.5 rounded-md border border-white/10 text-[10px] text-neutral-300 hover:bg-white/5">Send backward</button>
                    <button onClick={() => fileRef.current?.click()} className="px-2 py-1.5 rounded-md border border-white/10 text-[10px] text-neutral-300 hover:bg-white/5 flex items-center justify-center gap-1"><Icon name="RefreshCw" size={10} />Replace</button>
                    <button onClick={() => onDuplicateImage(image.id)} className="px-2 py-1.5 rounded-md border border-white/10 text-[10px] text-neutral-300 hover:bg-white/5 flex items-center justify-center gap-1"><Icon name="Copy" size={10} />Duplicate</button>
                    <button onClick={() => onDeleteImage(image.id)} className="col-span-2 px-2 py-1.5 rounded-md border border-red-500/30 text-[10px] text-red-400 hover:bg-red-500/10 flex items-center justify-center gap-1"><Icon name="Trash2" size={10} />Delete image</button>
                </div>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onReplaceImage(image.id, f); e.target.value = ''; }} />
            </Section>
        </>
    );
}

export function Inspector(props) {
    const { doc, selection } = props;
    const block = selection?.kind === 'block' ? doc.blocks.find(b => b.id === selection.id) : null;
    const image = selection?.kind === 'image' ? doc.images.find(i => i.id === selection.id) : null;
    const [tab, setTab] = useState('page');
    useEffect(() => {
        if (block) setTab('block');
        else if (image) setTab('image');
        else setTab('page');
    }, [block?.id, image?.id]);

    return (
        <div className="flex flex-col h-full min-h-0">
            <Tabs tab={tab} setTab={setTab} tabs={[{ id: 'page', label: 'Page' }, { id: 'block', label: 'Text', disabled: !block }, { id: 'image', label: 'Image', disabled: !image }]} />
            <div className="flex-1 overflow-y-auto custom-scrollbar" data-export-inspector="true">
                {tab === 'page' && <PageTab {...props} />}
                {tab === 'block' && block && <BlockTab {...props} block={block} />}
                {tab === 'image' && image && <ImageTab {...props} image={image} selectionBlockId={null} />}
            </div>
        </div>
    );
}
