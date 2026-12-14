import Link from "next/link";
import { notFound } from "next/navigation";
import { HeroShowreel } from "@/components/home/HeroShowreel";
import { ScrollReveal } from "@/components/home/ScrollReveal";
import { VideoCard } from "@/components/portfolio/VideoCard";
import { BeforeAfterSlider } from "@/components/ui/BeforeAfterSlider";
import {
  getBeforeAfter,
  getServices,
  getTestimonials,
} from "@/lib/content";
import { getFeaturedProjectsAsync, getSiteSettingsAsync } from "@/lib/content-server";
import { getEngagementSummaries } from "@/lib/engagement";
import { isLocale, t } from "@/lib/i18n";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw;
  const site = await getSiteSettingsAsync();
  const featured = await getFeaturedProjectsAsync();
  const stats = await getEngagementSummaries(featured.map((p) => p.id));
  const services = getServices().slice(0, 6);
  const pairs = getBeforeAfter().slice(0, 1);
  const testimonials = getTestimonials().filter((x) => x.published);
  const v = site.sectionVisibility;
  const prefix = `/${locale}`;

  return (
    <div>
      <HeroShowreel
        youtubeId={site.showreelYoutubeId}
        videoUrl={site.showreelVideoUrl}
        poster={site.heroPoster}
        studioName={site.studioName}
        personName={site.personName}
        locale={locale}
        labels={{
          watchWithSound: t(locale, "watch_with_sound"),
          exploreWork: t(locale, "explore_work"),
          startProject: t(locale, "start_project"),
        }}
      />

      <section className="mx-auto max-w-7xl px-4 md:px-6 py-12 md:py-16">
        <ScrollReveal>
          <p className="text-lg sm:text-xl md:text-2xl text-warm-white/90 whitespace-pre-line max-w-2xl font-medium tracking-[-0.02em]">
            {site.headlineSupporting}
          </p>
        </ScrollReveal>
        <ScrollReveal delayMs={80}>
          <p className="prose-mr mt-4 md:mt-5 max-w-2xl text-sm sm:text-base md:text-lg">
            {site.description}
          </p>
        </ScrollReveal>
        <ScrollReveal delayMs={140}>
          <p className="mt-5 text-xs sm:text-sm text-soft-gray">{t(locale, "based_in")}</p>
        </ScrollReveal>
      </section>

      {v.selectedWork && (
        <section className="py-8 md:py-16">
          <div className="section-rail">
            <div className="mx-auto max-w-7xl px-4 md:px-6 py-3 flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-soft-gray">
                {t(locale, "selected_work")}
              </span>
              <Link
                href={`${prefix}/portfolio`}
                className="text-xs text-champagne font-medium"
              >
                See all →
              </Link>
            </div>
          </div>
          <div className="mx-auto max-w-7xl px-3 sm:px-4 md:px-6 mt-5 md:mt-10">
            <div className="video-masonry">
              {featured.map((project) => (
                <VideoCard
                  key={project.id}
                  project={project}
                  href={`${prefix}/portfolio/${project.slug}?from=${project.category}`}
                  compact
                  watchLabel={t(locale, "watch")}
                  stats={stats[project.id]}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {v.introduction && (
        <section className="mx-auto max-w-7xl px-4 md:px-6 py-20 grid md:grid-cols-12 gap-10">
          <ScrollReveal className="md:col-span-4">
            <p className="text-sm font-medium text-soft-gray">Introduction</p>
            <h2 className="font-display text-4xl md:text-5xl font-semibold mt-3 tracking-tight">
              {site.personName}
            </h2>
          </ScrollReveal>
          <ScrollReveal className="md:col-span-8 prose-mr space-y-4 text-lg" delayMs={60}>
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
            <Link href={`${prefix}/about`} className="inline-flex btn-sm btn-ghost mt-4">
              {t(locale, "details")}
            </Link>
          </ScrollReveal>
        </section>
      )}

      {v.whatIDo && (
        <section className="py-16">
          <div className="section-rail">
            <div className="mx-auto max-w-7xl px-4 md:px-6 py-3">
              <span className="text-sm font-medium text-soft-gray">
                {t(locale, "what_i_do")}
              </span>
            </div>
          </div>
          <div className="mx-auto max-w-7xl px-4 md:px-6 mt-10 grid gap-4 md:grid-cols-3">
            {services.map((service) => (
              <Link
                key={service.id}
                href={`${prefix}/services#${service.slug}`}
                className="surface-card p-6 hover:border-champagne/40 transition-colors"
              >
                <h3 className="font-display text-xl font-semibold tracking-tight">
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
          <p className="text-sm font-medium text-soft-gray">
            {t(locale, "ai_studio")}
          </p>
          <h2 className="font-display text-4xl md:text-6xl font-semibold tracking-tight mt-3 max-w-3xl">
            {t(locale, "ai_headline")}
          </h2>
          <p className="prose-mr mt-6 max-w-2xl">
            Charles integrates artificial intelligence into professional creative production —
            expanding what&apos;s possible for commercials, films and hybrid campaigns while
            keeping directing craft at the center.
          </p>
          {pairs[0] && (
            <div className="mt-10">
              <BeforeAfterSlider
                beforeImage={pairs[0].beforeImage}
                afterImage={pairs[0].afterImage}
                title={pairs[0].title}
                description={pairs[0].description}
                isPlaceholder={pairs[0].isPlaceholder}
              />
            </div>
          )}
          <Link href={`${prefix}/ai-studio`} className="inline-flex btn-sm btn-primary mt-8">
            {t(locale, "explore_work")}
          </Link>
        </section>
      )}

      {v.process && (
        <section className="py-16 bg-charcoal/50">
          <div className="mx-auto max-w-7xl px-4 md:px-6">
            <p className="text-sm font-medium text-soft-gray">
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
                  <p className="text-champagne font-medium text-sm">{num}</p>
                  <h3 className="font-display font-semibold tracking-tight mt-2">{title}</h3>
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
          <h2 className="font-display text-4xl md:text-6xl font-semibold tracking-tight">
            {t(locale, "final_cta_title")}
            <br />
            {t(locale, "final_cta_sub")}
          </h2>
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            <Link href={`${prefix}/contact`} className="inline-flex btn-sm btn-primary">
              {t(locale, "start_project")}
            </Link>
            <Link href={`${prefix}/portfolio`} className="inline-flex btn-sm btn-ghost">
              {t(locale, "explore_work")}
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
