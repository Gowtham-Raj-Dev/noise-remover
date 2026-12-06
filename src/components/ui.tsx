"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Info } from "lucide-react";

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

export type Option<T extends string> = { id: T; label: string; hint?: string };

type Pos = { left: number; width: number; top?: number; bottom?: number; maxH: number };

/**
 * Custom dropdown: styled list with hints and a check on the chosen item, full keyboard support
 * (arrows, Home/End, Enter, Esc, type-ahead). The list is portalled to <body> so panels with
 * overflow:hidden never clip it, and it opens upwards when there's no room below.
 */
export function Select<T extends string>({
  value,
  options,
  onChange,
  disabled,
  label,
  size = "md",
}: {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  disabled?: boolean;
  label?: string;
  size?: "sm" | "md";
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<Pos | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const id = useId();
  const cur = options.find((o) => o.id === value) ?? options[0];

  const place = useCallback(() => {
    const b = btn.current;
    if (!b) return;
    const r = b.getBoundingClientRect();
    const rowH = options.some((o) => o.hint) ? 52 : 40;
    const want = Math.min(340, options.length * rowH + 12);
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < want && above > below;
    const width = Math.max(r.width, 180);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    setPos(up ? { left, width, bottom: window.innerHeight - r.top + 6, maxH: Math.min(340, above) } : { left, width, top: r.bottom + 6, maxH: Math.min(340, Math.max(140, below)) });
  }, [options]);

  const openList = () => {
    if (disabled) return;
    setActive(Math.max(0, options.findIndex((o) => o.id === value)));
    place();
    setOpen(true);
  };
  const close = (focus = true) => {
    setOpen(false);
    if (focus) btn.current?.focus();
  };
  const choose = (i: number) => {
    const o = options[i];
    if (o) onChange(o.id);
    close();
  };

  useLayoutEffect(() => {
    if (!open) return;
    const onScroll = (e: Event) => {
      if (list.current && e.target instanceof Node && list.current.contains(e.target)) return;
      place();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (btn.current?.contains(t) || list.current?.contains(t)) return;
      setOpen(false);
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const onKey = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "ArrowDown") (e.preventDefault(), setActive((a) => Math.min(options.length - 1, a + 1)));
    else if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => Math.max(0, a - 1)));
    else if (e.key === "Home") (e.preventDefault(), setActive(0));
    else if (e.key === "End") (e.preventDefault(), setActive(options.length - 1));
    else if (e.key === "Enter" || e.key === " ") (e.preventDefault(), choose(active));
    else if (e.key === "Escape") (e.preventDefault(), close());
    else if (e.key === "Tab") setOpen(false);
    else if (e.key.length === 1) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    }
  };

  const h = size === "sm" ? "h-9 text-[13px]" : "h-10 text-[13.5px]";

  return (
    <div className="block min-w-0">
      {label && (
        <span className="label block" id={`${id}-l`}>
          {label}
        </span>
      )}
      <button
        ref={btn}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-labelledby={label ? `${id}-l ${id}-v` : undefined}
        aria-activedescendant={open ? `${id}-o${active}` : undefined}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKey}
        className={`group flex w-full items-center justify-between gap-2 rounded-xl border bg-[color:var(--card)] px-3 text-left font-medium text-[color:var(--fg)] shadow-[var(--shadow-sm)] outline-none transition-all ${h} ${label ? "mt-1.5" : ""} ${
          open ? "border-[color:var(--fg)] ring-4 ring-black/5" : "border-[color:var(--border)] hover:border-[color:var(--border-strong)]"
        } disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <span id={`${id}-v`} className="truncate">
          {cur?.label}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[color:var(--subtle)] transition-transform duration-200 ${open ? "rotate-180 text-[color:var(--fg)]" : ""}`} />
      </button>
      {open &&
        pos &&
        createPortal(
          <ul
            ref={list}
            id={`${id}-list`}
            role="listbox"
            aria-labelledby={label ? `${id}-l` : undefined}
            className="animate-pop fixed z-[200] overflow-auto rounded-2xl border border-[color:var(--border)] bg-white p-1.5 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.28),0_2px_6px_rgba(0,0,0,0.06)]"
            style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxH, transformOrigin: pos.top != null ? "top" : "bottom" }}
          >
            {options.map((o, i) => {
              const sel = o.id === value;
              return (
                <li
                  key={o.id}
                  id={`${id}-o${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={sel}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => choose(i)}
                  className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl px-3 py-2 text-[13.5px] transition-colors ${i === active ? "bg-[color:var(--card-alt)]" : ""}`}
                >
                  <span className="min-w-0">
                    <span className={`block ${sel ? "font-semibold text-[color:var(--fg)]" : "font-medium text-[color:var(--fg)]"}`}>{o.label}</span>
                    {o.hint && <span className="mt-0.5 block text-[11.5px] leading-snug text-[color:var(--subtle)]">{o.hint}</span>}
                  </span>
                  {sel && <Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.5} />}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </div>
  );
}

/** Labelled range slider with the value shown on the right. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = (v) => String(v),
  disabled,
  ends,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  disabled?: boolean;
  ends?: [string, string];
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="label">{label}</span>
        <span className="font-mono text-[12px] font-semibold text-[color:var(--fg)]">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => onChange(min < 0 && max > 0 ? 0 : value)}
        style={{ "--fill": `${fill}%` } as React.CSSProperties}
        className="mt-1.5 w-full"
        aria-label={label}
      />
      {ends && (
        <div className="flex justify-between text-[11px] text-[color:var(--subtle)]">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      )}
    </div>
  );
}

/** A section that folds open, for advanced settings. */
export function Collapsible({ title, hint, children, defaultOpen = false }: { title: string; hint?: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl border border-[color:var(--border)] bg-white">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left">
        <span>
          <span className="block text-[13px] font-bold text-[color:var(--fg)]">{title}</span>
          {hint && <span className="block text-[11.5px] text-[color:var(--subtle)]">{hint}</span>}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[color:var(--subtle)] transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="animate-fade-up space-y-4 border-t border-[color:var(--border)] px-3.5 pb-4 pt-3.5">{children}</div>}
    </div>
  );
}

/** Small text input with a label. */
export function TextField({ label, value, onChange, placeholder, mono, disabled }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean; disabled?: boolean }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`mt-1.5 h-10 w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--card)] px-3 text-[13.5px] shadow-[var(--shadow-sm)] outline-none transition-all placeholder:text-[color:var(--subtle)] hover:border-[color:var(--border-strong)] focus:border-[color:var(--fg)] focus:ring-4 focus:ring-black/5 ${mono ? "font-mono" : ""}`}
      />
    </label>
  );
}

/** Amber notice, e.g. for a silent file. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900" role="status">
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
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
