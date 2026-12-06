"use client";

import type { ReactNode } from "react";

/** A labelled on/off row. */
export function ToggleRow({ label, hint, on, onChange, disabled }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="flex w-full items-center justify-between gap-4 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[color:var(--card-alt)] disabled:opacity-50"
    >
      <span className="min-w-0">
        <span className="block text-[13.5px] font-semibold text-[color:var(--fg)]">{label}</span>
        {hint && <span className="mt-0.5 block text-[12px] leading-snug text-[color:var(--subtle)]">{hint}</span>}
      </span>
      <span className="switch" data-on={on} aria-hidden="true" />
    </button>
  );
}

/** Two to four mutually exclusive choices. */
export function Segmented<T extends string>({ value, options, onChange, disabled, size = "md" }: { value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void; disabled?: boolean; size?: "sm" | "md" }) {
  const i = Math.max(0, options.findIndex((o) => o.id === value));
  return (
    <div className="segmented" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="radiogroup">
      <span className="segmented-thumb" style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${i * 100}%)` }} aria-hidden="true" />
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          data-active={o.id === value}
          disabled={disabled}
          onClick={() => onChange(o.id)}
          className={size === "sm" ? "!py-1.5 !text-[12px]" : ""}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Select<T extends string>({ value, options, onChange, disabled, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean; label: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as T)}
        className="mt-1.5 h-10 w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--card)] px-3 text-[13.5px] font-medium text-[color:var(--fg)] shadow-[var(--shadow-sm)] outline-none transition-colors hover:border-[color:var(--border-strong)] focus:border-[color:var(--fg)] disabled:opacity-50"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ProgressBar({ value, label, sub }: { value: number | null; label: string; sub?: string }) {
  return (
    <div className="w-full">
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="font-semibold text-[color:var(--fg)]">{label}</span>
        <span className="font-mono text-[12px] text-[color:var(--subtle)]">{value == null ? sub ?? "" : `${Math.round(value * 100)}%`}</span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[color:var(--card-alt)]">
        {value == null ? (
          <div className="h-full w-1/3 animate-indeterminate rounded-full bg-[color:var(--fg)]" />
        ) : (
          <div className="progress-stripes h-full rounded-full bg-[color:var(--fg)] transition-[width] duration-300" style={{ width: `${Math.max(2, value * 100)}%` }} />
        )}
      </div>
      {sub && value != null && <p className="mt-1.5 text-[12px] text-[color:var(--subtle)]">{sub}</p>}
    </div>
  );
}
