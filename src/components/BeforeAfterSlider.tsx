"use client";

import React, { useRef, useState } from "react";

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
}

export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = "Original",
  afterLabel = "Upscaled AI",
}: BeforeAfterSliderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(50);

  const updatePos = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.max(2, Math.min(98, pct)));
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={(e) => {
        if (e.buttons === 1) updatePos(e.clientX);
      }}
      onMouseDown={(e) => updatePos(e.clientX)}
      onTouchMove={(e) => {
        if (e.touches[0]) updatePos(e.touches[0].clientX);
      }}
      className="relative w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-950 select-none cursor-ew-resize"
      style={{ maxHeight: "540px" }}
    >
      {/* After image (full width base) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={afterSrc}
        alt="Upscaled result"
        className="block w-full max-h-[540px] object-contain mx-auto pointer-events-none"
      />

      {/* Before image clipped */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={beforeSrc}
          alt="Original image"
          className="block w-full h-full object-contain mx-auto"
        />
      </div>

      {/* Divider handle */}
      <div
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
