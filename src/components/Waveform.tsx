"use client";

import { useEffect, useRef } from "react";

type Props = {
  /** Peaks for the visible range (`view`), as from computePeaksRange. */
  peaks: Float32Array | null;
  /** Second take drawn on top (the cleaned audio), dark; the base take turns light grey. */
  overlay?: Float32Array | null;
  /** All positions below are fractions 0..1 of the whole file. */
  progress: number;
  onSeek?: (fraction: number) => void;
  /** Visible window of the file, default the whole file. */
  view?: [number, number];
  /** Selection with draggable edges (trim / cut out). */
  selection?: [number, number] | null;
  onSelection?: (s: [number, number]) => void;
  /** "keep": outside the selection is dimmed; "delete": the selection itself is dimmed. */
  selectionMode?: "keep" | "delete";
  /** Split markers, draggable; double-click one to remove it. */
  markers?: number[];
  onMarkers?: (m: number[]) => void;
  /** Parts between markers that are switched off (dimmed). */
  excluded?: boolean[];
  /** Ctrl/⌘ + wheel zooms around the pointer, shift + wheel (or trackpad sideways) pans. */
  onZoom?: (factor: number, at: number) => void;
  onPan?: (delta: number) => void;
  /** Total length in seconds, enables the time ruler. */
  duration?: number;
  height?: number;
  className?: string;
};

const BAR = 3;
const GAP = 1.5;
const RULER = 18;

function niceStep(secPerPx: number) {
  const want = secPerPx * 90;
  for (const s of [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600]) if (s >= want) return s;
  return 7200;
}
const label = (t: number, step: number) => {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return step < 1 ? `${m}:${s.toFixed(1).padStart(4, "0")}` : `${m}:${String(Math.round(s)).padStart(2, "0")}`;
};

export function Waveform({
  peaks,
  overlay,
  progress,
  onSeek,
  view = [0, 1],
  selection,
  onSelection,
  selectionMode = "keep",
  markers,
  onMarkers,
  excluded,
  onZoom,
  onPan,
  duration,
  height = 160,
  className = "",
}: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<null | { kind: "start" | "end" | "move" | "seek" | "marker"; at: number; sel: [number, number]; i?: number }>(null);
  const [v0, v1] = view;
  const span = Math.max(1e-6, v1 - v0);

  // latest values for the wheel handler, which is bound once
  const live = useRef({ v0, span, onZoom, onPan });
  live.current = { v0, span, onZoom, onPan };

  useEffect(() => {
    const c = canvas.current;
    const w = wrap.current;
    if (!c || !w) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const W = w.clientWidth;
      const H = height;
      const top = duration ? RULER : 0;
      const WH = H - top;
      const mid = top + WH / 2;
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      c.style.width = `${W}px`;
      c.style.height = `${H}px`;
      const g = c.getContext("2d")!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const X = (f: number) => ((f - v0) / span) * W;

      // ruler
      if (duration) {
        const secPerPx = (span * duration) / W;
        const step = niceStep(secPerPx);
        const t0 = Math.ceil((v0 * duration) / step) * step;
        g.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
        g.textBaseline = "top";
        for (let t = t0; t <= v1 * duration + 1e-9; t += step) {
          const x = X(t / duration);
          g.fillStyle = "#d4d4d4";
          g.fillRect(Math.round(x), 0, 1, 6);
          g.fillStyle = "#737373";
          if (x < W - 30) g.fillText(label(t, step), x + 3, 2);
        }
        g.fillStyle = "#ececec";
        g.fillRect(0, top - 1, W, 1);
      }

      // centre line
      g.fillStyle = "#e5e5e5";
      g.fillRect(0, mid - 0.5, W, 1);
      if (!peaks) return;
      const n = Math.max(1, Math.floor(W / (BAR + GAP)));
      const sample = (arr: Float32Array, i: number) => {
        const s = Math.floor((i / n) * arr.length);
        const e = Math.max(s + 1, Math.floor(((i + 1) / n) * arr.length));
        let m = 0;
        for (let k = s; k < e; k++) if (arr[k] > m) m = arr[k];
        return m;
      };
      let max = 0;
      for (let k = 0; k < peaks.length; k++) if (peaks[k] > max) max = peaks[k];
      // quiet files are scaled up so you can still see the shape; true silence stays flat
      const scale = (WH / 2 - 4) / Math.min(1, Math.max(max, 0.002));
      const playedTo = ((progress - v0) / span) * n;
      const bars = (arr: Float32Array, color: (i: number) => string) => {
        for (let i = 0; i < n; i++) {
          const v = Math.max(0.75, sample(arr, i) * scale);
          g.fillStyle = color(i);
          g.beginPath();
          g.roundRect(i * (BAR + GAP), mid - v, BAR, v * 2, 1.5);
          g.fill();
        }
      };
      if (overlay) {
        bars(peaks, () => "#e0e0e0");
        bars(overlay, (i) => (i < playedTo ? "#0a0a0a" : "#525252"));
      } else bars(peaks, (i) => (i < playedTo ? "#0a0a0a" : "#a3a3a3"));

      // split parts
      if (markers) {
        const edges = [0, ...markers, 1];
        g.font = "600 10px ui-sans-serif, system-ui, sans-serif";
        g.textBaseline = "top";
        for (let p = 0; p < edges.length - 1; p++) {
          const a = X(edges[p]);
          const b = X(edges[p + 1]);
          if (b < 0 || a > W) continue;
          if (excluded?.[p]) {
            g.fillStyle = "rgba(255,255,255,0.75)";
            g.fillRect(a, top, b - a, WH);
          } else if (p % 2) {
            g.fillStyle = "rgba(10,10,10,0.035)";
            g.fillRect(a, top, b - a, WH);
          }
          const txt = String(p + 1);
          const tx = Math.max(a, 0) + 6;
          if (b - tx > 22) {
            g.fillStyle = excluded?.[p] ? "#d4d4d4" : "#0a0a0a";
            g.beginPath();
            g.roundRect(tx, top + 6, 18, 16, 5);
            g.fill();
            g.fillStyle = "#fff";
            g.textAlign = "center";
            g.fillText(txt, tx + 9, top + 9);
            g.textAlign = "left";
          }
        }
        for (const m of markers) {
          const x = X(m);
          if (x < -6 || x > W + 6) continue;
          g.fillStyle = "#0a0a0a";
          g.fillRect(x - 1, top, 2, WH);
          g.beginPath();
          g.moveTo(x - 6, top);
          g.lineTo(x + 6, top);
          g.lineTo(x, top + 8);
          g.fill();
          g.beginPath();
          g.moveTo(x - 6, H);
          g.lineTo(x + 6, H);
          g.lineTo(x, H - 8);
          g.fill();
        }
      }

      // selection
      if (selection) {
        const s = X(selection[0]);
        const e = X(selection[1]);
        g.fillStyle = "rgba(255,255,255,0.72)";
        if (selectionMode === "keep") {
          g.fillRect(0, top, Math.max(0, s), WH);
          g.fillRect(e, top, W - e, WH);
        } else g.fillRect(s, top, e - s, WH);
        g.fillStyle = selectionMode === "keep" ? "rgba(10,10,10,0.04)" : "rgba(220,38,38,0.07)";
        g.fillRect(s, top, e - s, WH);
        for (const x of [s, e]) {
          if (x < -6 || x > W + 6) continue;
          g.fillStyle = selectionMode === "delete" ? "#b91c1c" : "#0a0a0a";
          g.fillRect(x - 1, top, 2, WH);
          g.beginPath();
          g.roundRect(x - 5, mid - 16, 10, 32, 4);
          g.fill();
          g.fillStyle = "#fff";
          g.fillRect(x - 1, mid - 7, 0.8, 14);
          g.fillRect(x + 0.6, mid - 7, 0.8, 14);
        }
      }
      // playhead
      const px = X(progress);
      if (px >= 0 && px <= W) {
        g.fillStyle = "#2563eb";
        g.fillRect(Math.round(px) - 1, top, 2, WH);
        g.beginPath();
        g.arc(Math.round(px), top + 3, 3.5, 0, Math.PI * 2);
        g.fill();
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(w);
    return () => ro.disconnect();
  }, [peaks, overlay, progress, selection, selectionMode, markers, excluded, height, v0, v1, span, duration]);

  useEffect(() => {
    const w = wrap.current;
    if (!w) return;
    const onWheel = (e: WheelEvent) => {
      const { v0, span, onZoom, onPan } = live.current;
      if (!onZoom && !onPan) return;
      const r = w.getBoundingClientRect();
      const at = v0 + ((e.clientX - r.left) / r.width) * span;
      if ((e.ctrlKey || e.metaKey) && onZoom) {
        e.preventDefault();
        onZoom(e.deltaY < 0 ? 1.25 : 0.8, at);
      } else if (onPan && (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) && span < 1) {
        e.preventDefault();
        onPan(((e.shiftKey ? e.deltaY : e.deltaX) / r.width) * span);
      }
    };
    w.addEventListener("wheel", onWheel, { passive: false });
    return () => w.removeEventListener("wheel", onWheel);
  }, []);

  const frac = (e: React.PointerEvent | React.MouseEvent) => {
    const r = wrap.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, v0 + ((e.clientX - r.left) / r.width) * span));
  };
  const nearPx = (f: number, x: number) => (Math.abs(f - x) / span) * (wrap.current?.clientWidth ?? 1) < 10;
  const markerAt = (f: number) => (markers ? markers.findIndex((m) => nearPx(f, m)) : -1);

  const onDown = (e: React.PointerEvent) => {
    if (!peaks || e.button > 0) return;
    const f = frac(e);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const sel = selection ?? [0, 1];
    const mi = onMarkers ? markerAt(f) : -1;
    if (mi >= 0) drag.current = { kind: "marker", at: f, sel, i: mi };
    else if (selection && onSelection && nearPx(f, selection[0])) drag.current = { kind: "start", at: f, sel };
    else if (selection && onSelection && nearPx(f, selection[1])) drag.current = { kind: "end", at: f, sel };
    else if (selection && onSelection && e.shiftKey && f > selection[0] && f < selection[1]) drag.current = { kind: "move", at: f, sel };
    else {
      drag.current = { kind: "seek", at: f, sel };
      onSeek?.(f);
    }
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const f = frac(e);
    if (!d) {
      if (wrap.current && peaks) {
        const edge = (onMarkers && markerAt(f) >= 0) || (selection && onSelection && (nearPx(f, selection[0]) || nearPx(f, selection[1])));
        wrap.current.style.cursor = edge ? "ew-resize" : "pointer";
      }
      return;
    }
    const min = 0.0005;
    if (d.kind === "marker" && markers && onMarkers && d.i != null) {
      const lo = d.i > 0 ? markers[d.i - 1] + min : min;
      const hi = d.i < markers.length - 1 ? markers[d.i + 1] - min : 1 - min;
      const next = markers.slice();
      next[d.i] = Math.max(lo, Math.min(hi, f));
      onMarkers(next);
    } else if (d.kind === "start" && onSelection) onSelection([Math.min(f, d.sel[1] - min), d.sel[1]]);
    else if (d.kind === "end" && onSelection) onSelection([d.sel[0], Math.max(f, d.sel[0] + min)]);
    else if (d.kind === "move" && onSelection) {
      const len = d.sel[1] - d.sel[0];
      const s = Math.max(0, Math.min(1 - len, d.sel[0] + (f - d.at)));
      onSelection([s, s + len]);
    } else if (d.kind === "seek") onSeek?.(f);
  };

  const onDouble = (e: React.MouseEvent) => {
    if (!markers || !onMarkers) return;
    const i = markerAt(frac(e));
    if (i >= 0) onMarkers(markers.filter((_, k) => k !== i));
  };

  return (
    <div
      ref={wrap}
      className={`relative w-full touch-none select-none ${peaks ? "cursor-pointer" : ""} ${className}`}
      style={{ height }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onDoubleClick={onDouble}
      role="slider"
      aria-label="Audio position"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      tabIndex={0}
    >
      <canvas ref={canvas} className="absolute inset-0" />
    </div>
  );
}

/** Overview strip under a zoomed waveform: shows the visible window, click or drag to move it. */
export function Overview({ peaks, view, onView, progress }: { peaks: Float32Array | null; view: [number, number]; onView: (v: [number, number]) => void; progress: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const grab = useRef<number | null>(null);

  useEffect(() => {
    const c = canvas.current;
    const w = wrap.current;
    if (!c || !w || !peaks) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const W = w.clientWidth;
      const H = 34;
      c.width = W * dpr;
      c.height = H * dpr;
      c.style.width = `${W}px`;
      c.style.height = `${H}px`;
      const g = c.getContext("2d")!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      let max = 0;
      for (const p of peaks) if (p > max) max = p;
      const sc = (H / 2 - 2) / Math.min(1, Math.max(max, 0.002));
      g.fillStyle = "#cfcfcf";
      for (let x = 0; x < W; x += 2) {
        const i = Math.floor((x / W) * peaks.length);
        const v = Math.max(0.5, peaks[i] * sc);
        g.fillRect(x, H / 2 - v, 1.4, v * 2);
      }
      g.fillStyle = "rgba(10,10,10,0.08)";
      g.fillRect(view[0] * W, 0, (view[1] - view[0]) * W, H);
      g.strokeStyle = "#0a0a0a";
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(view[0] * W + 0.75, 0.75, Math.max(4, (view[1] - view[0]) * W - 1.5), H - 1.5, 5);
      g.stroke();
      g.fillStyle = "#2563eb";
      g.fillRect(progress * W - 0.5, 0, 1, H);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(w);
    return () => ro.disconnect();
  }, [peaks, view, progress]);

  const f = (e: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };
  const moveTo = (center: number) => {
    const len = view[1] - view[0];
    const s = Math.max(0, Math.min(1 - len, center - len / 2));
    onView([s, s + len]);
  };

  return (
    <div
      ref={wrap}
      className="relative h-[34px] w-full cursor-grab touch-none select-none rounded-lg bg-white active:cursor-grabbing"
      onPointerDown={(e) => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        const x = f(e);
        grab.current = x >= view[0] && x <= view[1] ? x - (view[0] + view[1]) / 2 : 0;
        moveTo(x - grab.current);
      }}
      onPointerMove={(e) => grab.current != null && moveTo(f(e) - grab.current)}
      onPointerUp={() => (grab.current = null)}
      aria-label="Waveform overview"
    >
      <canvas ref={canvas} className="absolute inset-0" />
    </div>
  );
}
