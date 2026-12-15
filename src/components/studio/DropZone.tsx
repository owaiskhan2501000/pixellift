"use client";

import { useState } from "react";
import { Film, Image as ImageIcon } from "lucide-react";
import { ACCEPT_ATTR } from "@/lib/media";

interface Props {
  disabled: boolean;
  fileName: string | null;
  hint: string;
  onFiles: (files: File[]) => void;
}

export function DropZone({ disabled, fileName, hint, onFiles }: Props) {
  const [dragging, setDragging] = useState(false);
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (disabled) return;
        const files = Array.from(e.dataTransfer.files || []);
        if (files.length) onFiles(files);
      }}
      className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition focus-within:ring-2 focus-within:ring-cyan-400 focus-within:ring-offset-2 focus-within:ring-offset-slate-900 ${
        disabled ? "opacity-60 cursor-not-allowed border-slate-800 bg-slate-950/40" : "cursor-pointer"
      } ${dragging ? "border-cyan-400 bg-cyan-500/10" : "border-slate-700 bg-slate-950/60 hover:border-cyan-400/70"}`}
    >
      <div className="flex items-center gap-2 text-cyan-400 mb-3" aria-hidden="true">
        <ImageIcon className="w-7 h-7" />
        <Film className="w-7 h-7" />
      </div>
      <span className="text-sm font-medium text-white break-words max-w-full">{fileName ?? "Drag & drop or click to upload an image or video"}</span>
      <span className="mt-1 text-xs text-slate-400">{hint}</span>
      <input
        type="file"
        accept={ACCEPT_ATTR}
        multiple
        disabled={disabled}
        className="sr-only"
        aria-label="Choose an image or video to upscale"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
    </label>
  );
}
