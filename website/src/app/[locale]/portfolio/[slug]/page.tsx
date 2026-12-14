import Link from "next/link";
import { notFound } from "next/navigation";
import { VideoPlayer } from "@/components/portfolio/VideoPlayer";
import { getProjectBySlug, getProjects } from "@/lib/content";
import { isLocale, t } from "@/lib/i18n";

export function generateStaticParams() {
  return getProjects().flatMap((project) =>
    ["en", "ru", "fr", "ht"].map((locale) => ({ locale, slug: project.slug })),
  );
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw)) notFound();
  const project = getProjectBySlug(slug);
  if (!project) notFound();

  const related = (project.relatedSlugs || [])
    .map((s) => getProjectBySlug(s))
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-6 py-16">
      <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">
        {project.category.replace(/-/g, " ")} · {project.status} · {project.year}
      </p>
      <h1 className="font-display text-5xl md:text-7xl uppercase mt-3 tracking-tight">
        {project.title}
      </h1>
      <p className="text-soft-gray mt-3">
        {project.role}
        {project.client ? ` · ${project.client}` : ""}
      </p>

      <div className="mt-10">
        <VideoPlayer
          youtubeId={project.youtubeId}
          vimeoId={project.vimeoId}
          poster={project.coverImage}
          title={project.title}
          aspect={project.aspect}
        />
        <p className="text-xs text-soft-gray mt-2">{t(raw, "placeholder_note")}</p>
      </div>

      <div className="mt-12 grid md:grid-cols-12 gap-10">
        <div className="md:col-span-7 space-y-8 prose-mr">
          <section>
            <h2 className="font-display uppercase tracking-wide text-champagne text-sm">
              Overview
            </h2>
            <p className="mt-3 text-lg">{project.description}</p>
          </section>
          {project.challenge && (
            <section>
              <h2 className="font-display uppercase tracking-wide text-champagne text-sm">
                Creative challenge
              </h2>
              <p className="mt-3">{project.challenge}</p>
            </section>
          )}
          {project.approach && (
            <section>
              <h2 className="font-display uppercase tracking-wide text-champagne text-sm">
                Approach
              </h2>
              <p className="mt-3">{project.approach}</p>
            </section>
          )}
          {project.process && (
            <section>
              <h2 className="font-display uppercase tracking-wide text-champagne text-sm">
                Process
              </h2>
              <p className="mt-3">{project.process}</p>
            </section>
          )}
        </div>
        <aside className="md:col-span-5 space-y-4">
          <div className="admin-panel rounded-lg p-5">
            <h2 className="font-display uppercase tracking-wide text-sm text-champagne">
              Tools
            </h2>
            <ul className="mt-3 text-sm text-soft-gray space-y-1">
              {project.tools.map((tool) => (
                <li key={tool}>{tool}</li>
              ))}
            </ul>
          </div>
          <Link href={`/${raw}/contact`} className="inline-flex btn-primary w-full justify-center">
            {t(raw, "start_project")}
          </Link>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display uppercase tracking-wide text-sm text-soft-gray">
            Related projects
          </h2>
          <div className="mt-4 grid sm:grid-cols-2 md:grid-cols-3 gap-4">
            {related.map(
              (item) =>
                item && (
                  <Link
                    key={item.id}
                    href={`/${raw}/portfolio/${item.slug}`}
                    className="admin-panel rounded-lg overflow-hidden"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.coverImage} alt="" className="aspect-video object-cover w-full" />
                    <p className="p-3 font-display uppercase text-sm">{item.title}</p>
                  </Link>
                ),
            )}
          </div>
        </section>
      )}
    </div>
  );
}
