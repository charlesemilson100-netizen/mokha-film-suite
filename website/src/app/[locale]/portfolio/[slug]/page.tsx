import Link from "next/link";
import { notFound } from "next/navigation";
import { VideoPlayer } from "@/components/portfolio/VideoPlayer";
import { ProjectEngagement } from "@/components/portfolio/ProjectEngagement";
import { getHireServiceForCategory, getProjects } from "@/lib/content";
import { getProjectBySlugAsync, getSimilarProjectsAsync } from "@/lib/content-server";
import { isLocale, t } from "@/lib/i18n";
import { displayThumb } from "@/lib/video-source";

export function generateStaticParams() {
  return getProjects().flatMap((project) =>
    ["en", "ru", "fr", "ht"].map((locale) => ({ locale, slug: project.slug })),
  );
}

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw)) notFound();
  const project = await getProjectBySlugAsync(slug);
  if (!project) notFound();

  const sp = await searchParams;
  const fromFilter = typeof sp.from === "string" ? sp.from : "";
  const hireService = getHireServiceForCategory(project.category);
  const similar = await getSimilarProjectsAsync(project, 3);

  const hireHref = hireService
    ? `/${raw}/contact?service=${encodeURIComponent(hireService.title)}&desc=${encodeURIComponent(
        `I'd like something in the spirit of “${project.title}” (${project.category}).`,
      )}`
    : `/${raw}/contact`;

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-6 py-16">
      {fromFilter && fromFilter !== "all" ? (
        <Link
          href={`/${raw}/portfolio?cat=${encodeURIComponent(fromFilter)}`}
          className="text-xs uppercase tracking-[0.18em] text-soft-gray hover:text-champagne"
        >
          ← Back to {fromFilter.replace(/-/g, " ")}
        </Link>
      ) : (
        <Link
          href={`/${raw}/portfolio`}
          className="text-xs uppercase tracking-[0.18em] text-soft-gray hover:text-champagne"
        >
          ← Portfolio
        </Link>
      )}

      <p className="text-sm font-medium text-soft-gray mt-4">
        {project.category.replace(/-/g, " ")} · {project.status} · {project.year}
      </p>
      <h1 className="font-display text-5xl md:text-7xl font-semibold mt-3 tracking-tight">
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
          videoUrl={project.videoUrl}
          poster={displayThumb(project)}
          title={project.title}
          aspect={project.aspect}
        />
        <p className="text-xs text-soft-gray mt-2">{t(raw, "placeholder_note")}</p>
      </div>

      <ProjectEngagement
        projectId={project.id}
        youtubeViewCount={project.youtubeViewCount}
      />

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

          <div className="admin-panel rounded-lg p-5 border border-champagne/30">
            <p className="text-[10px] tracking-[0.2em] uppercase text-champagne">Hire for this</p>
            <h2 className="font-display uppercase tracking-wide text-xl mt-2">
              {hireService?.title || "Start a project"}
            </h2>
            <p className="text-sm text-soft-gray mt-2">
              Prefill a brief for work like <span className="text-warm-white">{project.title}</span>
              {hireService ? ` under ${hireService.title}` : ""}.
            </p>
            <Link href={hireHref} className="inline-flex btn-primary w-full justify-center mt-4">
              Hire for this
            </Link>
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display uppercase tracking-wide text-sm text-soft-gray">
            Similar projects
          </h2>
          <div className="mt-4 grid sm:grid-cols-2 md:grid-cols-3 gap-4">
            {similar.map((item) => (
              <Link
                key={item.id}
                href={`/${raw}/portfolio/${item.slug}${fromFilter ? `?from=${fromFilter}` : ""}`}
                className="admin-panel rounded-lg overflow-hidden"
              >
                <div
                  className={
                    item.aspect === "vertical"
                      ? "aspect-[9/16] max-h-64 mx-auto bg-black"
                      : "aspect-video"
                  }
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={displayThumb(item)}
                    alt=""
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <p className="p-3 font-display uppercase text-sm">{item.title}</p>
              </Link>
            ))}
          </div>
          <Link
            href={`/${raw}/portfolio?cat=${project.category}`}
            className="inline-flex btn-ghost mt-6"
          >
            More {project.category.replace(/-/g, " ")}
          </Link>
        </section>
      )}
    </div>
  );
}
