import { notFound } from "next/navigation";
import { ContactForm } from "@/components/contact/ContactForm";
import { getSiteSettings } from "@/lib/content";
import { isLocale, t } from "@/lib/i18n";

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const site = getSiteSettings();
  const s = site.socials;

  return (
    <div className="mx-auto max-w-7xl px-4 md:px-6 py-16">
      <p className="text-xs tracking-[0.25em] uppercase text-soft-gray">Contact</p>
      <h1 className="font-display text-5xl md:text-6xl uppercase mt-3 tracking-tight">
        {t(raw, "contact_title")}
      </h1>
      <p className="prose-mr mt-4 max-w-2xl">{t(raw, "contact_sub")}</p>

      <div className="mt-10 grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8 admin-panel rounded-lg p-6 md:p-8">
          <ContactForm locale={raw} />
        </div>
        <aside className="lg:col-span-4 space-y-4">
          <div className="admin-panel rounded-lg p-5 space-y-3 text-sm">
            <h2 className="font-display uppercase tracking-wide text-champagne text-sm">
              Direct channels
            </h2>
            {s.instagram && (
              <a href={s.instagram} target="_blank" rel="noreferrer" className="block hover:text-champagne">
                Instagram
              </a>
            )}
            {s.youtube && (
              <a href={s.youtube} target="_blank" rel="noreferrer" className="block hover:text-champagne">
                YouTube
              </a>
            )}
            {s.whatsapp ? (
              <a href={s.whatsapp} className="block hover:text-champagne">
                WhatsApp
              </a>
            ) : (
              <p className="text-soft-gray">WhatsApp — add in admin</p>
            )}
            {s.telegram ? (
              <a href={s.telegram} className="block hover:text-champagne">
                Telegram
              </a>
            ) : (
              <p className="text-soft-gray">Telegram — add in admin</p>
            )}
            {s.email ? (
              <a href={`mailto:${s.email}`} className="block hover:text-champagne">
                {s.email}
              </a>
            ) : (
              <p className="text-soft-gray">Email — add in admin</p>
            )}
            {s.phone ? (
              <a href={`tel:${s.phone}`} className="block hover:text-champagne">
                {s.phone}
              </a>
            ) : (
              <p className="text-soft-gray">Phone — add in admin</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
