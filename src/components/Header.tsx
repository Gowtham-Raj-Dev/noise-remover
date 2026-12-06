"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AudioLines, Menu, Sparkles, X } from "lucide-react";
import { SITE, NAV_LINKS, TOOLS, SOLUTIONS } from "@/lib/site";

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

  const EDITOR = ["/audio-cutter/", "/audio-splitter/", "/audio-joiner/"];
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href) || (href === "/audio-cutter/" && EDITOR.some((e) => path.startsWith(e))));

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${
        scrolled || open
          ? "border-b border-[color:var(--border)] bg-white/85 shadow-[var(--shadow-sm)] backdrop-blur-xl"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
        <a href="/" className="group flex shrink-0 items-center gap-2 sm:gap-2.5" aria-label={`${SITE.name} home`}>
          <span className="btn-primary flex h-8 w-8 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105 group-hover:rotate-[-8deg] sm:h-9 sm:w-9">
            <AudioLines className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-[16px] font-bold tracking-tight sm:text-[17px]">
              Noise<span className="text-gradient">Remover</span>
            </span>
            <span className="mt-0.5 text-[9.5px] font-medium text-[color:var(--subtle)] sm:text-[10px]">by {SITE.brand}</span>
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
          <a href="/voice-enhancer/" className="btn btn-primary h-8 px-3 text-[12px] sm:h-9 sm:px-4 sm:text-[13px]">
            <Sparkles className="h-3.5 w-3.5" /> Enhance voice
          </a>
          <button type="button" className="icon-btn lg:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="animate-fade-up border-t border-[color:var(--border)] bg-white lg:hidden">
          <div className="mx-auto grid max-w-7xl gap-6 px-4 py-5 sm:grid-cols-2 sm:px-6">
            <div>
              <p className="label">Tools</p>
              <ul className="mt-2 space-y-1">
                {TOOLS.map((t) => (
                  <li key={t.href}>
                    <a href={t.href} className={`block rounded-xl px-3 py-2.5 ${(t.href === "/" ? path === "/" : path.startsWith(t.href)) ? "bg-[color:var(--card-alt)]" : "hover:bg-[color:var(--card-alt)]"}`}>
                      <span className="block text-[14px] font-semibold">{t.name}</span>
                      <span className="block text-[12px] text-[color:var(--subtle)]">{t.blurb}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="label">Fix a problem</p>
              <ul className="mt-2 space-y-1">
                {SOLUTIONS.map((t) => (
                  <li key={t.href}>
                    <a href={t.href} className="block rounded-xl px-3 py-2 text-[14px] font-medium text-[color:var(--muted)] hover:bg-[color:var(--card-alt)] hover:text-[color:var(--fg)]">
                      {t.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
