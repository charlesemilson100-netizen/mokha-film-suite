"use client";

import { useCallback, useRef, useState } from "react";

type Props = {
  beforeImage: string;
  afterImage: string;
  title: string;
  description?: string;
  isPlaceholder?: boolean;
};

export function BeforeAfterSlider({
  beforeImage,
  afterImage,
  title,
  description,
  isPlaceholder,
}: Props) {
  const [pos, setPos] = useState(50);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const next = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.min(98, Math.max(2, next)));
  }, []);

  return (
    <div>
      <h3 className="font-display uppercase tracking-wide text-champagne text-sm">{title}</h3>
      {description ? <p className="text-sm text-soft-gray mt-1">{description}</p> : null}
      <div
        ref={trackRef}
        className="relative mt-4 aspect-video overflow-hidden rounded-lg border border-border select-none touch-none cursor-ew-resize bg-black"
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!dragging.current) return;
          updateFromClientX(e.clientX);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
        role="slider"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        aria-label="Before and after comparison"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setPos((p) => Math.max(2, p - 3));
          if (e.key === "ArrowRight") setPos((p) => Math.min(98, p + 3));
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={afterImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={beforeImage}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        />
        <div
          className="absolute inset-y-0 w-0.5 bg-warm-white shadow-[0_0_12px_rgba(0,0,0,0.6)]"
          style={{ left: `${pos}%` }}
        >
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-10 w-10 rounded-full border border-warm-white/80 bg-black/70 flex items-center justify-center text-[10px] tracking-wider">
            ↔
          </span>
        </div>
        <span className="absolute top-3 left-3 btn-admin-danger pointer-events-none">Before</span>
        <span className="absolute top-3 right-3 btn-admin pointer-events-none">After</span>
      </div>
      {isPlaceholder ? (
        <p className="text-[10px] uppercase tracking-wider text-soft-gray mt-2">
          Temporary placeholder — replace with your real before/after in admin
        </p>
      ) : null}
    </div>
  );
}
