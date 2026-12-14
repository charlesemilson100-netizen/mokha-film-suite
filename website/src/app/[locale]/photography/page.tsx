import Link from "next/link";
import { notFound } from "next/navigation";
import { getProjects, getSiteSettings } from "@/lib/content";
import { isLocale, t } from "@/lib/i18n";

const photoPlaceholders = [
  "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1488161628813-04466f872be2?auto=format&fit=crop&w=1200&q=80",
];

export default async function PhotographyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const site = getSiteSettings();
  const photoProjects = getProjects().filter((p) => p.category === "photography");

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-6 py-16">
      <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">Photography</p>
      <h1 className="font-display text-5xl md:text-6xl uppercase mt-3 tracking-tight">
        Still frames with cinematic intent
      </h1>
      <p className="prose-mr mt-4 max-w-2xl">
        Portrait, fashion, lifestyle, commercial and personal branding photography — with
        about four years of practice behind the lens. Gallery slots below are temporary
        placeholders until your photographs are uploaded in admin.
      </p>

      {site.socials.photographySite && (
        <a
          href={site.socials.photographySite}
          target="_blank"
          rel="noreferrer"
          className="inline-flex btn-ghost mt-6"
        >
          Visit mokhafilm.ru
        </a>
      )}

      <div className="mt-12 columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
        {photoPlaceholders.map((src) => (
          <div key={src} className="break-inside-avoid overflow-hidden rounded-lg border border-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="w-full object-cover" />
            <p className="p-2 text-[10px] uppercase tracking-wider text-soft-gray">
              Placeholder — replace in admin
            </p>
          </div>
        ))}
      </div>

      {photoProjects.length > 0 && (
        <div className="mt-12 grid md:grid-cols-2 gap-4">
          {photoProjects.map((project) => (
            <Link
              key={project.id}
              href={`/${raw}/portfolio/${project.slug}`}
              className="admin-panel rounded-lg p-4"
            >
              {project.title}
            </Link>
          ))}
        </div>
      )}

      <div className="mt-12">
        <Link href={`/${raw}/contact`} className="btn-primary">
          {t(raw, "start_project")}
        </Link>
      </div>
    </div>
  );
}
