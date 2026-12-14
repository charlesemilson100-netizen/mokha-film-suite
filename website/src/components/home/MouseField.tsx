"use client";

import { useEffect, useRef } from "react";

/** Subtle COD-style light orb that follows the cursor on the homepage hero. */
export function MouseField() {
  const orbRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const orb = orbRef.current;
    if (!orb) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      orb.style.opacity = "0";
      return;
    }

    let x = window.innerWidth * 0.5;
    let y = window.innerHeight * 0.35;
    let tx = x;
    let ty = y;
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
    };

    const tick = () => {
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      orb.style.left = `${x}px`;
      orb.style.top = `${y}px`;
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="mouse-field" aria-hidden>
      <div ref={orbRef} className="mouse-orb" />
    </div>
  );
}
