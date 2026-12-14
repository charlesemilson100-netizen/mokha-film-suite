import Link from "next/link";
import { notFound } from "next/navigation";
import { BeforeAfterSlider } from "@/components/ui/BeforeAfterSlider";
import { getBeforeAfter, getProjects } from "@/lib/content";
import { isLocale, t } from "@/lib/i18n";

export default async function AiStudioPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const pairs = getBeforeAfter();
  const aiProjects = getProjects().filter((p) => p.category === "ai-productions");

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-6 py-16 pb-28 md:pb-16">
      <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">AI Creative Studio</p>
      <h1 className="font-display text-5xl md:text-7xl uppercase mt-3 tracking-tight max-w-4xl">
        Imagine Beyond Production Limits.
      </h1>
      <p className="prose-mr mt-6 max-w-3xl text-lg">
        Artificial intelligence expands creative possibility, reduces certain production costs
        and helps businesses create visually ambitious campaigns — especially when directed
        with cinematic craft. Charles builds hybrid productions that combine real footage, AI
        generation, character consistency and post-production finishing.
      </p>

      <div className="mt-12 grid md:grid-cols-3 gap-4">
        {[
          "AI commercials & cinematic films",
          "Consistent characters & avatars",
          "Hybrid real + AI workflows",
          "Property & fashion visualization",
          "Talking-head transformations",
          "AI storyboarding & previz",
        ].map((item) => (
          <div key={item} className="admin-panel rounded-lg p-5 text-sm">
            {item}
          </div>
        ))}
      </div>

      <section className="mt-16">
        <h2 className="font-display text-2xl uppercase tracking-wide">Before & After</h2>
        <p className="text-sm text-soft-gray mt-2">
          Drag the slider to compare. Replace placeholders with your real transformations in
          admin.
        </p>
        <div className="mt-8 space-y-10">
          {pairs.map((pair) => (
            <BeforeAfterSlider
              key={pair.id}
              beforeImage={pair.beforeImage}
              afterImage={pair.afterImage}
              title={pair.title}
              description={pair.description}
              isPlaceholder={pair.isPlaceholder}
            />
          ))}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="font-display text-2xl uppercase tracking-wide">AI productions</h2>
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {aiProjects.map((project) => (
            <Link
              key={project.id}
              href={`/${raw}/portfolio/${project.slug}?from=ai-productions`}
              className="admin-panel rounded-lg overflow-hidden"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={project.coverImage} alt="" className="aspect-video w-full object-cover" />
              <div className="p-4">
                <h3 className="font-display uppercase">{project.title}</h3>
                <p className="text-xs text-soft-gray mt-1 line-clamp-2">{project.synopsis}</p>
              </div>
            </Link>
          ))}
        </div>
        <Link href={`/${raw}/portfolio?cat=ai-productions`} className="inline-flex btn-ghost mt-6">
          All AI productions
        </Link>
      </section>

      <div className="mt-12">
        <Link
          href={`/${raw}/contact?service=${encodeURIComponent("AI Video Production")}`}
          className="btn-primary"
        >
          {t(raw, "start_project")}
        </Link>
      </div>
    </div>
  );
}
