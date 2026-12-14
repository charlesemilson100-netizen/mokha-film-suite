import Link from "next/link";
import { notFound } from "next/navigation";
import { VideoPlayer } from "@/components/portfolio/VideoPlayer";
import {
  getBeforeAfter,
  getFeaturedProjects,
  getServices,
  getSiteSettings,
  getTestimonials,
} from "@/lib/content";
import { isLocale, t } from "@/lib/i18n";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw;
  const site = getSiteSettings();
  const featured = getFeaturedProjects();
  const services = getServices().slice(0, 6);
  const pairs = getBeforeAfter().slice(0, 1);
  const testimonials = getTestimonials().filter((x) => x.published);
  const v = site.sectionVisibility;
  const prefix = `/${locale}`;

  return (
    <div>
      <section className="relative min-h-[92vh] flex items-end">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={site.heroPoster}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-deep-black via-deep-black/70 to-black/30" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 md:px-6 pb-20 pt-32 w-full">
          <p className="text-champagne text-xs tracking-[0.35em] uppercase mb-4">
            {site.studioName}
          </p>
          <h1 className="font-display text-5xl md:text-7xl lg:text-8xl tracking-tight uppercase max-w-4xl">
            {site.personName}
          </h1>
          <p className="font-serif text-2xl md:text-3xl text-warm-white/90 mt-4 whitespace-pre-line max-w-xl">
            {site.headlineSupporting}
          </p>
          <p className="prose-mr mt-6 max-w-2xl text-base md:text-lg">
            {site.description}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {site.showreelYoutubeId ? (
              <a href={`#showreel`} className="btn-primary">
                {t(locale, "watch_showreel")}
              </a>
            ) : (
              <Link href={`${prefix}/portfolio`} className="btn-primary">
                {t(locale, "watch_showreel")}
              </Link>
            )}
            <Link href={`${prefix}/portfolio`} className="btn-ghost">
              {t(locale, "explore_work")}
            </Link>
            <Link href={`${prefix}/contact`} className="btn-ghost">
              {t(locale, "start_project")}
            </Link>
          </div>
          <p className="mt-8 text-xs tracking-[0.2em] uppercase text-soft-gray">
            {t(locale, "based_in")}
          </p>
        </div>
      </section>

      {site.showreelYoutubeId ? (
        <section id="showreel" className="mx-auto max-w-7xl px-4 md:px-6 py-16">
          <VideoPlayer
            youtubeId={site.showreelYoutubeId}
            poster={site.heroPoster}
            title="Showreel"
          />
        </section>
      ) : null}

      {v.selectedWork && (
        <section className="py-20">
          <div className="section-rail">
            <div className="mx-auto max-w-7xl px-4 md:px-6 py-3 flex items-center gap-3">
              <span className="text-xs tracking-[0.25em] uppercase text-soft-gray">
                {t(locale, "selected_work")}
              </span>
            </div>
          </div>
          <div className="mx-auto max-w-7xl px-4 md:px-6 mt-10 grid gap-6 md:grid-cols-2">
            {featured.map((project) => (
              <Link
                key={project.id}
                href={`${prefix}/portfolio/${project.slug}`}
                className="group relative overflow-hidden rounded-lg border border-border bg-charcoal"
              >
                <div className="aspect-[16/10] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={project.coverImage}
                    alt=""
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-90" />
                <div className="absolute bottom-0 p-5 w-full flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] tracking-[0.2em] uppercase text-champagne">
                      {project.category.replace("-", " ")} · {project.year}
                    </p>
                    <h3 className="font-display text-2xl uppercase tracking-wide mt-1">
                      {project.title}
                    </h3>
                    <p className="text-sm text-soft-gray mt-1 line-clamp-2">
                      {project.synopsis}
                    </p>
                  </div>
                  <span className="btn-admin shrink-0">{t(locale, "watch")}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {v.introduction && (
        <section className="mx-auto max-w-7xl px-4 md:px-6 py-20 grid md:grid-cols-12 gap-10">
          <div className="md:col-span-4">
            <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">Introduction</p>
            <h2 className="font-display text-4xl md:text-5xl uppercase mt-3 tracking-tight">
              {site.personName}
            </h2>
          </div>
          <div className="md:col-span-8 prose-mr space-y-4 text-lg">
            <p>
              I&apos;m Charles Emilson, a Haitian filmmaker and creative director based in
              Russia.
            </p>
            <p>
              My work brings together cinema, photography, advertising and artificial
              intelligence. With a background in marketing and management, I approach every
              production with a clear understanding of the audience, the message and the
              creative possibilities.
            </p>
            <p>
              From directing films to producing commercials and building AI-powered visual
              campaigns, I help individuals and businesses turn ideas into powerful visual
              stories.
            </p>
            <Link href={`${prefix}/about`} className="inline-flex btn-ghost mt-4">
              {t(locale, "details")}
            </Link>
          </div>
        </section>
      )}

      {v.whatIDo && (
        <section className="py-16">
          <div className="section-rail">
            <div className="mx-auto max-w-7xl px-4 md:px-6 py-3">
              <span className="text-xs tracking-[0.25em] uppercase text-soft-gray">
                {t(locale, "what_i_do")}
              </span>
            </div>
          </div>
          <div className="mx-auto max-w-7xl px-4 md:px-6 mt-10 grid gap-4 md:grid-cols-3">
            {services.map((service) => (
              <Link
                key={service.id}
                href={`${prefix}/services#${service.slug}`}
                className="admin-panel rounded-lg p-6 hover:border-champagne/40 transition-colors"
              >
                <h3 className="font-display text-xl uppercase tracking-wide">
                  {service.title}
                </h3>
                <p className="text-sm text-soft-gray mt-3">{service.summary}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {v.aiStudio && (
        <section className="mx-auto max-w-7xl px-4 md:px-6 py-20">
          <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">
            {t(locale, "ai_studio")}
          </p>
          <h2 className="font-display text-4xl md:text-6xl uppercase mt-3 max-w-3xl">
            {t(locale, "ai_headline")}
          </h2>
          <p className="prose-mr mt-6 max-w-2xl">
            Charles integrates artificial intelligence into professional creative production —
            expanding what&apos;s possible for commercials, films and hybrid campaigns while
            keeping directing craft at the center.
          </p>
          {pairs[0] && (
            <div className="mt-10 grid md:grid-cols-2 gap-4">
              <div className="relative overflow-hidden rounded-lg border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pairs[0].beforeImage} alt="" className="aspect-video object-cover w-full" />
                <span className="absolute top-3 left-3 btn-admin-danger">Before</span>
              </div>
              <div className="relative overflow-hidden rounded-lg border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pairs[0].afterImage} alt="" className="aspect-video object-cover w-full" />
                <span className="absolute top-3 left-3 btn-admin">After</span>
              </div>
            </div>
          )}
          <Link href={`${prefix}/ai-studio`} className="inline-flex btn-primary mt-8">
            {t(locale, "explore_work")}
          </Link>
        </section>
      )}

      {v.process && (
        <section className="py-16 bg-charcoal/50">
          <div className="mx-auto max-w-7xl px-4 md:px-6">
            <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">
              {t(locale, "process")}
            </p>
            <div className="mt-8 grid gap-6 md:grid-cols-5">
              {[
                ["01", "Discovery", "Understanding the client, audience and objectives."],
                ["02", "Creative Development", "Concepts, scripts and visual direction."],
                ["03", "Production", "Filming, directing, photography or AI generation."],
                ["04", "Post-Production", "Editing, color, sound and visual effects."],
                ["05", "Delivery", "Optimized finals for every required platform."],
              ].map(([num, title, copy]) => (
                <div key={num} className="border-t border-border pt-4">
                  <p className="text-champagne font-display text-sm">{num}</p>
                  <h3 className="font-display uppercase tracking-wide mt-2">{title}</h3>
                  <p className="text-sm text-soft-gray mt-2">{copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {v.testimonials && testimonials.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 md:px-6 py-20">
          <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">
            {t(locale, "testimonials")}
          </p>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {testimonials.map((item) => (
              <blockquote key={item.id} className="admin-panel rounded-lg p-6">
                <p className="font-serif text-xl">&ldquo;{item.quote}&rdquo;</p>
                <footer className="mt-4 text-sm text-soft-gray">
                  {item.name} · {item.role}
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}

      {v.finalCta && (
        <section className="mx-auto max-w-7xl px-4 md:px-6 py-24 text-center">
          <h2 className="font-display text-4xl md:text-6xl uppercase tracking-tight">
            {t(locale, "final_cta_title")}
            <br />
            {t(locale, "final_cta_sub")}
          </h2>
          <Link href={`${prefix}/contact`} className="inline-flex btn-primary mt-8">
            {t(locale, "start_project")}
          </Link>
        </section>
      )}
    </div>
  );
}
