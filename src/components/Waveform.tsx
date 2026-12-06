"use client";

import { useEffect, useRef } from "react";

type Props = {
  peaks: Float32Array | null;
  /** Second take drawn on top (the cleaned audio), dark; the base take turns light grey. */
  overlay?: Float32Array | null;
  /** 0..1 */
  progress: number;
  onSeek?: (fraction: number) => void;
  /** Selection in 0..1, with draggable edges (audio cutter). */
  selection?: [number, number] | null;
  onSelection?: (s: [number, number]) => void;
  /** "keep": outside the selection is dimmed; "delete": the selection itself is dimmed. */
  selectionMode?: "keep" | "delete";
  height?: number;
  className?: string;
};

const BAR = 3;
const GAP = 1.5;

export function Waveform({ peaks, overlay, progress, onSeek, selection, onSelection, selectionMode = "keep", height = 160, className = "" }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<null | { kind: "start" | "end" | "move" | "seek"; at: number; sel: [number, number] }>(null);

  useEffect(() => {
    const c = canvas.current;
    const w = wrap.current;
    if (!c || !w) return;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const W = w.clientWidth;
      const H = height;
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      c.style.width = `${W}px`;
      c.style.height = `${H}px`;
      const g = c.getContext("2d")!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      // centre line
      g.fillStyle = "#e5e5e5";
      g.fillRect(0, H / 2 - 0.5, W, 1);
      if (!peaks) return;
      const n = Math.max(1, Math.floor(W / (BAR + GAP)));
      const sample = (arr: Float32Array, i: number) => {
        const s = Math.floor((i / n) * arr.length);
        const e = Math.max(s + 1, Math.floor(((i + 1) / n) * arr.length));
        let m = 0;
        for (let k = s; k < e; k++) if (arr[k] > m) m = arr[k];
        return m;
      };
      let max = 0.0001;
      for (let k = 0; k < peaks.length; k++) if (peaks[k] > max) max = peaks[k];
      const scale = (H / 2 - 4) / Math.min(1, Math.max(max, 0.05));
      const bars = (arr: Float32Array, color: (i: number) => string) => {
        for (let i = 0; i < n; i++) {
          const v = Math.max(1, sample(arr, i) * scale);
          g.fillStyle = color(i);
          const x = i * (BAR + GAP);
          g.beginPath();
          g.roundRect(x, H / 2 - v, BAR, v * 2, 1.5);
          g.fill();
        }
      };
      const playedTo = progress * n;
      if (overlay) {
        bars(peaks, () => "#e0e0e0");
        bars(overlay, (i) => (i < playedTo ? "#0a0a0a" : "#525252"));
      } else {
        bars(peaks, (i) => (i < playedTo ? "#0a0a0a" : "#a3a3a3"));
      }
      if (selection) {
        const [s, e] = selection;
        g.fillStyle = "rgba(255,255,255,0.72)";
        if (selectionMode === "keep") {
          g.fillRect(0, 0, s * W, H);
          g.fillRect(e * W, 0, W - e * W, H);
        } else g.fillRect(s * W, 0, (e - s) * W, H);
        g.fillStyle = selectionMode === "keep" ? "rgba(10,10,10,0.04)" : "rgba(220,38,38,0.06)";
        g.fillRect(s * W, 0, (e - s) * W, H);
        for (const x of [s * W, e * W]) {
          g.fillStyle = "#0a0a0a";
          g.fillRect(x - 1, 0, 2, H);
          g.beginPath();
          g.roundRect(x - 5, H / 2 - 16, 10, 32, 4);
          g.fill();
          g.fillStyle = "#fff";
          g.fillRect(x - 1, H / 2 - 7, 0.8, 14);
          g.fillRect(x + 0.6, H / 2 - 7, 0.8, 14);
        }
      }
      // playhead
      g.fillStyle = "#0a0a0a";
      g.fillRect(Math.round(progress * W) - 1, 0, 2, H);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(w);
    return () => ro.disconnect();
  }, [peaks, overlay, progress, selection, selectionMode, height]);

  const frac = (e: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };

  const onDown = (e: React.PointerEvent) => {
    if (!peaks) return;
    const f = frac(e);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    if (selection && onSelection) {
      const W = wrap.current!.clientWidth;
      const near = (x: number) => Math.abs(f - x) * W < 12;
      if (near(selection[0])) drag.current = { kind: "start", at: f, sel: selection };
      else if (near(selection[1])) drag.current = { kind: "end", at: f, sel: selection };
      else if (f > selection[0] && f < selection[1] && e.shiftKey) drag.current = { kind: "move", at: f, sel: selection };
      else drag.current = { kind: "seek", at: f, sel: selection };
    } else drag.current = { kind: "seek", at: f, sel: [0, 1] };
    if (drag.current.kind === "seek") onSeek?.(f);
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) {
      if (selection && wrap.current) {
        const W = wrap.current.clientWidth;
        const f = frac(e);
        const edge = Math.abs(f - selection[0]) * W < 12 || Math.abs(f - selection[1]) * W < 12;
        wrap.current.style.cursor = edge ? "ew-resize" : "pointer";
      }
      return;
    }
    const f = frac(e);
    const min = 0.002;
    if (d.kind === "start" && onSelection) onSelection([Math.min(f, d.sel[1] - min), d.sel[1]]);
    else if (d.kind === "end" && onSelection) onSelection([d.sel[0], Math.max(f, d.sel[0] + min)]);
    else if (d.kind === "move" && onSelection) {
      const len = d.sel[1] - d.sel[0];
      const s = Math.max(0, Math.min(1 - len, d.sel[0] + (f - d.at)));
      onSelection([s, s + len]);
    } else if (d.kind === "seek") onSeek?.(f);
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
