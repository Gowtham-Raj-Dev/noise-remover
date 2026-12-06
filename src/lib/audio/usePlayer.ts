"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Audio } from "./types";

export type Track = "a" | "b";

const toBuffer = (a: Audio) => {
  const b = new AudioBuffer({ length: a.channels[0].length, numberOfChannels: a.channels.length, sampleRate: a.sampleRate });
  a.channels.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i));
  return b;
};

/**
 * Plays one of two takes of the same audio ("a" original, "b" cleaned) and switches between them
 * at the same position, so you hear the difference instantly. Optional range limits playback.
 */
export function usePlayer() {
  const ctx = useRef<AudioContext | null>(null);
  const src = useRef<AudioBufferSourceNode | null>(null);
  const bufs = useRef<Partial<Record<Track, AudioBuffer>>>({});
  const startedAt = useRef(0); // ctx time at which offset 0 would have played
  const pos = useRef(0); // paused position, seconds
  const range = useRef<[number, number] | null>(null);
  const loop = useRef(false);
  const startRef = useRef<((offset: number, which: Track) => void) | null>(null);
  const raf = useRef(0);
  const [track, setTrackState] = useState<Track>("a");
  const trackRef = useRef<Track>("a");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const now = () => (src.current && ctx.current ? ctx.current.currentTime - startedAt.current : pos.current);

  const stopSource = () => {
    if (src.current) {
      src.current.onended = null;
      try {
        src.current.stop();
      } catch {}
      src.current.disconnect();
      src.current = null;
    }
    cancelAnimationFrame(raf.current);
  };

  const tick = useCallback(() => {
    const t = now();
    const end = range.current?.[1] ?? duration;
    if (t >= end) {
      if (loop.current && range.current && startRef.current) {
        startRef.current(range.current[0], trackRef.current);
        return;
      }
      stopSource();
      pos.current = range.current?.[0] ?? 0;
      setPlaying(false);
      setTime(pos.current);
      return;
    }
    setTime(t);
    raf.current = requestAnimationFrame(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duration]);

  const startAt = useCallback(
    (offset: number, which: Track) => {
      const buf = bufs.current[which] ?? bufs.current.a;
      if (!buf) return;
      if (!ctx.current) ctx.current = new AudioContext();
      void ctx.current.resume();
      stopSource();
      const s = ctx.current.createBufferSource();
      s.buffer = buf;
      s.connect(ctx.current.destination);
      const r = range.current;
      const from = Math.max(r?.[0] ?? 0, Math.min(offset, (r?.[1] ?? buf.duration) - 0.01));
      s.start(0, from);
      startedAt.current = ctx.current.currentTime - from;
      src.current = s;
      setPlaying(true);
      raf.current = requestAnimationFrame(tick);
    },
    [tick],
  );

  startRef.current = startAt;

  const load = useCallback((which: Track, a: Audio | null) => {
    if (!a) {
      delete bufs.current[which];
      return;
    }
    bufs.current[which] = toBuffer(a);
    if (which === "a") setDuration(a.channels[0].length / a.sampleRate);
  }, []);

  const pause = useCallback(() => {
    pos.current = now();
    stopSource();
    setPlaying(false);
    setTime(pos.current);
  }, []);

  const play = useCallback(() => startAt(pos.current, trackRef.current), [startAt]);
  const toggle = useCallback(() => (src.current ? pause() : play()), [pause, play]);

  const seek = useCallback(
    (t: number) => {
      const clamped = Math.max(0, Math.min(t, duration));
      pos.current = clamped;
      setTime(clamped);
      if (src.current) startAt(clamped, trackRef.current);
    },
    [duration, startAt],
  );

  const setTrack = useCallback(
    (which: Track) => {
      trackRef.current = which;
      setTrackState(which);
      if (src.current) startAt(now(), which);
    },
    [startAt],
  );

  const setRange = useCallback((r: [number, number] | null) => {
    range.current = r;
  }, []);

  const setLoop = useCallback((v: boolean) => {
    loop.current = v;
  }, []);

  /** Starts playing from `t` (seconds), even when paused. */
  const playFrom = useCallback((t: number) => {
    pos.current = t;
    setTime(t);
    startAt(t, trackRef.current);
  }, [startAt]);

  const reset = useCallback(() => {
    stopSource();
    bufs.current = {};
    pos.current = 0;
    setPlaying(false);
    setTime(0);
    setDuration(0);
    trackRef.current = "a";
    setTrackState("a");
  }, []);

  useEffect(() => () => {
    stopSource();
    void ctx.current?.close();
  }, []);

  return { load, play, pause, toggle, seek, track, setTrack, playing, time, duration, setRange, setLoop, playFrom, reset };
}
