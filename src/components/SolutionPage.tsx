import { NoiseStudio } from "@/components/NoiseStudio";
import { PageHero, TrustRow, HowItWorks, FeatureList, NoiseTypesGrid, Article, FaqSection, MoreTools } from "@/components/Sections";
import { JsonLd } from "@/components/JsonLd";
import { pageMeta, toolJsonLd } from "@/lib/seo";
import { FAQ_NOISE } from "@/lib/content";
import { SOLUTION_PAGES } from "@/lib/solutions";

export function solutionMeta(key: keyof typeof SOLUTION_PAGES) {
  const s = SOLUTION_PAGES[key];
  return pageMeta({ title: s.metaTitle, description: s.description, path: s.path, absoluteTitle: true });
}

export function SolutionPage({ id }: { id: keyof typeof SOLUTION_PAGES }) {
  const s = SOLUTION_PAGES[id];
  const faqs = [...s.faqs, ...FAQ_NOISE.slice(0, 2)];
  return (
    <>
      <JsonLd data={toolJsonLd({ name: s.name, description: s.description, path: s.path, features: s.features, faqs })} />
      <PageHero eyebrow={s.eyebrow} title={s.title} highlight={s.highlight} sub={s.sub} />
      <NoiseStudio preset={s.preset} cta={s.cta} />
      <TrustRow />
      <HowItWorks steps={s.steps} />
      <FeatureList features={s.features} title="What it does" />
      <Article>
        {s.article.map((a) => (
          <div key={a.h}>
            <h2>{a.h}</h2>
            {a.p.map((p) => (
              <p key={p.slice(0, 32)}>{p}</p>
            ))}
          </div>
        ))}
      </Article>
      <NoiseTypesGrid title="Other noise it cleans" />
      <FaqSection faqs={faqs} />
      <MoreTools current={s.path} />
    </>
  );
}
