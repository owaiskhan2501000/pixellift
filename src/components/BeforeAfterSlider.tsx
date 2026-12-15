"use client";

import React, { useCallback, useRef, useState } from "react";

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
  /** width / height. Reserves the space before the image loads so the page does not jump. */
  aspect?: number | null;
  beforeAlt?: string;
  afterAlt?: string;
  /** Only the first sample on a page should be eager. */
  priority?: boolean;
  className?: string;
}

const STEP = 2;

export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = "Original",
  afterLabel = "Upscaled AI",
  aspect,
  beforeAlt = "Original image",
  afterAlt = "Upscaled result",
  priority = false,
  className = "",
}: BeforeAfterSliderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [pos, setPos] = useState(50);

  const updatePos = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.max(0, Math.min(100, pct)));
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    let next: number | null = null;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = pos - STEP * (e.shiftKey ? 5 : 1);
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") next = pos + STEP * (e.shiftKey ? 5 : 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = 100;
    else if (e.key === "PageDown") next = pos - 10;
    else if (e.key === "PageUp") next = pos + 10;
    if (next === null) return;
    e.preventDefault();
    setPos(Math.max(0, Math.min(100, next)));
  };

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={0}
      aria-label="Before and after comparison"
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      aria-valuetext={`${Math.round(pos)}% ${beforeLabel.toLowerCase()}, ${100 - Math.round(pos)}% ${afterLabel.toLowerCase()}`}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        draggingRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // not supported
        }
        updatePos(e.clientX);
      }}
      onPointerMove={(e) => {
        if (draggingRef.current) updatePos(e.clientX);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
      className={`relative w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-950 select-none cursor-ew-resize focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${className}`}
      style={{
        maxHeight: "540px",
        aspectRatio: aspect && aspect > 0 ? String(aspect) : undefined,
        touchAction: "pan-y",
      }}
    >
      {/* After image (full width base) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={afterSrc}
        alt={afterAlt}
        draggable={false}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className="block w-full h-full max-h-[540px] object-contain mx-auto pointer-events-none"
      />

      {/* Before image clipped */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={beforeSrc}
          alt={beforeAlt}
          draggable={false}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="block w-full h-full object-contain mx-auto"
          style={{ imageRendering: "auto" }}
        />
      </div>

      {/* Divider handle */}
      <div
        aria-hidden="true"
        className="absolute top-0 bottom-0 w-0.5 bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)] pointer-events-none"
        style={{ left: `${pos}%` }}
      >
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center shadow-lg border-2 border-white">
          &lt;&gt;
        </div>
      </div>

      {/* Labels */}
      <span className="absolute top-3 left-3 rounded-md bg-slate-950/80 px-2.5 py-1 text-xs font-semibold text-slate-200 border border-slate-700">
        {beforeLabel}
      </span>
      <span className="absolute top-3 right-3 rounded-md bg-emerald-500/90 px-2.5 py-1 text-xs font-semibold text-slate-950">
        {afterLabel}
      </span>
    </div>
  );
}
