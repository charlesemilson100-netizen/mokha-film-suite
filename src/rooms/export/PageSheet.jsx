import React from 'react';
import { fontCss, PT_PER_MM } from './model';
import {
    brandPageBackground,
    contentLogoRect,
    normalizeBrand,
    titleLogoRect,
} from './branding';

// One visual definition of a page, shared by the Studio canvas (px at a zoom
// scale) and the PDF export (static markup in mm/pt), so both look the same.

export function makeUnits(scale) {
    if (scale === 'print') {
        return { len: (mm) => `${round(mm)}mm`, pt: (p) => `${round(p)}pt` };
    }
    return { len: (mm) => `${round(mm * scale)}px`, pt: (p) => `${round((p / PT_PER_MM) * scale)}px` };
}

const round = (n) => Math.round(n * 1000) / 1000;

function lineStyle(line, u) {
    const s = line.style;
    const justify = s.align === 'justify' && !line.last;
    return {
        position: 'absolute',
        left: u.len(line.x),
        top: u.len(line.y),
        width: u.len(line.width),
        height: u.len(line.height),
        lineHeight: u.len(line.height),
        fontFamily: fontCss(s.fontFamily),
        fontSize: u.pt(s.fontSize),
        fontWeight: s.bold ? 700 : 400,
        fontStyle: s.italic ? 'italic' : 'normal',
        color: s.color || '#000',
        textAlign: justify ? 'justify' : (s.align === 'justify' ? 'left' : s.align || 'left'),
        textAlignLast: justify ? 'justify' : undefined,
        whiteSpace: 'pre',
        overflow: 'visible',
    };
}

function cropFrame(image) {
    const c = image.crop || {};
    const l = (c.left || 0) / 100;
    const r = (c.right || 0) / 100;
    const t = (c.top || 0) / 100;
    const b = (c.bottom || 0) / 100;
    const w = 1 / Math.max(0.05, 1 - l - r);
    const h = 1 / Math.max(0.05, 1 - t - b);
    return { width: `${w * 100}%`, height: `${h * 100}%`, left: `${-l * w * 100}%`, top: `${-t * h * 100}%` };
}

export function ImageFrame({ placed, u, src }) {
    const { image } = placed;
    const crop = cropFrame(image);
    return (
        <div
            data-image-id={image.id}
            style={{
                position: 'absolute',
                left: u.len(placed.x),
                top: u.len(placed.y),
                width: u.len(placed.w),
                height: u.len(placed.h),
                transform: image.rotation ? `rotate(${image.rotation}deg)` : undefined,
                transformOrigin: 'center center',
                opacity: image.opacity ?? 1,
                zIndex: 1 + (image.zIndex || 0),
            }}
        >
            <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', border: image.border ? `${u.len(0.35)} solid #111` : undefined, boxSizing: 'border-box', background: src ? undefined : '#e5e7eb' }}>
                {src && (
                    <img
                        src={src}
                        alt=""
                        draggable={false}
                        style={{ position: 'absolute', ...crop, objectFit: image.fit || 'cover', display: 'block', maxWidth: 'none' }}
                    />
                )}
            </div>
            {image.caption ? (
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: u.len(1.5), fontFamily: fontCss('Inter'), fontSize: u.pt(9), lineHeight: 1.3, color: '#374151', textAlign: 'center', whiteSpace: 'pre-wrap' }}>
                    {image.caption}
                </div>
            ) : null}
        </div>
    );
}

function marginText(doc, page, layout, u) {
    const items = [];
    const m = doc.page.margins;
    const base = { position: 'absolute', fontFamily: fontCss(doc.styles?.action?.fontFamily || 'Inter'), fontSize: u.pt(Math.min(10, doc.styles?.action?.fontSize || 10)), color: '#4b5563', whiteSpace: 'pre' };
    const headerY = Math.max(4, m.top / 2 - 2);
    const footerY = layout.height - Math.max(4, m.bottom / 2) - 2;
    if (page.kind === 'content' && doc.page.header?.show && doc.page.header.text) {
        items.push(<div key="h" style={{ ...base, left: u.len(m.left), top: u.len(headerY) }}>{doc.page.header.text}</div>);
    }
    if (page.kind === 'content' && doc.page.footer?.show && doc.page.footer.text) {
        items.push(<div key="f" style={{ ...base, left: u.len(m.left), top: u.len(footerY) }}>{doc.page.footer.text}</div>);
    }
    if (page.numberText) {
        const pos = doc.page.pageNumbers?.position || 'top-right';
        const [v, h] = pos.split('-');
        const style = { ...base, color: '#111', top: u.len(v === 'top' ? headerY : footerY) };
        if (h === 'left') style.left = u.len(m.left);
        else if (h === 'right') style.right = u.len(m.right);
        else { style.left = 0; style.right = 0; style.textAlign = 'center'; }
        items.push(<div key="n" style={style}>{page.numberText}</div>);
    }
    return items;
}

function BrandFrame({ brand, layout, u }) {
    const b = normalizeBrand(brand);
    if (!b.enabled || !b.frame.show) return null;
    const inset = b.frame.insetMm;
    const color = b.frame.color || '#111827';
    const outer = {
        position: 'absolute',
        left: u.len(inset),
        top: u.len(inset),
        width: u.len(layout.width - inset * 2),
        height: u.len(layout.height - inset * 2),
        boxSizing: 'border-box',
        pointerEvents: 'none',
        zIndex: 2,
    };
    if (b.frame.style === 'double') {
        return (
            <>
                <div data-brand-frame="outer" style={{ ...outer, border: `${u.len(0.6)} solid ${color}` }} />
                <div data-brand-frame="inner" style={{ ...outer, left: u.len(inset + 2), top: u.len(inset + 2), width: u.len(layout.width - (inset + 2) * 2), height: u.len(layout.height - (inset + 2) * 2), border: `${u.len(0.3)} solid ${color}` }} />
            </>
        );
    }
    const width = b.frame.style === 'bold' ? 1.2 : 0.45;
    return <div data-brand-frame="true" style={{ ...outer, border: `${u.len(width)} solid ${color}` }} />;
}

function BrandLogo({ rect, src, u }) {
    if (!rect || !src) return null;
    return (
        <div
            data-brand-logo="true"
            style={{
                position: 'absolute',
                left: u.len(rect.x),
                top: u.len(rect.y),
                width: u.len(rect.w),
                height: u.len(rect.h),
                zIndex: 3,
                overflow: 'hidden',
                borderRadius: u.len(1),
            }}
        >
            <img src={src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        </div>
    );
}

/**
 * @param scale  px per mm, or 'print' for physical units
 * @param assetUrl  (assetId) => url
 * @param hiddenBlockId  block whose lines are not drawn (being edited inline)
 */
export function PageSheet({ page, layout, doc, scale, assetUrl, hiddenBlockId, children, className, style }) {
    const u = makeUnits(scale);
    const brand = normalizeBrand(doc.brand);
    const background = brandPageBackground(brand, { pageKind: page.kind });
    const logoSrc = brand.logo.assetId && assetUrl ? assetUrl(brand.logo.assetId) : '';
    const logoRect = page.kind === 'title'
        ? (page.brandLogo || titleLogoRect(brand, layout.width, layout.height, brand.titleLayout))
        : contentLogoRect(brand, layout.width, layout.height, doc.page.margins);

    return (
        <div
            className={className}
            data-page-index={page.index}
            data-brand-template={brand.templateId}
            style={{
                position: 'relative',
                width: u.len(layout.width),
                height: u.len(layout.height),
                background,
                overflow: 'hidden',
                ...style,
            }}
        >
            <BrandFrame brand={brand} layout={layout} u={u} />
            <BrandLogo rect={logoRect} src={logoSrc} u={u} />
            {page.boxes.map((b, i) => (
                <div key={`b${i}`} style={{ position: 'absolute', left: u.len(b.x), top: u.len(b.y), width: u.len(b.width), height: u.len(b.height), background: b.style.highlight || 'transparent', border: b.style.boxed ? `${u.len(0.3)} solid #d1d5db` : undefined, borderRadius: u.len(1.2), boxSizing: 'border-box' }} />
            ))}
            {page.lines.map((line, i) => {
                if (hiddenBlockId && line.blockId === hiddenBlockId && !line.marker) return null;
                const s = line.style;
                const highlight = s.highlight && !s.boxed ? s.highlight : undefined;
                return (
                    <div key={`l${i}`} data-block-id={line.blockId} style={lineStyle(line, u)}>
                        <span style={{ background: highlight, textDecoration: s.underline ? 'underline' : undefined, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>{line.text || '\u200b'}</span>
                    </div>
                );
            })}
            {page.images.map(placed => (
                <ImageFrame key={placed.image.id} placed={placed} u={u} src={assetUrl ? assetUrl(placed.image.assetId) : ''} />
            ))}
            {marginText(doc, page, layout, u)}
            {children}
        </div>
    );
}
