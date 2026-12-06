"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  AudioLines,
  AudioWaveform,
  ChevronRight,
  Clapperboard,
  Combine,
  Fan,
  Menu,
  Mic,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Sparkles,
  SplitSquareHorizontal,
  Wind,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { SITE, NAV_LINKS, TOOLS, SOLUTIONS } from "@/lib/site";

const TOOL_ICONS: Record<string, LucideIcon> = {
  "noise-remover": AudioLines,
  "voice-enhancer": Sparkles,
  "video-noise-remover": Clapperboard,
  "audio-cutter": Scissors,
  "audio-splitter": SplitSquareHorizontal,
  "audio-joiner": Combine,
  "audio-converter": RefreshCw,
};
const SOLUTION_ICONS: Record<string, LucideIcon> = {
  "/remove-background-noise-from-audio/": AudioWaveform,
  "/remove-fan-noise-from-audio/": Fan,
  "/remove-hum-from-audio/": Zap,
  "/podcast-audio-cleaner/": Mic,
  "/remove-wind-noise-from-audio/": Wind,
};

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const path = usePathname() || "/";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [path]);

  // lock the page behind the menu; close it if the screen grows to desktop
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    if (!open) return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => mq.matches && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    mq.addEventListener("change", onChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = "";
      mq.removeEventListener("change", onChange);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const EDITOR = ["/audio-cutter/", "/audio-splitter/", "/audio-joiner/"];
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href) || (href === "/audio-cutter/" && EDITOR.some((e) => path.startsWith(e))));
  const exact = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-colors duration-300 ${
        open
          ? "border-b border-white/10 bg-[#0a0a0a]"
          : scrolled
            ? "border-b border-[color:var(--border)] bg-white/85 shadow-[var(--shadow-sm)] backdrop-blur-xl"
            : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
        <a href="/" className="group flex shrink-0 items-center gap-2 sm:gap-2.5" aria-label={`${SITE.name} home`}>
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105 group-hover:rotate-[-8deg] sm:h-9 sm:w-9 ${
              open ? "bg-white text-[#0a0a0a]" : "btn-primary"
            }`}
          >
            <AudioLines className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
          </span>
          <span className="flex flex-col leading-none">
            <span className={`font-display text-[16px] font-bold tracking-tight sm:text-[17px] ${open ? "text-white" : ""}`}>
              Noise<span className={open ? "text-white/60" : "text-gradient"}>Remover</span>
            </span>
            <span className={`mt-0.5 text-[9.5px] font-medium sm:text-[10px] ${open ? "text-white/45" : "text-[color:var(--subtle)]"}`}>by {SITE.brand}</span>
          </span>
        </a>

        <nav className="hidden items-center gap-1 rounded-full p-1 lg:flex" aria-label="Tools">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              aria-current={active(l.href) ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                active(l.href) ? "bg-[color:var(--card-alt)] text-[color:var(--fg)]" : "text-[color:var(--muted)] hover:bg-[color:var(--card-alt)] hover:text-[color:var(--fg)]"
              }`}
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <a
            href="/voice-enhancer/"
            className={`btn h-8 px-3 text-[12px] sm:h-9 sm:px-4 sm:text-[13px] ${open ? "bg-white text-[#0a0a0a] hover:bg-white/90" : "btn-primary"}`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Enhance voice
          </a>
          <button
            type="button"
            className={`icon-btn lg:hidden ${open ? "!bg-white/10 !text-white hover:!bg-white/15" : ""}`}
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-menu"
          className="fixed inset-x-0 bottom-0 top-14 overflow-y-auto overscroll-contain bg-[#0a0a0a] text-white sm:top-16 lg:hidden"
        >
          <div className="animate-fade-up mx-auto grid max-w-7xl gap-7 px-4 pb-10 pt-5 sm:grid-cols-2 sm:px-6">
            <div>
              <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/40">Tools</p>
              <ul className="mt-3 space-y-1.5">
                {TOOLS.map((t) => {
                  const Icon = TOOL_ICONS[t.slug] ?? AudioLines;
                  const on = exact(t.href);
                  return (
                    <li key={t.href}>
                      <a
                        href={t.href}
                        aria-current={on ? "page" : undefined}
                        className={`group flex items-center gap-3.5 rounded-2xl border px-3 py-3 transition-colors ${
                          on ? "border-white/15 bg-white/[0.08]" : "border-transparent hover:bg-white/[0.05] active:bg-white/[0.08]"
                        }`}
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                            on ? "border-white bg-white text-[#0a0a0a]" : "border-white/10 bg-white/[0.06] text-white"
                          }`}
                        >
                          <Icon className="h-[18px] w-[18px]" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14.5px] font-semibold leading-tight text-white">{t.name}</span>
                          <span className="mt-0.5 block text-[12px] leading-snug text-white/50">{t.blurb}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-white/25 transition-transform group-hover:translate-x-0.5 group-hover:text-white/60" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/40">Fix a problem</p>
              <ul className="mt-3 grid grid-cols-2 gap-2">
                {SOLUTIONS.map((t) => {
                  const Icon = SOLUTION_ICONS[t.href] ?? AudioWaveform;
                  const on = exact(t.href);
                  return (
                    <li key={t.href} className="odd:last:col-span-2">
                      <a
                        href={t.href}
                        aria-current={on ? "page" : undefined}
                        className={`flex h-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[13px] font-medium leading-snug transition-colors ${
                          on ? "border-white/20 bg-white/[0.1] text-white" : "border-white/10 bg-white/[0.04] text-white/80 hover:bg-white/[0.08] hover:text-white"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0 text-white/60" />
                        {t.name}
                      </a>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-6 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                <p className="text-[12.5px] leading-relaxed text-white/60">
                  <span className="font-semibold text-white">Free and private.</span> Every tool runs on your device: nothing is uploaded, no sign-up, no watermark.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
