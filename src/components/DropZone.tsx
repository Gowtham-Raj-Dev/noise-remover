"use client";

import { useRef, useState, type ReactNode } from "react";
import { UploadCloud } from "lucide-react";

type Props = {
  onFiles: (files: File[]) => void;
  accept: string;
  multiple?: boolean;
  title: string;
  subtitle: string;
  formats: string;
  children?: ReactNode;
};

export function DropZone({ onFiles, accept, multiple, title, subtitle, formats, children }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  return (
    <div
      className="dropzone relative flex min-h-[300px] flex-col items-center justify-center rounded-[22px] px-6 py-12 text-center transition-shadow sm:min-h-[340px]"
      data-drag={drag}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const files = [...e.dataTransfer.files];
        if (files.length) onFiles(multiple ? files : files.slice(0, 1));
      }}
    >
      <div className="dropzone-dash" />
      <div className="relative flex flex-col items-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[color:var(--fg)] text-white shadow-[var(--shadow-lg)] animate-float">
          <UploadCloud className="h-7 w-7" />
        </span>
        <h2 className="mt-6 font-display text-[22px] font-bold tracking-tight text-[color:var(--fg)] sm:text-[26px]">{title}</h2>
        <p className="mt-2 max-w-md text-[14px] leading-relaxed text-[color:var(--muted)]">{subtitle}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button type="button" className="btn btn-primary h-12 px-6 text-[15px]" onClick={() => input.current?.click()}>
            <UploadCloud className="h-4 w-4" /> Choose {multiple ? "files" : "a file"}
          </button>
          {children}
        </div>
        <p className="mt-5 text-[12px] text-[color:var(--subtle)]">{formats}</p>
      </div>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );
}
