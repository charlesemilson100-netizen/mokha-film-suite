import Link from "next/link";
import { notFound } from "next/navigation";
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
    <div className="mx-auto max-w-7xl px-4 md:px-6 py-16">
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
          Layout ready for your real comparisons. Current media is temporary placeholder only.
        </p>
        <div className="mt-8 space-y-10">
          {pairs.map((pair) => (
            <div key={pair.id}>
              <h3 className="font-display uppercase tracking-wide text-champagne text-sm">
                {pair.title}
              </h3>
              <p className="text-sm text-soft-gray mt-1">{pair.description}</p>
              <div className="mt-4 grid md:grid-cols-2 gap-4">
                <div className="relative overflow-hidden rounded-lg border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pair.beforeImage} alt="" className="aspect-video w-full object-cover" />
                  <span className="absolute top-3 left-3 btn-admin-danger">Before</span>
                </div>
                <div className="relative overflow-hidden rounded-lg border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pair.afterImage} alt="" className="aspect-video w-full object-cover" />
                  <span className="absolute top-3 left-3 btn-admin">After</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="font-display text-2xl uppercase tracking-wide">AI productions</h2>
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {aiProjects.map((project) => (
            <Link
              key={project.id}
              href={`/${raw}/portfolio/${project.slug}`}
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
      </section>

      <div className="mt-12">
        <Link href={`/${raw}/contact`} className="btn-primary">
          {t(raw, "start_project")}
        </Link>
      </div>
    </div>
  );
}
