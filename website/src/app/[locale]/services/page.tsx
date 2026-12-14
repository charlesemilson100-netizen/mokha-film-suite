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
    <div className="mx-auto max-w-7xl px-4 md:px-6 py-16 pb-28 md:pb-16">
      <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">Services</p>
      <h1 className="font-display text-5xl md:text-6xl uppercase mt-3 tracking-tight">
        What I can create for you
      </h1>
      <p className="prose-mr mt-4 max-w-2xl">
        Clear packages with outcomes, deliverables, timelines and starting ranges — then a
        custom quote after your brief. Prices are indicative, not fixed contracts.
      </p>

      <div className="mt-12 space-y-10">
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
              <Link
                href={`/${raw}/contact?service=${encodeURIComponent(service.title)}`}
                className="btn-admin"
              >
                {t(raw, "start_project")}
              </Link>
            </div>

            {service.packages?.length ? (
              <div className="mt-8 grid md:grid-cols-2 gap-4">
                {service.packages.map((pkg) => (
                  <article
                    key={pkg.id}
                    className="rounded-lg border border-border bg-black/30 p-5 flex flex-col"
                  >
                    <p className="text-[10px] tracking-[0.2em] uppercase text-champagne">
                      Package
                    </p>
                    <h3 className="font-display text-xl uppercase tracking-wide mt-2">
                      {pkg.name}
                    </h3>
                    <p className="text-sm text-soft-gray mt-2">{pkg.outcome}</p>
                    <ul className="mt-4 space-y-1 text-sm text-warm-white/80">
                      {pkg.deliverables.map((d) => (
                        <li key={d} className="border-t border-border pt-2">
                          {d}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-auto pt-5 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="font-display text-lg text-champagne">{pkg.priceFrom}</p>
                        <p className="text-[10px] uppercase tracking-wider text-soft-gray mt-1">
                          {pkg.timeline}
                          {pkg.priceNote ? ` · ${pkg.priceNote}` : ""}
                        </p>
                      </div>
                      <Link
                        href={`/${raw}/contact?service=${encodeURIComponent(service.title)}&package=${encodeURIComponent(pkg.name)}`}
                        className="btn-admin-danger"
                      >
                        HIRE
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}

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
