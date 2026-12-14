import Link from "next/link";
import { notFound } from "next/navigation";
import { getServices } from "@/lib/content";
import { isLocale, t } from "@/lib/i18n";

export default async function ServicesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const services = getServices();

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-6 py-16">
      <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">Services</p>
      <h1 className="font-display text-5xl md:text-6xl uppercase mt-3 tracking-tight">
        What I can create for you
      </h1>
      <p className="prose-mr mt-4 max-w-2xl">
        From cinema and commercials to AI production, photography and creative strategy —
        end-to-end visual storytelling for brands and people.
      </p>

      <div className="mt-12 space-y-8">
        {services.map((service, index) => (
          <section
            id={service.slug}
            key={service.id}
            className="admin-panel rounded-lg p-6 md:p-8 scroll-mt-24"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-champagne font-display text-sm">
                  {String(index + 1).padStart(2, "0")}
                </p>
                <h2 className="font-display text-2xl md:text-3xl uppercase tracking-wide mt-2">
                  {service.title}
                </h2>
                <p className="prose-mr mt-3 max-w-2xl">{service.summary}</p>
              </div>
              <Link href={`/${raw}/contact`} className="btn-admin">
                {t(raw, "start_project")}
              </Link>
            </div>
            <ul className="mt-6 grid sm:grid-cols-2 gap-2 text-sm text-soft-gray">
              {service.items.map((item) => (
                <li key={item} className="border-t border-border pt-2">
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
