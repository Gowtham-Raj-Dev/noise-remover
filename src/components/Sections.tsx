import type { ReactNode } from "react";
import { ArrowRight, Check, ChevronDown, Lock, Sparkles, WifiOff, Zap, BadgeCheck, Fan, Car, AudioWaveform, Cable, Home, Keyboard, Wind, Users } from "lucide-react";
import { TOOLS, SOLUTIONS } from "@/lib/site";
import { NOISE_TYPES, USE_CASES, type Faq } from "@/lib/content";

/* ------------------------------------------------------------------ */
/*  Hero                                                               */
/* ------------------------------------------------------------------ */
export function PageHero({ eyebrow, title, highlight, sub, children }: { eyebrow: string; title: string; highlight?: string; sub: string; children?: ReactNode }) {
  return (
    <section className="relative pb-8 pt-10 text-center sm:pb-10 sm:pt-14">
      <div className="hero-grid -top-16 -z-10" aria-hidden="true" />
      <div className="stagger mx-auto max-w-3xl">
        <p className="chip mx-auto w-fit">
          <Sparkles className="h-3.5 w-3.5" /> {eyebrow}
        </p>
        <h1 className="mt-5 text-[34px] font-extrabold leading-[1.05] sm:text-5xl lg:text-[56px]">
          {title} {highlight && <span className="text-gradient">{highlight}</span>}
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-[15.5px] leading-relaxed text-[color:var(--muted)] sm:text-[17px]">{sub}</p>
        {children}
      </div>
    </section>
  );
}

const TRUST = [
  { icon: Lock, text: "Files never leave your device" },
  { icon: BadgeCheck, text: "Free, no sign-up, no watermark" },
  { icon: Zap, text: "Faster than real time" },
  { icon: WifiOff, text: "Works on slow internet" },
];

export function TrustRow() {
  return (
    <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
      {TRUST.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-center justify-center gap-2 text-[12.5px] font-medium text-[color:var(--muted)]">
          <Icon className="h-4 w-4 shrink-0 text-[color:var(--fg)]" /> {text}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/*  Section shell                                                      */
/* ------------------------------------------------------------------ */
export function Section({ id, eyebrow, title, sub, children }: { id?: string; eyebrow?: string; title: string; sub?: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-24 scroll-mt-24">
      <div className="mx-auto max-w-2xl text-center">
        {eyebrow && <p className="eyebrow justify-center">{eyebrow}</p>}
        <h2 className="mt-2 text-[28px] font-bold leading-tight sm:text-[36px]">{title}</h2>
        {sub && <p className="mt-3 text-[15px] leading-relaxed text-[color:var(--muted)]">{sub}</p>}
      </div>
      <div className="mt-10">{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  What it removes                                                    */
/* ------------------------------------------------------------------ */
const NOISE_ICONS = [Fan, Car, AudioWaveform, Cable, Home, Keyboard, Wind, Users];

export function NoiseTypesGrid({ title = "What it cleans", sub = "The AI was trained on thousands of hours of speech mixed with real-world noise. It keeps the voice and lets the rest go." }: { title?: string; sub?: string }) {
  return (
    <Section id="what-it-removes" eyebrow="Noise types" title={title} sub={sub}>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {NOISE_TYPES.map((n, i) => {
          const Icon = NOISE_ICONS[i];
          return (
            <li key={n.title} className="card card-hover p-5">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[color:var(--card-alt)]">
                  <Icon className="h-5 w-5" />
                </span>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${n.level === "Removes" ? "bg-[color:var(--fg)] text-white" : "border border-[color:var(--border)] text-[color:var(--muted)]"}`}>{n.level}</span>
              </div>
              <h3 className="mt-4 text-[16px] font-bold">{n.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[color:var(--muted)]">{n.text}</p>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/*  How it works                                                       */
/* ------------------------------------------------------------------ */
export function HowItWorks({ steps, title = "How it works" }: { steps: { title: string; text: string }[]; title?: string }) {
  return (
    <Section id="how-it-works" eyebrow="3 steps" title={title}>
      <ol className="relative grid gap-4 md:grid-cols-3">
        <div className="absolute left-[16%] right-[16%] top-7 hidden h-px bg-[color:var(--border)] md:block" aria-hidden="true" />
        {steps.map((s, i) => (
          <li key={s.title} className="relative text-center">
            <span className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[color:var(--fg)] font-display text-[20px] font-bold text-white shadow-[var(--shadow-lg)]">{i + 1}</span>
            <h3 className="mt-5 text-[17px] font-bold">{s.title}</h3>
            <p className="mx-auto mt-2 max-w-xs text-[14px] leading-relaxed text-[color:var(--muted)]">{s.text}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/*  Features + use cases                                               */
/* ------------------------------------------------------------------ */
export function FeatureList({ features, title = "Everything in one free studio" }: { features: string[]; title?: string }) {
  return (
    <Section id="features" eyebrow="Features" title={title}>
      <ul className="mx-auto grid max-w-4xl gap-x-8 gap-y-3 sm:grid-cols-2">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-3 text-[14.5px]">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[color:var(--fg)] text-white">
              <Check className="h-3 w-3" strokeWidth={3} />
            </span>
            {f}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function UseCases() {
  return (
    <Section id="use-cases" eyebrow="Made for" title="Clean sound for every kind of recording">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {USE_CASES.map((u) => (
          <li key={u.title} className="card p-6">
            <h3 className="text-[16px] font-bold">{u.title}</h3>
            <p className="mt-1.5 text-[14px] leading-relaxed text-[color:var(--muted)]">{u.text}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/*  Article + FAQ                                                      */
/* ------------------------------------------------------------------ */
export function Article({ children }: { children: ReactNode }) {
  return (
    <section className="mx-auto mt-24 max-w-3xl">
      <div className="prose-seo">{children}</div>
    </section>
  );
}

export function FaqSection({ faqs }: { faqs: Faq[] }) {
  return (
    <Section id="faq" eyebrow="FAQ" title="Questions people ask">
      <div className="mx-auto max-w-3xl divide-y divide-[color:var(--border)] overflow-hidden rounded-[20px] border border-[color:var(--border)] bg-white">
        {faqs.map((f, i) => (
          <details key={f.q} className="group" open={i === 0}>
            <summary className="flex list-none items-center justify-between gap-4 px-5 py-4 text-[15px] font-semibold sm:px-6 [&::-webkit-details-marker]:hidden">
              {f.q}
              <ChevronDown className="h-4 w-4 shrink-0 text-[color:var(--subtle)] transition-transform duration-300 group-open:rotate-180" />
            </summary>
            <p className="px-5 pb-5 text-[14.5px] leading-relaxed text-[color:var(--muted)] sm:px-6">{f.a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/*  Cross links                                                        */
/* ------------------------------------------------------------------ */
export function MoreTools({ current }: { current: string }) {
  const tools = TOOLS.filter((t) => t.href !== current);
  return (
    <Section id="more-tools" eyebrow="More audio tools" title="Everything else your audio needs">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((t) => (
          <li key={t.href}>
            <a href={t.href} className="card group flex h-full flex-col p-5">
              <span className="text-[16px] font-bold">{t.name}</span>
              <span className="mt-1.5 flex-1 text-[13.5px] leading-relaxed text-[color:var(--muted)]">{t.blurb}</span>
              <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold">
                Open <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </a>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {SOLUTIONS.filter((s) => s.href !== current).map((s) => (
          <a key={s.href} href={s.href} className="chip hover:border-[color:var(--border-strong)] hover:text-[color:var(--fg)]">
            {s.name}
          </a>
        ))}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/*  Info pages (about, privacy…)                                       */
/* ------------------------------------------------------------------ */
export function InfoPage({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl py-12 sm:py-16">
      <h1 className="text-[34px] font-extrabold leading-tight sm:text-[44px]">{title}</h1>
      {intro && <p className="mt-4 text-[16px] leading-relaxed text-[color:var(--muted)]">{intro}</p>}
      <div className="prose-seo mt-6">{children}</div>
    </article>
  );
}
